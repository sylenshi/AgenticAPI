"""工具注册表与执行器流水线（唯一扩展点）

每次工具调用必经的流水线：
  JSON 参数解析 → 必填字段校 → 会话配额检查（按工具声明）→ 风险阀门（档位 × 等级查表）
  → asyncio 超时执行 → redact() 递归脱敏 → 8KB 摘要式截断 → logs 审计。

风险分级（工具自身属性）与会话审批档位（三档）——弹卡行为是一张 3×3 查表：
- L0 只读：任何档位都直接执行；
- L1 可逆写（改配置 / 存技能）：confirm_all 弹卡，confirm_critical / full 直行；
- L2 关键写（删除 / 新建渠道模型 / 沙箱命令）：confirm_all / confirm_critical 弹卡，full 直行；
- 会话配额（ToolDef.session_limit）：按工具声明的每会话执行上限，任何档位恒生效（护栏非审批）。

Error as Data：任何失败都不抛异常给主循环，统一返回 {isError: true, message}。
注册方向：registry 只定义框架（本文件不 import 任何工具域）；各工具域模块
import ToolDef/register 完成注册，tools/__init__.py 聚合触发——无循环依赖。
"""

import asyncio
import json
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable

from sqlalchemy.ext.asyncio import AsyncSession

from app.crud import log as log_crud
from app.services.agent.approvals import approval_manager
from app.services.agent.redact import redact

# 结果序列化上限：超出做"摘要式截断"（保留首尾条目 + 计数），明细走导出文件
RESULT_MAX_BYTES = 8 * 1024


class ApprovalRejected(Exception):
    """管理员拒绝/超时：携带 verdict（rejected / timeout）供落库审批轨迹"""

    def __init__(self, verdict: str, message: str):
        super().__init__(message)
        self.verdict = verdict


@dataclass
class ToolContext:
    """一次会话流内的工具执行上下文（由主循环构造）"""
    db: AsyncSession
    user: Any                      # 管理员 UserTabel（含 id/username/is_admin）
    session: dict                  # {id, model_name, approval_mode}
    emit: Callable[[dict], Awaitable[None]]  # SSE 事件回调（tool_progress / sandbox_output 等）
    used_counts: dict = field(default_factory=dict)  # 本会话各工具已执行次数（含历史，主循环预填）
    extra_secrets: list = field(default_factory=list)  # 已知密钥明文（redact_text 兜底用）


@dataclass
class ToolDef:
    """声明式工具注册项"""
    name: str
    description: str
    parameters: dict               # OpenAI function calling 的 JSON Schema
    risk: str                      # L0 只读 / L1 可逆写 / L2 关键写
    handler: Callable
    timeout: int = 30              # 自声明超时（秒），批测类 180~300
    preview: Callable | None = None  # async (ctx, args) -> str 审批卡片影响预览
    session_limit: int | None = None  # 每会话执行上限（任何档位恒生效；None = 不限次）


@dataclass
class ToolExecution:
    """执行器输出：主循环据此回传模型并落库"""
    ok: bool
    content: str        # 回传模型的 JSON 文本（已脱敏/截断）
    summary: str        # 一句话摘要（tool_end 事件 + 脱水占位用）
    risk: str = "L0"
    approval_status: str = "none"


# 全局注册表：各工具域模块在 import 时调用 register() 填充
TOOL_REGISTRY: dict[str, ToolDef] = {}


def register(tool: ToolDef) -> None:
    """注册一个工具（同名覆盖，供测试与扩展）"""
    TOOL_REGISTRY[tool.name] = tool


def _ensure_tools_loaded() -> None:
    """确保工具域已 import（触发注册）。放在函数内惰性执行，避免注册表框架反向依赖工具域。"""
    import app.services.agent.tools  # noqa: F401


def _error(message: str, risk: str = "L0", approval_status: str = "none") -> ToolExecution:
    payload = {"isError": True, "message": message}
    return ToolExecution(ok=False, content=json.dumps(payload, ensure_ascii=False),
                         summary=f"失败：{message[:120]}", risk=risk, approval_status=approval_status)


def truncate_result(result: Any) -> str:
    """结果序列化 + 摘要式截断：超过 8KB 时保留列表首尾条目与计数信息"""
    def _dumps(obj) -> str:
        return json.dumps(obj, ensure_ascii=False, default=str)

    text = _dumps(result)
    if len(text.encode("utf-8")) <= RESULT_MAX_BYTES:
        return text

    # 列表型明细截断：保留前 3 后 2 条 + 计数说明（报错结论通常在末尾，尾部优先保留）
    if isinstance(result, dict):
        for key in ("results", "failures", "list", "items", "models"):
            value = result.get(key)
            if isinstance(value, list) and len(value) > 5:
                head, tail = value[:3], value[-2:]
                trimmed = dict(result)
                trimmed[key] = head + [f"[…已截断：中间 {len(value) - 5} 条省略，可缩小查询范围后重查…]"] + tail
                trimmed["truncated"] = True
                new_text = _dumps(trimmed)
                if len(new_text.encode("utf-8")) <= RESULT_MAX_BYTES:
                    return new_text
        # 仍然超限：退化为摘要对象
        fallback: dict = {"truncated": True,
                          "message": "结果过大已整体折叠，请缩小查询范围或拆分后重试"}
        if isinstance(result.get("_summary"), str):
            fallback["_summary"] = result["_summary"]
        return _dumps(fallback)

    # 字符串/其他：保头尾
    keep = (RESULT_MAX_BYTES // 2) - 100
    return text[:keep] + f"\n[…中间截断，原文 {len(text)} 字符…]\n" + text[-keep:]


def _make_summary(sanitized: Any) -> str:
    """从脱敏结果里提炼一句话摘要（tool_end 事件与脱水占位共用）"""
    if isinstance(sanitized, dict):
        for key in ("_summary", "message", "error"):
            value = sanitized.get(key)
            if isinstance(value, str) and value.strip():
                return value[:200]
        if "ok" in sanitized:
            return "执行成功" if sanitized["ok"] else "执行失败"
    return str(sanitized)[:200]


async def _validate_required(tool: ToolDef, args: dict) -> str | None:
    """按 JSON Schema 的 required 声明做必填校验，返回错误信息（None = 通过）"""
    for key in tool.parameters.get("required", []):
        if key not in args or args[key] in (None, "", []):
            expected = tool.parameters.get("properties", {}).get(key, {}).get("type", "?")
            return f"缺少必填参数 {key}（类型 {expected}），请补全后重试"
    return None


# JSON Schema type → Python 类型检查（bool 是 int 子类，需显式排除以免误过 integer 校验）
_TYPE_CHECKS = {
    "boolean": lambda v: isinstance(v, bool),
    "integer": lambda v: isinstance(v, int) and not isinstance(v, bool),
    "number": lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
    "string": lambda v: isinstance(v, str),
    "array": lambda v: isinstance(v, list),
    "object": lambda v: isinstance(v, dict),
}


def _validate_types(tool: ToolDef, args: dict) -> str | None:
    """按 JSON Schema 的 type 声明做类型校验，返回错误信息（None = 通过）。

    防止模型不守 schema 时语义反转：如 update_channel(status="false") 字符串
    truthy 会被当成 True——本想停用反而启用。
    """
    properties = tool.parameters.get("properties", {})
    for key, value in args.items():
        expected = (properties.get(key) or {}).get("type")
        check = _TYPE_CHECKS.get(expected)
        if check and value is not None and not check(value):
            return f"参数 {key} 需要 {expected} 类型，收到 {type(value).__name__}，请修正后重试"
    return None


def _need_approval(mode: str, tool: ToolDef) -> bool:
    """弹卡查表：档位 × 风险等级唯一决定，无任何例外名单。未知档位按最严档处理。"""
    return {
        "full": False,                            # 完全权限：全部直行（配额护栏仍生效）
        "confirm_critical": tool.risk == "L2",    # 部分审批：仅关键写弹卡
        "confirm_all": tool.risk != "L0",         # 需要审批（默认）：L1/L2 全弹卡
    }.get(mode, True)


async def _run_with_gate(ctx: ToolContext, tool: ToolDef, args: dict, state: dict) -> tuple[Any, bool]:
    """风险阀门 + 超时执行（不含参数校验与序列化）。

    返回 (handler 结果, 是否经过人审)。会话配额是任何档位恒生效的护栏，先于审批检查。
    state 为调用方持有的状态容器：批准通过后置 state["approved"]=True——handler
    后续抛异常时调用方仍能据此落 approval_status="approved"（审批轨迹不丢）。
    """
    if tool.session_limit is not None:
        used = ctx.used_counts.get(tool.name, 0)
        if used >= tool.session_limit:
            raise PermissionError(
                f"工具 {tool.name} 本会话执行已达上限（{tool.session_limit} 次），"
                f"请改走管理页操作或新建会话")

    need_approval = tool.risk != "L0" and _need_approval(ctx.session.get("approval_mode") or "confirm_all", tool)
    if need_approval:
        impact = ""
        if tool.preview:
            try:
                impact = await tool.preview(ctx, args)
            except Exception as exc:
                impact = f"（预览生成失败：{exc.__class__.__name__}）"
        pending = approval_manager.create(
            session_id=ctx.session["id"], user_id=ctx.user.id,
            tool=tool.name, args=redact(args), risk=tool.risk, impact=impact,
        )
        await ctx.emit({"type": "confirm_required", **pending.to_event_payload()})
        verdict = await approval_manager.wait(pending)
        await ctx.emit({"type": "confirm_resolved", "approvalId": pending.id, "result": verdict})
        if verdict != "approved":
            message = {
                "rejected": "管理员拒绝了本次操作。请调整方案或向管理员说明必要性，不要立即原样重试。",
                "timeout": "审批超时（300s）自动拒绝。请重新发起并等待管理员批准。",
            }[verdict]
            raise ApprovalRejected(verdict, message)
        state["approved"] = True

    return await asyncio.wait_for(tool.handler(ctx, args), timeout=tool.timeout), need_approval


async def _audit_tool_failure(ctx: ToolContext, tool: ToolDef, args: dict, note: str,
                              gate_state: dict) -> None:
    """失败路径的 logs 侧留痕（双轨审计）：被拒 / 超时 / 配额拒绝 / 执行异常统一补写一条
    admin 日志，全站审计流里能看到失败的高危操作尝试。写失败不影响工具结果回传。"""
    try:
        args_digest = json.dumps(redact(args), ensure_ascii=False, default=str)[:200]
        approval_note = "已批准后" if gate_state.get("approved") else ""
        await log_crud.write_log(
            db=ctx.db, type="admin", action="agent_tool",
            user_id=ctx.user.id, username=ctx.user.username,
            detail=f"[{tool.risk}] {tool.name}({args_digest}) → 失败（{approval_note}{note}）",
        )
    except Exception:
        pass


async def execute_tool(ctx: ToolContext, name: str, arguments_raw: str) -> ToolExecution:
    """工具执行总入口。任何失败都以 isError 数据返回（Error as Data），不抛异常。"""
    _ensure_tools_loaded()

    tool = TOOL_REGISTRY.get(name)
    if not tool:
        return _error(f"未知工具 {name}，可用工具见系统提示词目录")

    try:
        args = json.loads(arguments_raw) if arguments_raw and arguments_raw.strip() else {}
        if not isinstance(args, dict):
            return _error(f"工具 {name} 的 arguments 必须是 JSON 对象，收到：{type(args).__name__}")
    except json.JSONDecodeError as exc:
        return _error(f"工具 {name} 的 arguments 不是合法 JSON（{exc.msg}，位置 {exc.pos}），请修正后重试",
                      risk=tool.risk)

    missing = await _validate_required(tool, args)
    if missing:
        return _error(f"工具 {name}：{missing}", risk=tool.risk)
    bad_type = _validate_types(tool, args)
    if bad_type:
        return _error(f"工具 {name}：{bad_type}", risk=tool.risk)

    approval_status = "none"
    gate_state: dict = {}
    try:
        result, approval_used = await _run_with_gate(ctx, tool, args, gate_state)
        if tool.session_limit is not None and args.get("dry_run") is not True:
            # dry-run 预览不计入会话配额：两段式删除的真删口径（设计文档 2.3 示例 1/10）
            ctx.used_counts[tool.name] = ctx.used_counts.get(tool.name, 0) + 1
        if approval_used:
            approval_status = "approved"
    except ApprovalRejected as exc:
        await _audit_tool_failure(ctx, tool, args, f"{exc.verdict}：{str(exc)[:80]}", gate_state)
        return _error(str(exc), risk=tool.risk, approval_status=exc.verdict)
    except PermissionError as exc:
        await _audit_tool_failure(ctx, tool, args, f"配额拒绝：{str(exc)[:80]}", gate_state)
        return _error(str(exc), risk=tool.risk,
                      approval_status="approved" if gate_state.get("approved") else "none")
    except asyncio.TimeoutError:
        await _audit_tool_failure(ctx, tool, args, f"执行超时（>{tool.timeout}s）", gate_state)
        return _error(f"工具 {name} 执行超时（{tool.timeout}s），请缩小范围后重试（如分批测试）", risk=tool.risk,
                      approval_status="approved" if gate_state.get("approved") else "none")
    except ValueError as exc:  # 参数语义错误：可行动反馈
        await _audit_tool_failure(ctx, tool, args, f"失败：{str(exc)[:80]}", gate_state)
        return _error(f"工具 {name}：{exc}", risk=tool.risk,
                      approval_status="approved" if gate_state.get("approved") else "none")
    except Exception as exc:  # 兜底：未知异常也转为数据
        await _audit_tool_failure(ctx, tool, args,
                                  f"异常：{exc.__class__.__name__}: {str(exc)[:60]}", gate_state)
        return _error(f"工具 {name} 执行失败：{exc.__class__.__name__}: {exc}"[:500], risk=tool.risk,
                      approval_status="approved" if gate_state.get("approved") else "none")

    sanitized = redact(result if result is not None else {"ok": True})
    content = truncate_result(sanitized)
    summary = _make_summary(sanitized)

    # 审计：每次成功的工具执行写一条 admin 日志（失败路径由 _audit_failure_note 覆盖）
    try:
        args_digest = json.dumps(redact(args), ensure_ascii=False, default=str)[:200]
        await log_crud.write_log(
            db=ctx.db, type="admin", action="agent_tool",
            user_id=ctx.user.id, username=ctx.user.username,
            detail=f"[{tool.risk}] {name}({args_digest}) → {summary}",
        )
    except Exception:
        pass  # 审计写失败不影响工具结果回传

    return ToolExecution(ok=True, content=content, summary=summary,
                         risk=tool.risk, approval_status=approval_status)


def tools_payload_for(session: dict | None = None) -> list[dict]:
    """注入模型的 tools 列表（v0.11.0：全部工具恒注入，审批行为由会话档位在阀门处控制）"""
    _ensure_tools_loaded()
    return [{
        "type": "function",
        "function": {
            "name": tool.name,
            "description": tool.description,
            "parameters": tool.parameters,
        },
    } for tool in TOOL_REGISTRY.values()]

/* 全局反馈工具：确认弹窗、剪贴板复制与错误提示的统一封装 */
import { getErrorMessage } from '@/api/request'
import { dialog, Message } from '@/utils/message'

/** 确认弹窗，resolve(true) 表示用户点击了确认 */
export function confirmDialog(
  content: string,
  title = '操作确认',
  okText = '确定',
  danger = false,
): Promise<boolean> {
  return new Promise((resolve) => {
    dialog.create({
      title,
      content,
      positiveText: okText,
      negativeText: '取消',
      type: danger ? 'error' : 'default',
      showIcon: danger,
      bordered: true,
      maskClosable: true,
      closeOnEsc: true,
      closable: true,
      style: { width: '420px', maxWidth: 'calc(100vw - 32px)' },
      positiveButtonProps: { type: danger ? 'error' : 'primary' },
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false),
      // 遮罩、ESC、关闭按钮与程序关闭都必须 resolve，否则调用方会静默卡死
      onMaskClick: () => resolve(false),
      onEsc: () => resolve(false),
      onClose: () => resolve(false),
    })
  })
}

/** 复制文本到剪贴板并轻提示 */
export function copyText(text: string, tip = '已复制') {
  void Promise.resolve()
    .then(() => navigator.clipboard.writeText(text))
    .then(() => Message.success(tip))
    .catch(() => Message.error('复制失败，请手动复制'))
}

/** 将未知异常转换为统一的错误 Message */
export function errToast(error: unknown, fallback = '请求失败') {
  Message.error(getErrorMessage(error, fallback))
}

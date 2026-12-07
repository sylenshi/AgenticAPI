import asyncio
import json
import os
import unittest
from unittest.mock import patch

# 让测试在没有本地 .env 的环境中也能导入配置模块。
os.environ.setdefault("MYSQL_HOST", "127.0.0.1")
os.environ.setdefault("MYSQL_PORT", "3306")
os.environ.setdefault("MYSQL_USER", "test")
os.environ.setdefault("MYSQL_PASSWORD", "test")
os.environ.setdefault("MYSQL_DATABASE", "test")
os.environ.setdefault("DEBUG", "True")

import httpx

from app.services import search_service


class StubAsyncClient:
    def __init__(self, response: httpx.Response):
        self.response = response

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def post(self, *args, **kwargs):
        return self.response


def make_response(status: int = 200, *, json_body=None, text: str = "",
                  content_type: str | None = None) -> httpx.Response:
    headers = {"content-type": content_type} if content_type else {}
    request = httpx.Request("POST", search_service.SEARCH_MCP_URL)
    if json_body is not None:
        return httpx.Response(status, json=json_body, headers=headers, request=request)
    return httpx.Response(status, text=text, headers=headers, request=request)


class SearchServiceTests(unittest.IsolatedAsyncioTestCase):
    async def test_web_search_formats_json_results(self):
        payload = {
            "jsonrpc": "2.0",
            "id": 1,
            "result": {
                "content": [{
                    "type": "text",
                    "text": json.dumps({"results": [{
                        "title": "AgenticAPI",
                        "url": "https://example.com/agenticapi",
                        "snippet": "API relay platform",
                    }]}),
                }],
            },
        }
        client = StubAsyncClient(make_response(json_body=payload))
        with patch.object(search_service, "search_available", return_value=True), \
                patch.object(search_service.httpx, "AsyncClient", return_value=client):
            result = await search_service.web_search("AgenticAPI")

        self.assertIn("[1] AgenticAPI", result)
        self.assertIn("https://example.com/agenticapi", result)

    async def test_web_search_reports_invalid_key(self):
        client = StubAsyncClient(make_response(
            401,
            json_body={"error": {"message": "Incorrect API key provided", "type": "invalid_api_key"}},
        ))
        with patch.object(search_service, "search_available", return_value=True), \
                patch.object(search_service.httpx, "AsyncClient", return_value=client):
            result = await search_service.web_search("AgenticAPI")

        self.assertIn("密钥无效或已失效", result)
        self.assertIn("STEPFUN_API_KEY", result)

    async def test_web_search_reports_insufficient_credit(self):
        client = StubAsyncClient(make_response(402, text="payment required"))
        with patch.object(search_service, "search_available", return_value=True), \
                patch.object(search_service.httpx, "AsyncClient", return_value=client):
            result = await search_service.web_search("AgenticAPI")

        self.assertIn("额度不足", result)

    async def test_web_search_surfaces_json_rpc_error(self):
        client = StubAsyncClient(make_response(
            200,
            json_body={"jsonrpc": "2.0", "id": 1, "error": {"code": -32000, "message": "upstream unavailable"}},
        ))
        with patch.object(search_service, "search_available", return_value=True), \
                patch.object(search_service.httpx, "AsyncClient", return_value=client):
            result = await search_service.web_search("AgenticAPI")

        self.assertIn("upstream unavailable", result)

    def test_sse_parser_uses_final_result_event(self):
        first = {"jsonrpc": "2.0", "id": 1, "result": {"content": []}}
        final = {
            "jsonrpc": "2.0",
            "id": 1,
            "result": {
                "content": [{
                    "type": "text",
                    "text": json.dumps({"results": [{
                        "title": "Final result",
                        "url": "https://example.com/final",
                    }]}),
                }],
            },
        }
        response = make_response(
            text=f"data: {json.dumps(first)}\n\ndata: {json.dumps(final)}\n\n",
            content_type="text/event-stream",
        )

        payload = search_service._decode_mcp_payload(response)
        results = search_service._parse_mcp_results(payload)

        self.assertIsNotNone(payload)
        self.assertEqual(results[0]["url"], "https://example.com/final")

    def test_parser_accepts_structured_content(self):
        payload = {
            "result": {
                "structuredContent": {
                    "results": [{"title": "Structured", "url": "https://example.com/structured"}],
                },
            },
        }

        results = search_service._parse_mcp_results(payload)

        self.assertEqual(results[0]["url"], "https://example.com/structured")


if __name__ == "__main__":
    unittest.main()

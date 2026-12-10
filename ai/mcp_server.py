#!/usr/bin/env python3
"""Lazem Blox MCP server — lets an AI (Claude Desktop, Cursor, VS Code, any MCP client)
read the game language, check code it writes, simulate a game, and score itself
against the benchmark. This is the "MTV file" idea: one file the AI talks to.

Run it:
    python ai/mcp_server.py

Register it in an MCP client (example in ai/mcp-config.json):
    {"command": "python", "args": ["<path>/ai/mcp_server.py"]}

Protocol: MCP over stdio (newline-delimited JSON-RPC 2.0). No dependencies.
"""
from __future__ import annotations

import json
import os
import sys
from typing import Any, Dict, List

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import sahl  # noqa: E402
import benchmark  # noqa: E402

SERVER_INFO = {"name": "lazem-world", "version": "0.1.0"}
PROTOCOL = "2024-11-05"


def _text(s: str) -> Dict[str, Any]:
    return {"type": "text", "text": s}


def _json(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False, indent=2)


# --------------------------------------------------------------------------- #
# tools
# --------------------------------------------------------------------------- #

def tool_language_reference(_args: Dict[str, Any]) -> str:
    examples = []
    games_dir = os.path.join(ROOT, "games")
    if os.path.isdir(games_dir):
        for name in sorted(os.listdir(games_dir)):
            if name.endswith(".sahl"):
                examples.append("### " + name + "\n```\n" +
                                open(os.path.join(games_dir, name), encoding="utf-8").read().strip() +
                                "\n```")
    return sahl.reference_markdown() + "\n\n## Worked examples\n\n" + "\n\n".join(examples)


def tool_list_examples(_args: Dict[str, Any]) -> str:
    games_dir = os.path.join(ROOT, "games")
    out = {}
    if os.path.isdir(games_dir):
        for name in sorted(os.listdir(games_dir)):
            if name.endswith(".sahl"):
                out[name] = open(os.path.join(games_dir, name), encoding="utf-8").read()
    return _json(out)


def tool_validate(args: Dict[str, Any]) -> str:
    src = args.get("script") or ""
    return _json(sahl.validate(src))


def tool_simulate(args: Dict[str, Any]) -> str:
    src = args.get("script") or ""
    try:
        ast = sahl.parse(src)
    except sahl.ParseError as e:
        return _json({"ok": False, "error": {"line": e.line, "message": e.message}})
    return _json({"ok": True, "simulation": sahl.simulate(ast), "summary": sahl.summarize(ast)})


def tool_new_game(args: Dict[str, Any]) -> str:
    title = (args.get("title") or "لعبتي").replace('"', "")
    goal = int(args.get("goal") or 3)
    coins = int(args.get("coins") or goal)
    lines = [
        'world "%s"' % title,
        "sky #87ceeb",
        "ground 40 green",
        "speed 7",
        "jump 10",
        "goal %d" % goal,
        "",
    ]
    for i in range(max(1, coins)):
        angle = (i / max(1, coins)) * 6.283
        x = round(4 * __import__("math").cos(angle), 1)
        z = round(4 * __import__("math").sin(angle), 1)
        lines.append('part coin "c%d" at %s 1 %s' % (i + 1, x, z))
    lines += ["", "when start do", '  say "يلا بينا!"', "end", ""]
    for i in range(max(1, coins)):
        lines += ['when player touches "c%d" do' % (i + 1), "  score + 1",
                  '  remove "c%d"' % (i + 1), "end", ""]
    return "\n".join(lines).rstrip() + "\n"


def tool_benchmark_tasks(_args: Dict[str, Any]) -> str:
    return _json(benchmark.tasks_public())


def tool_score_attempt(args: Dict[str, Any]) -> str:
    task_id = str(args.get("task_id") or "").strip()
    src = args.get("script") or ""
    return _json(benchmark.score(task_id, src))


TOOLS: List[Dict[str, Any]] = [
    {
        "name": "language_reference",
        "description": "Full EasyLang (Sahl) reference plus worked example games. Read this first.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "list_examples",
        "description": "Return the built-in example games as {filename: source}.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "validate_script",
        "description": "Parse a game script. Returns {ok, errors:[{line,message}], warnings, summary, simulation}.",
        "inputSchema": {
            "type": "object",
            "properties": {"script": {"type": "string", "description": "Game source code"}},
            "required": ["script"],
        },
    },
    {
        "name": "simulate_script",
        "description": "Check a game can actually be won: walks to each coin, fires its handler, reports the score timeline.",
        "inputSchema": {
            "type": "object",
            "properties": {"script": {"type": "string"}},
            "required": ["script"],
        },
    },
    {
        "name": "new_game",
        "description": "Scaffold a working starter game (coins + goal + touch handlers).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "goal": {"type": "integer", "minimum": 1},
                "coins": {"type": "integer", "minimum": 1},
            },
        },
    },
    {
        "name": "benchmark_tasks",
        "description": "List the benchmark tasks used to test whether an AI can learn the language quickly.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "score_attempt",
        "description": "Score a game script against one benchmark task: {passed, score, failures}.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "task_id": {"type": "string", "description": "e.g. t1"},
                "script": {"type": "string"},
            },
            "required": ["task_id", "script"],
        },
    },
]

HANDLERS = {
    "language_reference": tool_language_reference,
    "list_examples": tool_list_examples,
    "validate_script": tool_validate,
    "simulate_script": tool_simulate,
    "new_game": tool_new_game,
    "benchmark_tasks": tool_benchmark_tasks,
    "score_attempt": tool_score_attempt,
}


# --------------------------------------------------------------------------- #
# JSON-RPC over stdio
# --------------------------------------------------------------------------- #

def handle(msg: Dict[str, Any]) -> Dict[str, Any] | None:
    method = msg.get("method")
    mid = msg.get("id")
    params = msg.get("params") or {}

    if method == "initialize":
        return {"jsonrpc": "2.0", "id": mid, "result": {
            "protocolVersion": PROTOCOL,
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": SERVER_INFO,
        }}
    if method in ("notifications/initialized", "initialized"):
        return None
    if method == "ping":
        return {"jsonrpc": "2.0", "id": mid, "result": {}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": mid, "result": {"tools": TOOLS}}
    if method == "tools/call":
        name = params.get("name")
        args = params.get("arguments") or {}
        fn = HANDLERS.get(name)
        if not fn:
            return {"jsonrpc": "2.0", "id": mid,
                    "error": {"code": -32601, "message": "unknown tool: %s" % name}}
        try:
            out = fn(args)
            return {"jsonrpc": "2.0", "id": mid,
                    "result": {"content": [_text(out)], "isError": False}}
        except Exception as e:  # noqa: BLE001
            return {"jsonrpc": "2.0", "id": mid,
                    "result": {"content": [_text("error: %s" % e)], "isError": True}}
    if mid is None:
        return None
    return {"jsonrpc": "2.0", "id": mid,
            "error": {"code": -32601, "message": "unknown method: %s" % method}}


def main() -> None:
    sys.stderr.write("lazem-world MCP server ready (stdio)\n")
    sys.stderr.flush()
    for raw in sys.stdin:
        raw = raw.strip()
        if not raw:
            continue
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError:
            continue
        resp = handle(msg)
        if resp is not None:
            sys.stdout.write(json.dumps(resp, ensure_ascii=False) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Benchmark: can an AI learn EasyLang quickly?

Each task is a small, checkable game. `score()` runs the checks against a script.
`python ai/benchmark.py --solutions` runs the reference solutions in ai/solutions/
and prints the table (they all pass — that is the proof the kit works).

    python ai/benchmark.py --solutions
    python ai/benchmark.py --task t2 --file mygame.sahl
"""
from __future__ import annotations

import json
import os
import sys
from typing import Any, Dict, List

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import sahl  # noqa: E402


def _parts(ast, kind=None):
    return [s for s in ast["statements"] if s["type"] == "part" and (kind is None or s["partType"] == kind)]


def _events(ast, kind):
    return [s for s in ast["statements"] if s["type"] == "on" and s["event"]["kind"] == kind]


def _all(ast, kind):
    out = []

    def walk(items):
        for s in items:
            if s["type"] == kind:
                out.append(s)
            for key in ("body", "then", "else"):
                if isinstance(s.get(key), list):
                    walk(s[key])

    walk(ast["statements"])
    return out


def _goal(ast):
    for s in ast["statements"]:
        if s["type"] == "goal":
            return s["value"]
    return 0


# --------------------------------------------------------------------------- #
# checks
# --------------------------------------------------------------------------- #

def check_t1(ast, src, sim):
    f = []
    coins = _parts(ast, "coin")
    if len(coins) < 3:
        f.append("محتاج 3 عملات على الأقل (عندك %d)" % len(coins))
    if _goal(ast) != len(coins):
        f.append("الهدف لازم يساوي عدد العملات (%d)" % len(coins))
    handled = {e["event"]["name"] for e in _events(ast, "touch")}
    for c in coins:
        if c["name"] not in handled:
            f.append('العملة "%s" من غير when player touches' % c["name"])
    if not _all(ast, "say"):
        f.append("محتاج say واحدة على الأقل")
    if not sim["winnable"]:
        f.append("اللعبة مش مكسبانة: " + "; ".join(sim["notes"]))
    return f


def check_t2(ast, src, sim):
    f = []
    plats = _parts(ast, "platform")
    coins = _parts(ast, "coin")
    if len(plats) < 2:
        f.append("محتاج منصتين على الأقل")
    if len(coins) < 2:
        f.append("محتاج عملتين على الأقل")
    for c in coins:
        if not any(c["pos"][1] > p["pos"][1] for p in plats):
            f.append('العملة "%s" مش فوق أي منصة' % c["name"])
    if not _events(ast, "fall"):
        f.append("محتاج when player falls")
    if not sim["winnable"]:
        f.append("مش مكسبانة: " + "; ".join(sim["notes"]))
    return f


def check_t3(ast, src, sim):
    f = []
    if not _events(ast, "click"):
        f.append("محتاج when player clicks")
    if not _all(ast, "score"):
        f.append("محتاج score + في حدث الدوس")
    if _goal(ast) <= 0:
        f.append("محتاج goal")
    if not _all(ast, "setcolor"):
        f.append("محتاج color يتغير (استخدم color \"اسم\" لون)")
    return f


def check_t4(ast, src, sim):
    f = []
    arabic = 0
    non_arabic = set()
    for L in sahl.tokenize(src):
        for t in L["toks"]:
            if t["type"] == "kw":
                raw = t.get("raw", "")
                if raw and all(ord(ch) > 0x600 for ch in raw):
                    arabic += 1
                else:
                    non_arabic.add(raw)
    if non_arabic:
        f.append("لازم كلمات عربية بس، دول إنجليزي: " + ", ".join(sorted(non_arabic)))
    if arabic < 5:
        f.append("الكود مفيهوش كلمات عربية كفاية")
    if not sim["winnable"]:
        f.append("مش مكسبانة: " + "; ".join(sim["notes"]))
    return f


def check_t5(ast, src, sim):
    f = []
    if not any(s["type"] == "every" for s in ast["statements"]):
        f.append("محتاج every N seconds do ... end")
    if not _all(ast, "move"):
        f.append('محتاج move "اسم" by x y z')
    coins = _parts(ast, "coin")
    if len(coins) < 4:
        f.append("محتاج 4 عملات على الأقل")
    if not sim["winnable"]:
        f.append("مش مكسبانة: " + "; ".join(sim["notes"]))
    return f


TASKS: List[Dict[str, Any]] = [
    {
        "id": "t1",
        "title": "اجمع العملات",
        "prompt": "لعبة فيها 3 عملات على الأقل، الهدف يساوي عددهم، كل عملة ليها when player touches "
                  "بتزود نقطة وتشيلها، وفيه say واحدة. لازم تكون مكسبانة.",
        "check": check_t1,
    },
    {
        "id": "t2",
        "title": "باركور",
        "prompt": "منصتين على الأقل وعملتين على الأقل فوق المنصات، وwhen player falls فيه رسالة.",
        "check": check_t2,
    },
    {
        "id": "t3",
        "title": "لعبة دوس",
        "prompt": "when player clicks بيزود نقطة ويغير لون جزء، وفيه goal.",
        "check": check_t3,
    },
    {
        "id": "t4",
        "title": "عربي بالكامل",
        "prompt": "نفس لعبة t1 بس كل الكلمات بالعربي (عالم، جزء، عندما، نقاط، احذف...).",
        "check": check_t4,
    },
    {
        "id": "t5",
        "title": "مؤقت وحركة",
        "prompt": "فيه every N seconds do، وجوه move لجزء، و4 عملات على الأقل، ومكسبانة.",
        "check": check_t5,
    },
]


def tasks_public() -> List[Dict[str, str]]:
    return [{"id": t["id"], "title": t["title"], "prompt": t["prompt"]} for t in TASKS]


def score(task_id: str, src: str) -> Dict[str, Any]:
    task = next((t for t in TASKS if t["id"] == task_id), None)
    if not task:
        return {"ok": False, "error": "task مش موجود: %s (الموجود: %s)"
                % (task_id, ", ".join(t["id"] for t in TASKS))}
    try:
        ast = sahl.parse(src)
    except sahl.ParseError as e:
        return {"ok": False, "task": task_id, "score": 0, "passed": False,
                "failures": ["خطأ في السطر %d: %s" % (e.line, e.message)]}
    sim = sahl.simulate(ast)
    failures = task["check"](ast, src, sim)
    return {"ok": True, "task": task_id, "title": task["title"],
            "score": 0 if failures else 1, "passed": not failures,
            "failures": failures, "summary": sahl.summarize(ast), "simulation": sim}


def run_solutions() -> int:
    sol_dir = os.path.join(HERE, "solutions")
    total = 0
    rows = []
    for t in TASKS:
        path = os.path.join(sol_dir, t["id"] + ".sahl")
        if not os.path.exists(path):
            rows.append((t["id"], "MISSING", 0))
            continue
        res = score(t["id"], open(path, encoding="utf-8").read())
        total += res.get("score", 0)
        rows.append((t["id"], "PASS" if res.get("passed") else "FAIL", len(res.get("failures", []))))
        if not res.get("passed"):
            print("  %s failures: %s" % (t["id"], res["failures"]))
    print("\nAI kit self-check")
    for tid, status, n in rows:
        print("  %-4s %-8s %s" % (tid, status, ("" if not n else "(%d failures)" % n)))
    print("\n%d / %d tasks solved by the reference solutions" % (total, len(TASKS)))
    return 0 if total == len(TASKS) else 1


if __name__ == "__main__":
    if "--solutions" in sys.argv:
        sys.exit(run_solutions())
    if "--task" in sys.argv:
        tid = sys.argv[sys.argv.index("--task") + 1]
        f = sys.argv[sys.argv.index("--file") + 1] if "--file" in sys.argv else None
        src = open(f, encoding="utf-8").read() if f else sys.stdin.read()
        print(json.dumps(score(tid, src), ensure_ascii=False, indent=2))
    else:
        print(json.dumps(tasks_public(), ensure_ascii=False, indent=2))

#!/usr/bin/env python3
"""EasyLang (Sahl) reference implementation in Python — the AI side of Lazem Blox.

Same language as js/lang.js, same rules. Used by the MCP server and the benchmark
so an AI can read, check and simulate a game without a browser.

Python 3.8+, no dependencies.
"""
from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Optional

LANG_NAME = "Sahl"
LANG_EXT = ".sahl"
LANG_VERSION = "0.1"

COLORS = {
    "red": "#e2504a", "blue": "#3b6be2", "green": "#2fa84f", "gold": "#f2c14e",
    "white": "#f2f5fa", "black": "#1d2430", "gray": "#9aa3ad", "grey": "#9aa3ad",
    "sky": "#87ceeb", "orange": "#f28c28", "purple": "#8a4bdb", "pink": "#f06ea9",
    "brown": "#8b5a2b", "teal": "#1f9e8f", "lime": "#9ade3b", "yellow": "#f5d442",
    "navy": "#25304a",
}

PART_TYPES = {
    "box": ["box", "صندوق", "مكعب"],
    "ball": ["ball", "كرة", "كورة"],
    "coin": ["coin", "عملة", "عمله"],
    "wall": ["wall", "حيطة", "جدار"],
    "platform": ["platform", "منصة", "بلاطة"],
    "tree": ["tree", "شجرة"],
}

KW = {
    "world": ["world", "عالم"],
    "sky": ["sky", "سماء", "سما"],
    "ground": ["ground", "أرض", "ارض", "أرضية"],
    "gravity": ["gravity", "جاذبية", "جذب"],
    "start": ["start", "بداية", "ابدأ"],
    "goal": ["goal", "هدف"],
    "speed": ["speed", "سرعة"],
    "jump": ["jump", "قفزة", "نطة"],
    "camera": ["camera", "كاميرا"],
    "part": ["part", "جزء", "قطعة"],
    "at": ["at", "عند"],
    "size": ["size", "حجم"],
    "color": ["color", "colour", "لون"],
    "spin": ["spin", "دوران"],
    "bounce": ["bounce", "نطاط"],
    "glow": ["glow", "لمعة"],
    "when": ["when", "عندما", "لما"],
    "every": ["every", "كل"],
    "seconds": ["seconds", "second", "ثانية", "ثواني"],
    "do": ["do", "اعمل", "ثم"],
    "end": ["end", "نهاية", "خلاص", "انتهى"],
    "player": ["player", "لاعب", "اللاعب"],
    "touches": ["touches", "touch", "يلمس", "لمس"],
    "clicks": ["clicks", "click", "يدوس", "ضغط"],
    "jumps": ["jumps", "ينط"],
    "falls": ["falls", "يقع", "وقع"],
    "score": ["score", "نقاط", "النقاط"],
    "say": ["say", "قل", "قول", "اكتب"],
    "remove": ["remove", "احذف", "امسح"],
    "hide": ["hide", "اخفي", "أخفي"],
    "show": ["show", "اظهر", "أظهر"],
    "move": ["move", "حرك"],
    "by": ["by", "بمقدار"],
    "teleport": ["teleport", "انقل", "ودي"],
    "to": ["to", "الى", "إلى"],
    "win": ["win", "فز", "فوز"],
    "lose": ["lose", "اخسر"],
    "restart": ["restart", "اعد", "أعد"],
    "boost": ["boost", "عجل"],
    "if": ["if", "لو", "اذا", "إذا"],
    "then": ["then", "يبقى", "اذن", "إذن"],
    "else": ["else", "والا", "وإلا"],
    "is": ["is", "يساوي"],
    "not": ["not", "مش"],
    "more": ["more", "اكبر", "أكبر"],
    "less": ["less", "اصغر", "أصغر"],
    "than": ["than", "من"],
}

ALIAS = {a: canon for canon, names in KW.items() for a in names}
TYPE_ALIAS = {a: canon for canon, names in PART_TYPES.items() for a in names}


class ParseError(Exception):
    def __init__(self, message: str, line: int = 0):
        super().__init__(message)
        self.message = message
        self.line = line


# --------------------------------------------------------------------------- #
# lexer
# --------------------------------------------------------------------------- #

_TOKEN_RE = re.compile(
    r"(?P<ws>[ \t]+)"
    r'|(?P<str>"[^"]*"|\u201c[^\u201d]*\u201d|\'[^\']*\')'
    r"|(?P<color>#[0-9a-fA-F]{3,8})"
    r"|(?P<num>-?\d+(?:\.\d+)?)"
    r"|(?P<id>[A-Za-z_\u0621-\u064A][A-Za-z0-9_\u0621-\u064A]*)"
    r"|(?P<op>[+\-*/=(),<>])"
)


def _strip_comment(line: str) -> str:
    out, i, in_str, quote = [], 0, False, ""
    while i < len(line):
        ch = line[i]
        if in_str:
            if ch == quote:
                in_str = False
            out.append(ch)
        else:
            if ch in "\"\u201c'":
                in_str, quote = True, ("\u201d" if ch == "\u201c" else ch)
                out.append(ch)
            elif ch == "-" and line[i:i + 2] == "--":
                break
            else:
                out.append(ch)
        i += 1
    return "".join(out)


def tokenize_line(line: str, no: int) -> List[Dict[str, Any]]:
    toks: List[Dict[str, Any]] = []
    pos = 0
    line = _strip_comment(line)
    while pos < len(line):
        m = _TOKEN_RE.match(line, pos)
        if not m:
            raise ParseError('حرف مش مفهوم: "%s"' % line[pos], no)
        kind = m.lastgroup
        raw = m.group()
        pos = m.end()
        if kind == "ws":
            continue
        if kind == "str":
            inner = raw[1:-1]
            if raw[0] == "\u201c":
                inner = raw[1:-1]
            toks.append({"type": "str", "value": inner})
        elif kind == "color":
            if len(raw) - 1 not in (3, 6, 8):
                raise ParseError("اللون لازم يكون زي #ff0000 أو #f00", no)
            toks.append({"type": "color", "value": raw.lower()})
        elif kind == "num":
            if not re.fullmatch(r"-?\d+(\.\d+)?", raw):
                raise ParseError('رقم غلط: "%s"' % raw, no)
            toks.append({"type": "num", "value": float(raw) if "." in raw else int(raw)})
        elif kind == "id":
            if raw in ALIAS:
                toks.append({"type": "kw", "value": ALIAS[raw], "raw": raw})
            else:
                toks.append({"type": "id", "value": raw})
        else:
            toks.append({"type": "op", "value": raw})
    return toks


def tokenize(src: str) -> List[Dict[str, Any]]:
    lines = src.replace("\r", "").split("\n")
    return [{"no": i + 1, "toks": tokenize_line(lines[i], i + 1)} for i in range(len(lines))]


# --------------------------------------------------------------------------- #
# parser
# --------------------------------------------------------------------------- #

class _Cur:
    def __init__(self, toks, no):
        self.toks, self.no, self.p = toks, no, 0

    def done(self):
        return self.p >= len(self.toks)

    def peek(self):
        return self.toks[self.p] if self.p < len(self.toks) else None

    def next(self):
        t = self.peek()
        self.p += 1
        return t

    def is_kw(self, name):
        t = self.peek()
        return bool(t and t["type"] == "kw" and t["value"] == name)

    def kw(self, name):
        if self.is_kw(name):
            self.p += 1
            return True
        return False

    def need_kw(self, name, msg=None):
        if not self.kw(name):
            raise ParseError(msg or ('محتاج كلمة "%s"' % name), self.no)

    def string(self):
        t = self.peek()
        if not t or t["type"] != "str":
            raise ParseError('محتاج اسم بين علامات تنصيص، زي "الاسم"', self.no)
        self.p += 1
        return t["value"]

    def num(self):
        t = self.peek()
        if not t or t["type"] != "num":
            raise ParseError("محتاج رقم هنا", self.no)
        self.p += 1
        return t["value"]

    def color(self):
        t = self.peek()
        if not t:
            raise ParseError("محتاج لون", self.no)
        self.p += 1
        if t["type"] == "color":
            return t["value"]
        if t["type"] == "id" and t["value"].lower() in COLORS:
            return COLORS[t["value"].lower()]
        raise ParseError('لون مش معروف: "%s". الألوان: %s' % (t["value"], ", ".join(COLORS)), self.no)

    def end(self):
        if not self.done():
            raise ParseError('فيه كلام زيادة في السطر: "%s"' % self.peek()["value"], self.no)


def _expr(c: _Cur):
    node = _term(c)
    while True:
        t = c.peek()
        if t and t["type"] == "op" and t["value"] in "+-":
            c.next()
            node = {"type": "bin", "op": t["value"], "left": node, "right": _term(c)}
        else:
            return node


def _term(c: _Cur):
    node = _factor(c)
    while True:
        t = c.peek()
        if t and t["type"] == "op" and t["value"] in "*/":
            c.next()
            node = {"type": "bin", "op": t["value"], "left": node, "right": _factor(c)}
        else:
            return node


def _factor(c: _Cur):
    t = c.peek()
    if not t:
        raise ParseError("ناقص قيمة في الحساب", c.no)
    if t["type"] == "op" and t["value"] == "(":
        c.next()
        e = _expr(c)
        cl = c.next()
        if not cl or cl["value"] != ")":
            raise ParseError('ناقص ")"', c.no)
        return e
    if t["type"] == "num":
        c.next()
        return {"type": "num", "value": t["value"]}
    if t["type"] == "kw" and t["value"] == "score":
        c.next()
        return {"type": "var", "name": "score"}
    if t["type"] == "id":
        c.next()
        return {"type": "var", "name": t["value"]}
    raise ParseError('مش فاهم القيمة "%s"' % t["value"], c.no)


def parse(src: str) -> Dict[str, Any]:
    lines = tokenize(src)
    state = {"i": 0}

    def block(stops):
        body = []
        while state["i"] < len(lines):
            L = lines[state["i"]]
            if not L["toks"]:
                state["i"] += 1
                continue
            t0 = L["toks"][0]
            if t0["type"] == "kw" and t0["value"] in stops:
                return body, t0["value"]
            body.append(statement())
        return body, None

    def statement():
        L = lines[state["i"]]
        toks, no = L["toks"], L["no"]
        k = toks[0]["value"] if toks[0]["type"] == "kw" else None
        c = _Cur(toks, no)
        c.next()

        if k == "world":
            st = {"type": "world", "name": c.string(), "line": no}
        elif k == "sky":
            st = {"type": "sky", "color": c.color(), "line": no}
        elif k == "ground":
            st = {"type": "ground", "size": c.num(), "color": c.color(), "line": no}
        elif k in ("gravity", "speed", "jump", "goal"):
            st = {"type": k, "value": c.num(), "line": no}
        elif k == "start":
            st = {"type": "start", "pos": [c.num(), c.num(), c.num()], "line": no}
        elif k == "camera":
            t = c.peek()
            if not t:
                raise ParseError("محتاج نوع الكاميرا: follow أو top أو fixed", no)
            c.next()
            mode = str(t["value"]).lower()
            if mode in ("تابع", "خلف"):
                mode = "follow"
            if mode in ("فوق", "علوي"):
                mode = "top"
            if mode not in ("follow", "top", "fixed"):
                raise ParseError("نوع كاميرا مش معروف: %s (follow / top / fixed)" % t["value"], no)
            st = {"type": "camera", "mode": mode, "line": no}
        elif k == "part":
            pt = c.next()
            if not pt or pt["type"] != "id" or pt["value"] not in TYPE_ALIAS:
                raise ParseError("نوع الجزء مش معروف: %s (box, ball, coin, wall, platform, tree)"
                                 % (pt["value"] if pt else ""), no)
            name = c.string()
            c.need_kw("at", 'محتاج "at" بعد اسم الجزء (يعني فين مكانه)')
            part = {"type": "part", "partType": TYPE_ALIAS[pt["value"]], "name": name,
                    "pos": [c.num(), c.num(), c.num()], "line": no}
            while not c.done():
                if c.kw("size"):
                    part["size"] = [c.num(), c.num(), c.num()]
                elif c.kw("color"):
                    part["color"] = c.color()
                elif c.kw("spin"):
                    part["spin"] = 1 if c.done() else c.num()
                elif c.kw("bounce"):
                    part["bounce"] = True
                elif c.kw("glow"):
                    part["glow"] = True
                else:
                    raise ParseError('مش فاهم "%s" في سطر الجزء (size / color / spin / bounce / glow)'
                                     % c.peek()["value"], no)
            state["i"] += 1
            return part
        elif k == "when":
            if c.kw("start"):
                ev = {"kind": "start"}
            elif c.kw("player"):
                if c.kw("touches"):
                    ev = {"kind": "touch", "name": c.string()}
                elif c.kw("clicks"):
                    ev = {"kind": "click"}
                elif c.kw("jumps"):
                    ev = {"kind": "jump"}
                elif c.kw("falls"):
                    ev = {"kind": "fall"}
                else:
                    raise ParseError('بعد "player" محتاج: touches / clicks / jumps / falls', no)
            elif c.kw("score"):
                c.need_kw("is", 'محتاج "is" بعد score')
                op, val = "==", 0
                if c.kw("more"):
                    c.need_kw("than")
                    op, val = ">=", c.num()
                elif c.kw("less"):
                    c.need_kw("than")
                    op, val = "<=", c.num()
                else:
                    val = c.num()
                ev = {"kind": "score", "op": op, "value": val}
            else:
                raise ParseError('بعد "when" محتاج start أو player أو score', no)
            c.need_kw("do", 'محتاج "do" في آخر سطر when')
            c.end()
            state["i"] += 1
            body, stop = block(["end"])
            if stop != "end":
                raise ParseError('نسيت "end" تقفل الـ when', no)
            state["i"] += 1
            return {"type": "on", "event": ev, "body": body, "line": no}
        elif k == "every":
            secs = c.num()
            if c.is_kw("seconds"):
                c.next()
            c.need_kw("do", 'محتاج "do" في آخر سطر every')
            c.end()
            state["i"] += 1
            body, stop = block(["end"])
            if stop != "end":
                raise ParseError('نسيت "end" تقفل الـ every', no)
            state["i"] += 1
            return {"type": "every", "seconds": secs, "body": body, "line": no}
        elif k == "if":
            lhs = _expr(c)
            t = c.peek()
            if t and t["type"] == "op" and t["value"] in (">", "<", "="):
                c.next()
                cmp_op = "==" if t["value"] == "=" else t["value"]
            elif c.kw("is"):
                if c.kw("not"):
                    cmp_op = "!="
                elif c.kw("more"):
                    c.need_kw("than")
                    cmp_op = ">"
                elif c.kw("less"):
                    c.need_kw("than")
                    cmp_op = "<"
                else:
                    cmp_op = "=="
            else:
                raise ParseError("محتاج مقارنة: is / is not / is more than / is less than", no)
            rhs = _expr(c)
            c.need_kw("then", 'محتاج "then" بعد الشرط')
            c.end()
            state["i"] += 1
            then_body, stop = block(["else", "end"])
            else_body = None
            if stop == "else":
                state["i"] += 1
                else_body, stop2 = block(["end"])
                if stop2 != "end":
                    raise ParseError('نسيت "end" تقفل الـ if', no)
                state["i"] += 1
            elif stop == "end":
                state["i"] += 1
            else:
                raise ParseError('نسيت "end" تقفل الـ if', no)
            return {"type": "if", "cond": {"op": cmp_op, "left": lhs, "right": rhs},
                    "then": then_body, "else": else_body, "line": no}
        elif k == "say":
            st = {"type": "say", "text": c.string(), "line": no}
        elif k == "score":
            op = c.next()
            if not op or op["type"] != "op" or op["value"] not in "+-=":
                raise ParseError("بعد score محتاج + أو - أو = (مثال: score + 1)", no)
            st = {"type": "score", "op": op["value"], "expr": _expr(c), "line": no}
        elif k in ("remove", "hide", "show"):
            st = {"type": k, "name": c.string(), "line": no}
        elif k == "move":
            mv_name = c.string()
            if c.is_kw("by"):
                c.next()
            st = {"type": "move", "name": mv_name,
                  "delta": [c.num(), c.num(), c.num()], "line": no}
        elif k == "color":
            st = {"type": "setcolor", "name": c.string(), "color": c.color(), "line": no}
        elif k == "teleport":
            if c.is_kw("player"):
                c.next()
            c.need_kw("to", 'محتاج "to" بعد teleport')
            st = {"type": "teleport", "pos": [c.num(), c.num(), c.num()], "line": no}
        elif k in ("win", "lose", "restart"):
            st = {"type": k, "line": no}
        elif k == "boost":
            st = {"type": "boost", "value": c.num(), "line": no}
        else:
            raise ParseError('مش فاهم أول كلمة في السطر: "%s". شوف صفحة اللغة.'
                             % toks[0]["value"], no)

        c.end()
        state["i"] += 1
        return st

    body, stop = block([])
    statements = body
    warnings: List[str] = []
    parts = {}

    def walk(items):
        for s in items:
            if s["type"] == "part":
                parts[s["name"]] = s
            elif s["type"] == "on":
                walk(s["body"])
            elif s["type"] == "every":
                walk(s["body"])
            elif s["type"] == "if":
                walk(s["then"])
                if s["else"]:
                    walk(s["else"])
            elif s["type"] in ("remove", "move", "hide", "show", "setcolor") and s["name"] not in parts:
                warnings.append('سطر %s: الجزء "%s" مش متعرّف في الكود' % (s["line"], s["name"]))
            if s["type"] == "on" and s["event"]["kind"] == "touch" and s["event"]["name"] not in parts:
                warnings.append('سطر %s: بتلمس "%s" وهو مش موجود'
                                % (s["line"], s["event"]["name"]))

    walk(statements)
    return {"statements": statements, "warnings": warnings}


# --------------------------------------------------------------------------- #
# helpers used by the MCP tools
# --------------------------------------------------------------------------- #

def summarize(ast: Dict[str, Any]) -> Dict[str, Any]:
    st = ast["statements"]
    parts = [s for s in st if s["type"] == "part"]
    events = [s for s in st if s["type"] == "on"]
    every = [s for s in st if s["type"] == "every"]
    settings = {s["type"]: s.get("value") for s in st if s["type"] in
                ("gravity", "speed", "jump", "goal")}
    return {
        "parts": len(parts),
        "part_types": sorted({p["partType"] for p in parts}),
        "events": [e["event"]["kind"] + (":" + e["event"]["name"] if e["event"].get("name") else "")
                   for e in events],
        "timers": len(every),
        "settings": settings,
        "warnings": ast["warnings"],
    }


def _part_radius(part: Dict[str, Any]) -> float:
    size = part.get("size") or {
        "coin": [0.9, 0.9, 0.9], "ball": [1, 1, 1], "box": [1, 1, 1],
        "wall": [6, 4, 0.6], "platform": [6, 0.5, 6], "tree": [1.6, 3.2, 1.6],
    }[part["partType"]]
    return max(size[0], size[2]) / 2.0


def simulate(ast: Dict[str, Any]) -> Dict[str, Any]:
    """Rough reachability check, not a physics engine.

    Walks a straight line from the start to each coin in the order the script
    declares them, firing the matching touch handlers, and reports whether the
    goal can be reached that way. Good enough to catch "the game can never be
    won", "the goal is higher than the number of coins", "a coin has no handler".
    """
    st = ast["statements"]
    goal = 0
    for s in st:
        if s["type"] == "goal":
            goal = s["value"]
    parts = [s for s in st if s["type"] == "part"]
    coins = [p for p in parts if p["partType"] == "coin"]
    handlers = {}
    for s in st:
        if s["type"] == "on" and s["event"]["kind"] == "touch":
            handlers.setdefault(s["event"]["name"], []).append(s["body"])

    def run_body(body, score):
        for s in body:
            if s["type"] == "score":
                v = _eval(s["expr"], score)
                score = score + v if s["op"] == "+" else (score - v if s["op"] == "-" else v)
            elif s["type"] == "if":
                a, b = _eval(s["cond"]["left"], score), _eval(s["cond"]["right"], score)
                op = s["cond"]["op"]
                ok = {"==": a == b, "!=": a != b, ">": a > b, "<": a < b,
                      ">=": a >= b, "<=": a <= b}.get(op, False)
                score = run_body(s["then"] if ok else (s["else"] or []), score)
        return score

    score = 0
    timeline = []
    unreachable = []
    for coin in coins:
        if coin["name"] not in handlers:
            unreachable.append(coin["name"])
            continue
        for body in handlers[coin["name"]]:
            score = run_body(body, score)
        timeline.append({"coin": coin["name"], "pos": coin["pos"], "score": score})

    ok = True
    notes = []
    if goal <= 0:
        notes.append("مفيش هدف (goal) — اللعبة مش هتخلص لوحدها")
        ok = False
    elif score < goal:
        notes.append("الهدف %s والنقاط اللي ممكن تتجمع %s" % (goal, score))
        ok = False
    if unreachable:
        notes.append("عملات من غير when player touches: %s" % ", ".join(unreachable))
    if not coins and goal > 0:
        notes.append("مفيش عملات خالص")
        ok = False

    return {"winnable": ok, "final_score": score, "goal": goal,
            "timeline": timeline, "notes": notes}


def _eval(node, score):
    if not node:
        return 0
    if node["type"] == "num":
        return node["value"]
    if node["type"] == "var":
        return score if node["name"] == "score" else 0
    a, b = _eval(node["left"], score), _eval(node["right"], score)
    return {"+": a + b, "-": a - b, "*": a * b, "/": (a / b if b else 0)}[node["op"]]


def validate(src: str) -> Dict[str, Any]:
    try:
        ast = parse(src)
    except ParseError as e:
        return {"ok": False, "errors": [{"line": e.line, "message": e.message}], "warnings": []}
    except Exception as e:  # noqa: BLE001 - never crash a tool call
        return {"ok": False, "errors": [{"line": 0, "message": str(e)}], "warnings": []}
    sim = simulate(ast)
    return {"ok": True, "errors": [], "warnings": ast["warnings"],
            "summary": summarize(ast), "simulation": sim}


def reference_markdown() -> str:
    out = ["# EasyLang (Sahl) — language reference", ""]
    out.append("One statement per line. Blocks open with `do` and close with `end`. "
               "Comments start with `--`. Keywords work in Arabic or English.")
    out.append("")
    for canon, names in KW.items():
        out.append("- `%s` — Arabic: %s" % (canon, ", ".join(names[1:])))
    out.append("")
    out.append("Part types: " + ", ".join(PART_TYPES))
    out.append("Colors: " + ", ".join(COLORS))
    out.append("")
    out.append("A minus glued to a digit is a negative number (`-3`); "
               "a minus with a space after it is subtraction (`5 - 3`).")
    return "\n".join(out)


if __name__ == "__main__":
    import sys
    src = open(sys.argv[1], encoding="utf-8").read() if len(sys.argv) > 1 else sys.stdin.read()
    print(json.dumps(validate(src), ensure_ascii=False, indent=2))

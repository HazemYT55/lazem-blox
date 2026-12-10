/* Node test harness for the language, examples and safety filter.
   Run:  node tests/run-tests.mjs        (from the lazam-world folder) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// load the browser scripts into this process (they attach to globalThis)
for (const f of ['js/safety.js', 'js/lang.js', 'js/examples.js', 'js/pack.js']) {
  new Function(read(f))();
}
const { Lang, Examples, Safety, Pack } = globalThis.LZ;

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; } else { fail++; fails.push(name + (extra ? ' — ' + extra : '')); }
}
function throws(name, fn, wantLine) {
  try { fn(); fail++; fails.push(name + ' — did not throw'); }
  catch (e) {
    if (wantLine && e.line !== wantLine) { fail++; fails.push(`${name} — line ${e.line} !== ${wantLine}: ${e.message}`); }
    else pass++;
  }
}

/* 1. every built-in example parses */
for (const ex of Examples) {
  try {
    const ast = Lang.parse(ex.code);
    const parts = ast.statements.filter((s) => s.type === 'part').length;
    const events = ast.statements.filter((s) => s.type === 'on').length;
    ok(`example ${ex.id} parses`, parts > 0, 'no parts');
    ok(`example ${ex.id} has events`, events > 0, 'no events');
    ok(`example ${ex.id} no warnings`, ast.warnings.length === 0, ast.warnings.join('; '));
  } catch (e) {
    fail++; fails.push(`example ${ex.id} threw: ${e.message} (line ${e.line})`);
  }
}

/* 2. arabic keywords produce the same structure as english */
const en = `world "x"
sky #87ceeb
ground 30 green
goal 3
part coin "c1" at 1 1 1
when player touches "c1" do
  score + 1
  remove "c1"
end`;
const ar = `عالم "x"
سماء #87ceeb
أرض 30 green
هدف 3
جزء عملة "c1" عند 1 1 1
عندما اللاعب يلمس "c1" اعمل
  نقاط + 1
  احذف "c1"
نهاية`;
try {
  const a = Lang.parse(en), b = Lang.parse(ar);
  ok('arabic == english (statement types)',
    JSON.stringify(a.statements.map((s) => s.type)) === JSON.stringify(b.statements.map((s) => s.type)));
  ok('arabic touch event name', b.statements[5].event.name === 'c1');
} catch (e) { fail++; fails.push('arabic parse threw: ' + e.message); }

/* 3. negative coordinates + arithmetic */
try {
  const ast = Lang.parse(`part box "b" at -3 2 -1.5
part ball "c" at 0 0 0 color gold spin 2
when start do
  score + (2 * 3)
end`);
  ok('negative numbers', ast.statements[0].pos.join(',') === '-3,2,-1.5');
  ok('modifiers', ast.statements[1].color === '#f2c14e' && ast.statements[1].spin === 2);
  ok('arith ast', ast.statements[2].body[0].expr.type === 'bin');
} catch (e) { fail++; fails.push('numbers threw: ' + e.message + ' line ' + e.line); }

/* 4. error messages carry the right line */
throws('missing end', () => Lang.parse('when start do\n  say "hi"'), 1);
throws('unknown keyword', () => Lang.parse('fly up'), 1);
throws('bad color', () => Lang.parse('sky #12'), 1);
throws('unclosed string', () => Lang.parse('say "hi'), 1);
throws('part without at', () => Lang.parse('part box "b" 0 0 0'), 1);
throws('unknown part type', () => Lang.parse('part dragon "d" at 0 0 0'), 1);
throws('junk at end of line', () => Lang.parse('goal 3 4'), 1);
throws('unknown camera', () => Lang.parse('camera banana'), 1);

/* 5. if / else and every */
try {
  const ast = Lang.parse(`if score is more than 2 then
  win
else
  say "لسه"
end
every 3 seconds do
  say "tick"
end`);
  ok('if cond op', ast.statements[0].cond.op === '>');
  ok('if has else', ast.statements[0].else && ast.statements[0].else.length === 1);
  ok('every seconds', ast.statements[1].seconds === 3);
} catch (e) { fail++; fails.push('if/every threw: ' + e.message + ' line ' + e.line); }

/* 5b. commands inside events: move/color/hide/show/teleport/boost */
try {
  const ast = Lang.parse(`part ball "b1" at 0 2 0 color teal
every 3 seconds do
  move "b1" by 0 0.5 0
  color "b1" red
  hide "b1"
  show "b1"
  teleport player to 1 2 3
  boost 1.5
end`);
  const body = ast.statements[1].body;
  ok('move delta', body[0].delta.join(',') === '0,0.5,0', JSON.stringify(body[0]));
  ok('setcolor', body[1].color === '#e2504a');
  ok('teleport', body[4].pos.join(',') === '1,2,3');
  ok('boost', body[5].value === 1.5);
} catch (e) { fail++; fails.push('command block threw: ' + e.message + ' line ' + e.line); }

/* 6. warnings for unknown part references */
try {
  const ast = Lang.parse('part coin "c1" at 0 1 0\nwhen player touches "ghost" do\n  say "x"\nend');
  ok('warns on unknown part', ast.warnings.length === 1, JSON.stringify(ast.warnings));
} catch (e) { fail++; fails.push('warning test threw: ' + e.message); }

/* 7. safety */
const chat = Safety.filterChat('كلمني على 0558587455');
ok('phone masked', chat.ok && chat.text.includes('[رقم]'), chat.text);
ok('email masked', Safety.filterChat('mail me a@b.com').text.includes('[إيميل]'));
ok('blocked word', !Safety.filterChat('you are shit').ok);
ok('blocked arabic', !Safety.filterChat('يا شرموط').ok);
ok('normal arabic passes', Safety.filterChat('يلا نلعب سوا').ok);
ok('name too short', !Safety.checkName('a').ok);
ok('code injection refused', !Safety.checkGame('x', '<script>alert(1)</script>').ok);

/* 8. published games are stored scrambled and round-trip exactly */
for (const ex of Examples) {
  const packed = Pack.pack(ex.code, 'game-' + ex.id);
  ok(`pack ${ex.id} hides the source`, !packed.includes('world') && !packed.includes('عالم'), packed.slice(0, 24));
  ok(`pack ${ex.id} round-trips`, Pack.unpack(packed, 'game-' + ex.id) === ex.code);
  ok(`pack ${ex.id} looks packed`, Pack.isPacked(packed));
}
ok('pack differs per game id', Pack.pack('world "x"', 'a') !== Pack.pack('world "x"', 'b'));
const tricky = 'قلب "ج" -- 🎮\ngoal 3';
ok('pack survives arabic + emoji', Pack.unpack(Pack.pack(tricky, 'z'), 'z') === tricky);
try { Pack.unpack('nope', 'z'); fail++; fails.push('pack accepted junk'); } catch (e) { pass++; }

/* report */
console.log(`\n${pass} passed, ${fail} failed`);
if (fails.length) {
  console.log('\nFAILURES:');
  fails.forEach((f) => console.log(' - ' + f));
  process.exit(1);
}
console.log('ALL GREEN');

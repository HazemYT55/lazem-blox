# لغة Sahl — المرجع الكامل

الاسم شغال مؤقت (Sahl = سهل). لو عايز تسميها EasyLang زي ما قلت، الاسم في مكان واحد:
`js/lang.js` أول سطر `var META = { name: 'Sahl', ext: '.sahl' }`.

## القواعد الأساسية

1. **سطر واحد = أمر واحد.** مفيش فاصلة منقوطة.
2. **التعليق** يبدأ بـ `--` (مش `#`، لأن `#` للّون).
3. **البلوك** يفتح بـ `do` ويقفل بـ `end`.
4. **عربي أو إنجليزي**: كل كلمة ليها مرادف عربي. تقدر تخلط، بس الأحسن تختار واحدة.
5. **الأرقام**: `-3` ملزوقة = سالب. `5 - 3` فيها مسافة = طرح.

## إعدادات العالم

```
world "اسم اللعبة"
sky #87ceeb            -- لون السما (أو اسم لون)
ground 40 green        -- حجم الأرض ولونها
gravity 22             -- الجذب (أكبر = تقيل)
speed 7                -- سرعة اللاعب
jump 10                -- قوة النطة
start 0 1 0            -- مكان البداية
goal 5                 -- عدد النقاط اللي تكسب بيها
camera follow          -- follow / top / fixed
```

## الأجزاء

```
part box "جدار" at 4 2 0 size 1 4 1 color gray
part coin "c1" at 2 1 3
part ball "b1" at -3 2 0 color gold spin
part platform "p1" at 0 3 -5 size 6 0.5 6
part wall "w1" at 0 2 8 size 8 4 1
part tree "t1" at 6 0 -6
```

الأنواع: `box` (صندوق) · `ball` (كرة) · `coin` (عملة) · `wall` (حيطة) · `platform` (منصة) · `tree` (شجرة).

زيادات اختيارية: `size x y z` · `color` · `spin` (بتلف) · `bounce` (بتنط) · `glow` (لمعة).

الصندوق والحيطة والمنصة والشجرة **مصمتين** (تقف عليهم / يسدوك). العملة والكرة **بيتلمسوا**.

## الأحداث

```
when start do ... end                     -- أول ما تبدأ
when player touches "c1" do ... end       -- لمّس جزء
when player clicks do ... end             -- دوس بماوس
when player jumps do ... end              -- نط
when player falls do ... end              -- وقع من العالم
when score is 5 do ... end                -- النقاط وصلت 5
when score is more than 2 do ... end      -- أكبر من
every 3 seconds do ... end                -- كل 3 ثواني
```

## الأوامر

```
score + 1                 -- زوّد
score - 1                 -- قلل
score = 0                 -- صفّر
say "برافو!"              -- رسالة على الشاشة
remove "c1"               -- شيل الجزء خالص
hide "c1"  /  show "c1"   -- خبّي / اظهر
move "b1" by 0 1 0        -- حرّك الجزء
color "b1" red            -- غيّر اللون
teleport player to 0 1 0  -- انقل اللاعب
boost 1.6                 -- سرعة زيادة 4 ثواني
win  /  lose  /  restart  -- كسبت / خسرت / من الأول
```

## الشروط والحساب

```
if score is 3 then
  say "تلاتة!"
end

if score is more than 2 then
  win
else
  say "لسه"
end

score + (2 * 3)
```

المقارنات: `is` (يساوي) · `is not` (مش يساوي) · `is more than` (أكبر من) · `is less than` (أصغر من).

## الألوان

أسماء: red, blue, green, gold, white, black, gray, sky, orange, purple, pink, brown, teal, lime, yellow, navy.
أو كود: `#ff0000` / `#f00`.

## الأخطاء

الخطأ بيقولك رقم السطر والسبب بالعربي:

```
خطأ في السطر 12: نسيت "end" تقفل الـ when
خطأ في السطر 4: لون مش معروف: "banana"
خطأ في السطر 7: فيه كلام زيادة في السطر: "3"
```

## مثال كامل

```
world "اجمع العملات"
sky #87ceeb
ground 40 green
speed 7
jump 10
goal 3

part coin "c1" at 4 1 0
part coin "c2" at -4 1 3
part coin "c3" at 0 1 -5

when start do
  say "اجمع التلاتة"
end

when player touches "c1" do
  score + 1
  remove "c1"
end
```

نفس اللعبة بالعربي في `ai/solutions/t4.sahl`.

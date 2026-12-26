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

---

# إضافات v15 — الأجزاء بقى ليها خصائص وسلوك

الجزء مش بس مكعب بيتحرك: بقى ليه خصائص بتتكتب في نفس سطر `part`، وسلوك بيتكتب كأمر لوحده.

## خصائص الجزء (في آخر سطر part)

```
part box "b1" at 0 1 0 opacity 0.4           -- شفاف
part box "b2" at 4 1 0 nocollide            -- اللاعب يعدّي منه
part box "b3" at 0 1 -4 light               -- بينوّر حواليه
part platform "p1" at 0 1 0 label "البداية" -- اسم بيتكتب فوق الجزء
part box "خطر" at 4 1 0 damage 25           -- ياخد من الصحة
part ball "شفا" at -4 1 0 heal 20           -- يرجّع الصحة
part platform "نطة" at 0 0 6 pad 18         -- منطاط يطيّرك
part platform "سير" at 0 0 -6 belt 6        -- سير بيزقّك
part coin "c9" at 2 1 2 value 5             -- عملة بتتحسب لوحدها
part coin "c8" at 2 1 2 value 1 respawn 4   -- وبترجع بعد 4 ثواني
part box "عدو" at 8 1 0 hp 3 damage 10      -- ليه نقاط حياة (hit)
part platform "p2" at 0 1 0 rotate 45       -- زاوية ثابتة
```

## سلوك الجزء (أمر لوحده)

```
patrol "p1" to 6 1 0 in 2 seconds   -- يمشي للمكان ده ويرجع (دورية)
chase "enemy" speed 4               -- يجري ورا اللاعب
orbit "b1" radius 4 speed 2         -- يلف في دايرة
bob "c1" amount 0.6                 -- يطفو فوق وتحت
spin "c1" speed 3                   -- لفة مستمرة
tween "p1" to 0 6 0 in 1 seconds    -- حركة لمكان مرة واحدة
rotate "p1" 45                      -- زاوية ثابتة
revive "c1"                         -- يرجّع جزء اتشال
spark "c1"                          -- شرر حوالين الجزء
shake 1                             -- رجّة في الكاميرا
freeze / unfreeze                   -- تجميد اللاعب وفكّه
```

## الشاشة والصحة

```
hud "اجمع 10"        -- سطر ثابت فوق الشاشة
hud clear            -- يمسحه
countdown 30         -- عدّاد تنازلي
health 100           -- الصحة
damage 20            -- ينقص الصحة
```

## أحداث جديدة

```
when player near "c1" within 4 do ... end    -- لما يقرّب من الجزء
when player dies do ... end                  -- لما صحته تخلص
when player joins do ... end                 -- لما حد يدخل (أونلاين)
when timer ends do ... end                   -- لما العدّاد يخلص
```

## متغيرات وإعدادات بتتغيّر في اللعب

```
let x = 0
set x = x + 1
if x is 3 then ... end

set speed 12      -- سرعة اللاعب
set jump 14       -- قوة النطة
set gravity 5     -- جذب القمر
```

`time` في أي حساب بيرجّع ثواني العدّاد الباقية.

## أنواع جديدة: منحدر واسطوانة (v15.2)

```
part ramp "طلع" at 0 1.5 -6 size 6 3 6      -- منحدر، اللاعب يمشي عليه ويطلع
part cylinder "برميل" at -6 1 2 size 1.4 2 1.4
```

المنحدر بيمشي عليه اللاعب فعلاً (المحرك بيحسب ارتفاع السطح)، والاسطوانة صلبة زي الصندوق.

## الأبواب

```
open "باب" in 1 seconds     -- الباب يرتفع ويفتح
close "باب" in 1 seconds    -- يرجع يقفل
```

## الدوس باللمس

`when player clicks do` و`when player clicks "اسم" do` بيشتغلوا على الموبايل كمان: أي دوسة قصيرة على الشاشة
(من غير سحب) بتتحسب كليك، ولو الدوسة على جزء معيّن بيطلع اسمه.

## الواجهة على الشاشة (v15.15)

كل مكان بالأرقام من 0 لـ 100 (نسبة من الشاشة)، فالواجهة تشتغل على الموبايل والكمبيوتر.

```
gui panel "لوحة" at 4 4 size 92 14 color #0b1220 round 14   -- خلفية بزوايا مدورة
gui text "عنوان" "لعبة جمع العملات" at 8 6 font 18 color #ffffff
gui bar "صحة" at 8 14 size 60 4 color #2fa84f value 100 max 100
gui button "زر" "ابدأ" at 8 76 size 40 9 color #4f46e5

when player taps "زر" do
  gui set "صحة" value 40
  gui set "عنوان" text "نقصت صحتك"
  gui hide "زر"
end

## قوائم ونوافذ وأيقونات (v15.16)

```
gui menu "قائمة" "اختار" at 10 30 size 46 40 items "ابدأ" "مساعدة" "خروج"
gui dialog "تأكيد" "تحب تبدأ من جديد؟" yes "أيوه" no "لأ" at 8 40 size 84 26
gui image "عملة" coin at 84 4 size 10 8
gui board "مت" at 60 20 size 34 30
gui list "متجر" "اختار" at 8 16 size 52 40 items "سيف 10" "درع 20"
gui input "اسمك" "اكتب اسمك" at 8 62 size 52 8
gui slider "السرعة" at 8 70 size 52 6 max 30 value 14   -- شريط سحب، رقمه في متغير slider
gui bar "صحة" at 8 84 size 62 4 color #e2504a auto health   -- الشريط بيتحرك لوحده مع صحة اللاعب
gui bar "وقت" at 8 88 size 62 4 color #4f46e5 auto timer    -- وبينقص لوحده مع الوقت
gui bar "تقدم" at 8 92 size 62 4 color #2fa84f auto score max 10  -- ويمتلي مع النقاط

when player taps "السرعة" do
  speed slider            -- السرعة بتتغير وانت بتسحب
end

when player taps "متجر" do    -- اللي اتلمس في القايمة في متغير tapped
  score + 1
end

gui pad "اسهم" at 6 70 size 30 22        -- أسهم تحرّك اللاعب (بتشيل الجويستيك الجاهز)
gui jump "نطة" "نط" at 74 74 size 22 16  -- زرار نطة على الشاشة
gui team "فريقي" at 8 20 size 40 6      -- الفريق ونقاطه (مع team "الحمر" 0)
gui best "أفضل" at 60 14 size 34 6      -- أفضل نتيجة محفوظة للعبة
gui counter "نقاط" at 62 5 size 32 6      -- عداد نقاط بيتحدّث لوحده
gui timer "وقت" at 8 14 size 22 6         -- عداد وقت بينزل مع countdown

gui open "قائمة"       -- تفتح
gui close "قائمة"      -- تقفل
gui show "تأكيد"       -- تظهر النافذة
gui set "مت" row "علي" 10   -- تحط نتيجة في المتصدرين
gui set "مت" row "أنت" score -- نتيجتك من النقاط على طول

when player taps "مساعدة" do   -- عنصر جوه القائمة
  gui show "تأكيد"
  gui close "قائمة"
end
```

الأيقونات الجاهزة: coin / heart / star / key / sword / clock / trophy / skull / bolt / flag / gift / fire / crown / gem / shield / rocket / ball / car

gui set "عنوان" text "كلام جديد"   -- تغيير النص
gui set "رقم" text score            -- النص من متغير (نقاط / وقت / typed)
gui set "صحة" value 40              -- تغيير الشريط
gui set "أيقونة" icon star          -- تغيير الأيقونة
gui set "لوحة" color #e2504a        -- تغيير اللون
gui set "عنوان" font 22             -- حجم الخط
gui set "زر" x 20 / y 60            -- تحريك العنصر
gui set "زر" w 40 / h 10            -- حجم العنصر

gui pop "زر"          -- العنصر ينبض
gui shake "لوحة"       -- يتهز (لما تاخد ضرر مثلاً)
gui slide "قائمة"      -- يدخل بحركة

gui show "لوحة"      -- تظهر عنصر
-- النص والأيقونة بيتلمسوا على طول، وأي عنصر تاني تحطّ بعده `tap` يبقى بيتلمس
-- مثال: gui text "عنوان" "دوس عليّ" at 10 10 tap   ثم   when player taps "عنوان" do ... end
gui hide "لوحة"      -- تخفيه
```

## بورتال (v15.36)

```
part box "بورتال" at 0 1 -6 size 3 3 0.5 color #4f46e5 neon portal "مكان2" label "ادخل"
part box "مكان2" at 0 1 -24 size 4 1 4 color #2fa84f
```

أي جزء فيه `portal "اسم جزء تاني"` بينقلك لمكان الجزء التاني لما تدخله.

## أزرار ووميض (v15.34)

```
part box "زرار" at 4 0.5 0 size 2 1 2 color #e2504a button label "دوس"

when player clicks "زرار" do
  flash "عدو"
  hit "عدو" 1
end
```

`button` بيخلّي الجزء ينزل لتحت شوية لما اللاعب يدوس عليه، و`flash "name"` بيعمل وميض أبيض سريع على أي جزء.

## كرسي تقعد عليه (v15.33)

```
part box "كرسي" at 0 0.5 -5 size 2 1 2 color #8b5a2b seat
```

أي جزء فيه `seat` اللاعب بيقعد عليه لما يقرب، وأي حركة أو زرار نط بيقوّمه.

## شخصية بتتكلم (v15.31)

```
part box "رجل" at 0 1 -6 size 1 2 1 color #f2c14e talk "أهلاً بيك! خد العملات اللي ورايا"
```

أي جزء ليه `talk` بيطلع فوقه بالونة كلام لما اللاعب يقرب منه، وبتختفي بعد شوية وبترجع لما يقرّب تاني.

## شريط حياة فوق العدو (v15.29)

```
part box "عدو" at 0 1 -8 size 2 2 2 color #e2504a hp 4

when player taps "زر" do
  hit "عدو" 1
end
```

أي جزء ليه `hp` بيطلع فوقه شريط حياة صغير بيتحرك معاه، وبينقص لما حد يضربه، وبيبقى أحمر لما يقرب يخلص.

## مناطق وأصوات (v15.14)

```
part box "زون" at 0 1 -6 size 8 4 8 zone      -- منطقة شفافة، مش صلبة
part coin "c1" at 2 1 3 sound "coin"          -- صوت بيتشغّل لما تلمسه

when player enters "زون" do                   -- لما اللاعب يدخل المنطقة
  hud "دخلت"
end

when player leaves "زون" do                   -- لما يطلع منها
  hud "خرجت"
end
```

## شكل اللاعب (v15.11)

```
look shirt #e2504a     -- لون القميص
look pants #24304a     -- لون البنطلون
look skin #e8c39e      -- لون البشرة
look hair short        -- short / spiky / long / none
look hat crown         -- cap / beanie / crown / none
```

## كاميرا أول شخص (v15.12)

```
camera first           -- تشوف بعين اللاعب (بيختفي جسمه)
```

## نقشات على الأجزاء (v15.13)

```
part box "b1" at 0 1 0 color #3b6be2 pattern stripes
part box "b2" at 2 1 0 color #2fa84f pattern checker white
part box "b3" at 4 1 0 color #f2c14e pattern dots #e2504a
```

اللون الأساسي بيتكتب قبل `pattern`، واللون التاني (اختياري) بعدها.

## مناطق بتغيّر اللاعب (v15.10)

```
part box "موت" at 4 1 0 kill              -- يموتك على طول (killbrick)
part platform "سرعه" at 0 0 0 speed 14    -- يغيّر سرعة اللاعب
part box "قمر" at 0 0 0 gravity 6         -- جذب خفيف (قمر)
```

## سماوات جاهزة ونقط رجوع (v15.8)

```
sky night        -- day / sunset / night / space / desert (أو أي لون)
setspawn 0 1 0   -- مكان الرجوع بعد الموت
teleport player to "c1"   -- انقل اللاعب لمكان جزء بالاسم
```

## كود جاهز (v15.9)

في المحرر زرار **＋ كود جاهز**: بتحط بلوك شغال في مكان المؤشر بدوسة واحدة
(عملة، منصة نطة، سير، منحدر، باب بزر، عدو بيجري وراك، مؤقت وكسب/خسارة، اجمع أي عملة، شاشة، صحة وموت).

## مواد الأجزاء (v15.7)

```
part ball "كرورة" at 0 1 0 metal     -- معدن لامع
part box "لوحة" at 3 1 0 neon color red   -- نيون بينوّر بلونه
```

وفي لوحة البناء زرارين زيادة: **معدن** و**نيون**.
والمحرك بقى بيعمل صوت لوحده لما تلمس عملة (coin) أو تاخد ضرر (hit) أو ترجع صحة (power) أو تفتح باب (door)،
وبيرجّ الكاميرا رجّة صغيرة مع الضربات الكبيرة.

## كاميرا أقرب وأبعد (v15.6)

```
camera close     -- كاميرا قريبة من اللاعب
camera far       -- كاميرا بعيدة تشوف اللعبة كلها
```

وفي المحرر زرار **نسخة** بيعمل نسخة جديدة من اللعبة اللي شغال عليها (id جديد، فالحفظ مش بيمسح الأصل)،
ولو نشرت لعبة بتقدر تفتح كودها تاني من صفحتها (**✎ شوف الكود**) وتعدّل وتنشر من جديد.

## لمسة واحدة لكل النوع (v15.5)

بدل ما تكرر نفس البلوك لكل عملة:

```
when player touches coin do
  score + 1
  remove touched      -- touched = الجزء اللي اتلمس دلوقتي
end
```

بيشتغل مع أي نوع: `box` / `coin` / `ball` / `wall` / `platform` / `tree` / `ramp` / `cylinder` / `person`.

أسماء أصوات زيادة: `sound "coin"` · `sound "hit"` · `sound "door"` · `sound "power"` · `sound "click"` · `sound "sparkle"`.

## حساب وأرقام عشوائية (v15.4)

```
score + random 1 5        -- رقم عشوائي من 1 لـ 5
score + (7 % 3)           -- باقي القسمة (1)
if score is more than 2 and score is less than 5 then ... end
if score is 0 or score is 10 then ... end
set jumps 2               -- نطتين في الهوا (دبل جامب)
```

وفي اللعب في زرار **⏸ وقفة** جنب "خروج من اللعبة" بيوقف اللعبة ويرجّعها.

## حاجات كمان (v15.1)

```
if near "c1" within 3 then ... end   -- شرط مسافة جوه أي حدث
fade "c1" to 0.2 in 1 seconds        -- شفافية بالتدريج
label "c1" "نص جديد"                 -- غيّر الاسم اللي فوق الجزء
teleportpart "c1" to 0 5 0           -- انقل الجزء لمكان فوراً
```

## مثال كامل

```
world "كورس المنصات"
ground 50 green
speed 7
jump 11
goal 4

part platform "نطة" at 0 0 2 pad 20 label "نط!"
part platform "سير" at 0 3 -4 size 4 0.4 4 belt 6
part box "خطر" at 0 5 -10 size 4 1 1 damage 25
part platform "دورية" at 0 7 -16 size 4 0.4 4
patrol "دورية" to 0 7 -12 in 2 seconds
part coin "c1" at 0 9 -16 value 1 respawn 5

when start do
  hud "اجمع 4 عملات"
  countdown 60
end

when timer ends do
  lose
end
```


## لازم AI جوه المحرر (v15.19)

في شريط المحرر فيه زرار **🤖 لازم AI**. تكتب اللي عايزه بالعربي:

```
اعملي لعبة اجمع 5 عملات واهرب من وحش
```

- لازم AI يكتب كود Sahl كامل، ويعرضه في صندوق تحت قبل أي حاجة.
- الكود مايتحطش في المحرر غير لما تدوس **حطّه في المحرر** (أو **حطّه وجرّبها**).
- لو الكود فيه خطأ، بيحاول يصلّحه مرتين لوحده، ولو مش عارف بيقولك الخطأ.
- 10 قوالب جاهزة فوق (اجمع عملات، اهرب من الوحش، باركور، متاهة، لعبة بمنيو، سير ونطة، سباق، زرار وسكور، باب وسر، متصدرين) ودي شغالة حتى لو النت قطع.
- المحرك: Pollinations من غير مفتاح، نفس الطريق اللي Lazem-AI بيستخدمه.


اللي اللاعب بيكتبه في `gui input` بيتحفظ في متغير اسمه `typed`، واللي بيتلمس في `gui list` بيتحفظ في `tapped`.

```
when player taps "متجر" do
  if tapped is "سيف 10" then
    score - 10
    say "اشتريت السيف"
  end
end

say tapped        -- say و hud بيقبلوا متغير
hud score
```

## أجزاء بتنزل لوحدها (v15.18)

`spawner` بيخلّي الجزء يولّد نسخة من نفسه كل كام ثانية، والنسخة بتنزل لتحت لحد ما تخرج من العالم — زي مطر النيازك.

```
part ball "نيازك" at 0 14 0 size 1.7 1.7 1.7 color #e2504a damage 15 spawner 1.4 max 7 opacity 0.18 nocollide
```

- `spawner 1.4` = كل 1.4 ثانية تنزل نسخة
- `max 7` = أقصى 7 نسخ في الهوا في نفس الوقت (الأقدم بيتشال لو زادوا)
- الجزء اللي فيه `spawner` خليه `opacity 0.18 nocollide` عشان يبقى مولّد مش حاجة اللاعب بيخبط فيها
- النسخ بتنزل كاملة اللون، وبتاخد نفس خواص الجزء (damage / value / color / size)

## حاجة بتبعك (v15.19)

`follow 3` بيخلّي الجزء يمشي وراك على بعد 3 — حيوان أليف أو مرشد صغير.

```
part box "كلب" at 2 0.5 3 size 1 1 1 color #8b5a2b follow 3
```

الجزء بيلف في اتجاه اللاعب وبيقرب لو بعد أكتر من الرقم اللي كتبته.

## حاجة مربوطة باللاعب (v15.20)

`weld` بيخلّي الجزء يتحرك مع اللاعب وهو محافظ على مكانه منه — قبعة على راسه، أو سيف في إيده.

```
part box "قبعة" at 0 2 0 size 1.1 0.4 1.1 color #4f46e5 weld
```

## لوحة = شاشة (v15.21)

لو خفيت لوحة (`gui hide "لوحة"`) كل حاجة مرسومة عليها بتختفي معاها، ولما تظهرها (`gui show`) بترجع كلها. يعني تقدر تعمل شاشة شرح كاملة وتفتحها وتقفلها بزرار واحد.

```
gui panel "شرح" at 6 21 size 88 44 color #0b1220 round 16
gui text "شرح1" "اجمع 8 جواهر قبل ما الوقت يخلص" at 12 27 font 13 color #ffffff
gui button "رجوع" "رجوع" at 30 50 size 40 9 color #4f46e5

when start do
  gui hide "شرح"
end

when player taps "زر" do
  gui show "شرح"
end
```

ومثال «جزيرة الكنز» بيوري ده كله في لعبة واحدة: كلب بيتبعك، قبعة مربوطة، جواهر بتنزل، شاشة شرح، وشريط صحة ووقت لوحدهم.

## الضربة بترميك (v15.22)

أي جزء فيه `damage` بقى يرمي اللاعب بعيد عنه لما يخبطه، ومع `knock` تتحكم في قوة الرمي.

```
part box "وحش" at 0 1 -8 size 2 2 2 damage 20 knock 14
```

- `knock` رقم أكبر = رمي أبعد، والافتراضي 7
- الضربة كمان بترفع اللاعب لفوق شوية وبتهز الشاشة لو الضرر 10 أو أكتر

## شريط صحة البوس (v15.23)

الشريط يقدر يتبع جزء معيّن: `auto "اسم الجزء"` — بيقرا نقاط حياته من `hp` بتاعته.

```
part box "وحش" at 0 1.5 -10 size 3 3 3 color #e2504a glow damage 12 knock 10 hp 10
gui bar "البوس" at 16 15 size 68 5 color #e2504a auto "وحش"

when player touches "وحش" do
  hit "وحش" 1
end
```

ولاحظ: أي جزء تكتبه في `when player touches` بقى بيتلمس حتى لو مفيش فيه ضرر أو عملة، فتقدر تخلي أي شكل زرار أو هدف.

## الأصوات (v15.24)

`sound "اسم"` بيشغّل صوت، وأي جزء فيه `sound "..."` بيصوّت لما اللاعب يلمسه. الأسماء الجاهزة:

coin / win / lose / jump / hit / bounce / splash / whoosh / alarm / pop / boom / power / sparkle / levelup / click

وعلى الموبايل الصوت معاه اهتزاز خفيف مع الضربة (hit / boom)، ومع الخسارة، ومع الفوز.

## رقم على الشريط (v15.25)

حط `number` في سطر الشريط فيكتب جواه الرقم: `60 / 100`، وبيتحدّث مع الشريط لوحده.

```
gui bar "صحة" at 8 84 size 62 5 color #2fa84f auto health number
gui bar "وقت" at 8 90 size 62 5 color #4f46e5 auto timer number
```

## مجموعات الأجزاء (v15.26)

`group "اسم"` بيحط أجزاء في مجموعة واحدة، و`hide group` / `show group` بيخفيهم أو يرجّعوهم كلهم مرة واحدة (زي الموديل في روبلوكس).

```
part coin "c1" at 2 1 2 value 1 group "كنوز"
part coin "c2" at 4 1 4 value 1 group "كنوز"
part box "باب" at 0 1 -10 size 4 2 0.5 color #8b5a2b

when player touches "باب" do
  hide group "كنوز"     -- الباب قفل، الكنوز اختفت
end
```

## أشكال جديدة (v15.27)

أنواع الأجزاء بقت: `box` / `ball` / `coin` / `wall` / `platform` / `tree` / `ramp` / `cylinder` / `cone` / `stairs` / `pillar` / `ring`.

```
part cone "برج" at 0 1.1 -8 size 1.6 2.2 1.6 color #e2504a
part stairs "سلم" at 0 1 -12 size 3 2 4 color #8f9bb3
part pillar "عمود" at 4 2 -8 size 1.6 4 1.6 color #cfd6e4 metal
part ring "حلقة" at -4 2 -8 size 2.4 0.8 2.4 color #f2c14e glow spin
```

`cone` و`stairs` و`pillar` بيتوقف عليهم اللاعب زي الصندوق، و`ring` بتلف مع `spin`.

## نص بيعدّ لوحده (v15.28)

`auto` مش للشرايط بس: أي نص يقدر يعرض رقم بيتحدّث لوحده.

```
gui text "عدّاد" "0" at 62 5 font 18 color #ffd166 auto score
gui text "وقت" "0" at 8 14 font 16 color #ffffff auto timer
gui text "صحتي" "0" at 8 24 font 16 color #e2504a auto health max 100
```

## نقشات جديدة (v15.29)

`pattern` بقى فيه: `stripes` / `checker` / `dots` / `bricks` / `wood` / `grass` / `tiles`، وبعدها لون النقشة لو عايز.

```
part wall "حيطة" at 0 1 -8 size 6 3 0.5 pattern bricks #cfd6e4
part platform "أرضية" at 0 0 -14 size 8 0.5 8 pattern tiles
part box "صندوق خشب" at 3 0.6 -4 size 1.4 1.4 1.4 pattern wood #8b5a2b
part platform "نجيلة" at -4 0 -6 size 5 0.3 5 pattern grass #2f7d43
```

## الشرا من الحقيبة (v15.77)

`buy "سيف" with "ذهب" 3` بيشتري بالسعر ده من الحقيبة بدل الكوينز: بيشوف معاك 3 ولا لأ، ولو معاك أقل بيقولك «محتاج 3 ذهب — معاك 2» وما بياخدش حاجة. لو كفاية بياخد الدهب ويديك الحاجة في شنطتك. والشرا العادي بالكوينز `buy "سيف" cost 10` زي ما هو.

```
when player taps "اشتري" do
  buy "سيف" with "ذهب" 3
end
```

## عدّاد المرحلة والفيد (v15.76)

`gui text "مرحلة" "1" at 60 5 font 14 color #ffd166 auto level` بيعرض «2 / 3» وبيتحدّث لوحده مع كل مرحلة. وكمان لما المرحلة بتتغيّر الشاشة بتعمل فيد أسود خفيف، عشان التغيير يبان زي مشهد جديد مش نقلة فجائية.

```
gui text "مرحلة" "1" at 60 5 font 14 color #ffd166 auto level
```

## بنر المرحلة (v15.75)

لو اللعبة فيها أكتر من مرحلة، أول ما مرحلة تبدأ بيطلع بنر كبير يقول «المرحلة 2 من 3». و`when level starts do ... end` بيشتغل مع كل مرحلة عشان تظبط الخبر أو النقاط.

```
when level starts do
  gui set "خبر" text "يلا بينا"
end
```

## المراحل (v15.74)

اللعبة بقت تقدر تبقى أكتر من مرحلة: المرحلة 1 هي الكود العادي زي ما هو، وبعدها `level 2 do ... end` و`level 3 do ... end` لكل مرحلة. جوه أي مرحلة تحط أجزاءها والأحداث بتاعتها، و`next level` بتنقلك للمرحلة اللي بعدها — والنقاط والشنطة بيفضلوا معاك، واللاعب بيرجع لنقطة البداية.

```
part box "باب1" at 0 1.5 -11 size 4 3 0.6 color #7c4a2d label "باب 1"

when player touches "باب1" do
  next level
end

level 2 do
  gui set "خبر" text "المرحلة 2"
  part box "باب2" at 0 1.5 -12 size 4 3 0.6 color #2b6cb0 label "باب 2"
  when player touches "باب2" do
    next level
  end
end
```

## حاجات بتفضل معاك (v15.73)

`carry "ذهب" 3 keep` بتحط الحاجة في الحقيبة وتخليها محفوظة على الجهاز، فأول ما يفتح اللعبة تاني بيلاقيها في الشنطة بنفس العدد. من غير `keep` الحاجة بتفضل للجولة بس. لو شالها كلها (`drop "ذهب" all`) بتروح من الحفظ كمان.

```
when player touches "كيس" do
  carry "ذهب" 3 keep
end

when start do
  if has "ذهب" 3 then
    gui set "خبر" text "معاك الدهب من المرة اللي فاتت"
  end
end
```

## الشنطة على الشاشة (v15.72)

`gui bag "شنطة" at 6 44 size 40 24` بترسم شنطة فيها كل اللي معاه وعدده، وبتتحدّث لوحدها أول ما ياخد حاجة أو يشيلها. اللمس على حاجة جوه الشنطة بيطلّع حدث لمس باسمها، فتقدر تكتب `when player taps "سيف" do use "سيف" end`.

```
gui bag "شنطة" at 6 44 size 40 24

when player taps "سيف" do
  use "سيف"
end
```

## اللوت (v15.71)

`when "وحش" dies do ... end` بيشتغل لما دم الجزء يخلص، و`when any part dies do ... end` بيشتغل لأي عدو يموت — مناسب إنك تدّي نقاط أو تحط حاجة في الحقيبة من غير ما تكرر البلوك لكل عدو. كل موتة بتطلّع حدث واحد بس.

```
part box "وحش" at 0 1.5 -9 size 2.4 2.4 2.4 color #e2504a hp 3

when "وحش" dies do
  carry "مفتاح"
end

when any part dies do
  score + 1
end
```

## استخدام حاجة على حاجة (v15.70)

`use "مفتاح" on "باب أحمر"` بتستخدم الحاجة على جزء معيّن، و`when player uses "مفتاح" on "باب أحمر" do ... end` بيشتغل للحاجة دي على الجزء ده بس — نفس الحاجة على جزء تاني بتنفّذ بلوك تاني. ولو الحاجة مش في الحقيبة بيطلع تنبيه زي الأول.

```
gui button "أحمر" "افتح الأحمر" at 7 58 size 40 9 color #b91c1c

when player taps "أحمر" do
  use "مفتاح أحمر" on "باب أحمر"
end

when player uses "مفتاح أحمر" on "باب أحمر" do
  remove "باب أحمر"
  gui set "خبر" text "الباب الأحمر اتفتح"
end
```

## استخدام الحاجات (v15.69)

`use "سيف"` بتنفّذ اللي اللعبة بتعمله بالحاجة، بس لو اللاعب شايلها فعلًا — لو مش شايلها بيطلّع له تنبيه بسيط بدل ما يفضل يدوس من غير فايدة. و`when player uses "سيف" do ... end` بيشتغل وقت الاستخدام، وتقدر تحدد المكان بـ `if near "صندوق" within 4 then`.

```
gui button "استخدم" "استخدم السيف" at 55 60 size 38 9 color #4f46e5

when player taps "استخدم" do
  use "سيف"
end

when player uses "سيف" do
  if near "صندوق" within 4 then
    remove "صندوق"
    carry "مفتاح"
  else
    gui set "خبر" text "قرّب من الصندوق الأول"
  end
end
```

## الحقيبة بالأعداد (v15.68)

الحقيبة بقت بتعدّ: `carry "ذهب" 3` بتحط 3، والشريط بيكتب «ذهب (3)». `amount "ذهب"` بترجّع العدد اللي معاه، `has "ذهب" 3` بتبقى 1 لو معاه 3 على الأقل، و`drop "ذهب" 2` بتشيل اتنين و`drop "ذهب" all` بتفضّي الرصة.

```
carry "ذهب" 3

if has "ذهب" 3 then
  drop "ذهب" all
  carry "سيف"
end

if amount "ذهب" is 2 then
  say "ناقصك واحدة"
end
```

## الحقيبة (v15.67)

`carry "سيف"` بتحط حاجة في حقيبة اللاعب، وبتظهر في شريط صغير تحت الشاشة. `has "سيف"` بتبقى 1 طول ما هي معاه (تنفع في `if`)، و`drop "سيف"` بتشيلها. `when player gets "سيف" do` بيشتغل أول ما ياخدها.

```
carry "سيف"

if has "سيف" then
  say "معاك السيف"
end

when player gets "سيف" do
  gui set "خبر" text "خدت السيف!"
end
```

## حارس بكشاف (v15.66)

`beam` على أي حارس عنده `sight` بيرسم نور على الأرض قدامه على شكل مخروط. المخروط ده هو بالظبط اللي الحارس شايفه: لو اللاعب بره المخروط مش بيشوفه حتى لو قريب، ولو دخل جواه بيشوفه على طول. النور بيلف مع الحارس، وبيكبر مع الإنذار زي نظره.

```
part box "حارس" at 0 1 -14 size 1.6 2.2 1.6 color #c0392b sight 8 beam path "0 1 -14" "0 1 -6" pace 3 label "حارس"
```

المخروط حوالي 72 درجة (36 كل ناحية)، وطوله = نظر الحارس.

## الإنذار بيصعّب المطاردة (v15.65)

مع `alarm 3`، كل خطوة في الإنذار بتخلّي كل حارس عنده `sight` أخطر: نظره بيزيد **2 متر** وسرعته بتزيد **1.5** مع كل خطوة. مفيش كود زيادة — نفس `alarm` بس.

```
alarm 3
part box "حارس" at 0 1 -12 size 1.6 2.2 1.6 color #c0392b sight 5 path "-6 1 -12" "6 1 -12" pace 4 label "حارس"

when alarm is 2 do
  gui set "نظر" text "نظر الحارس: 9 — أسرع كمان"
end
```

نظر الحارس 5 في الأول، 7 بعد أول مرة، 9 بعد تاني مرة.

## الإنذار (v15.64)

`alarm 3` في أول اللعبة بيعمل عدّاد إنذار: كل مرة حارس عنده `sight` يشوفك، الإنذار بيزيد واحد. `alarm` قيمة تقدر تقارنها في `if`، وفيه `when alarm is 2 do` و`when alarm is full do`. `gui bar ... auto alarm number` بيعرض الشريط.

```
alarm 3
gui bar "إنذار" at 8 78 size 62 4 color #e2504a auto alarm number

when "حارس" spots you do
  gui set "خبر" text "شافك! الإنذار زاد"
end

when alarm is full do
  gui set "خبر" text "الإنذار كامل — اتمسكت"
  lose
end
```

## حجر بيلهي الحارس (v15.63)

`throw "حجر" at x y z` بترمي حجر في المكان ده (لو مش كتبت `at` بيروح قدام اللاعب 8 متر). كل حارس عنده `sight` بيروح يشوف الصوت ويسيب دوره حوالي 4 ثواني، وبعدها بيرجع لطريقه أو لدوريته. الحجر بيبان في المكان وبيختفي بعد شوية. `when "حارس" hears "حجر" do` بيشتغل أول ما الحارس يسمع.

```
gui button "ارمي" "ارمي حجر" at 30 64 size 40 9

when player taps "ارمي" do
  throw "حجر" at 5 1 -8
end

when "حارس" hears "حجر" do
  gui set "خبر" text "الحارس سمع الصوت وراح يشوف"
end
```

## مكان تختبي فيه (v15.62)

`hide` على أي جزء منطقة بيخليها مخبأ: وانت جوه، الحارس اللي عنده `sight` مش بيشوفك خالص، حتى لو واقف جنبه. لو كان بيجري وراك ودخلت، بيسيبك ويرجع لطريقه. `hidden` بتبقى 1 وانت جوه و0 وانت بره، وفيه حدثين: `when player hides do` و`when player unhides do`.

```
part box "شجرة" at 3 1.5 -6 size 3 3 3 color #2f7d43 zone hide

when player hides do
  gui set "خبر" text "مختبي — الحارس مش شايفك"
end

when player unhides do
  gui set "خبر" text "طلعت من المخبأ"
end
```

## دورية بتمشي بين نقط (v15.61)

لو حطيت `path` و`pace` على جزء عنده `sight`، الجزء ده بيسيب مكانه ويلف بين النقط رايح جاي من غير ما يوقف. لو شافك بيجري وراك، ولو بعدت عنه بيرجع لأقرب نقطة في طريقه ويكمّل الدورية. `path` على جزء عادي (منصة متحركة) زي ما هو.

```
part box "دورية" at -7 1 -12 size 1.6 2.2 1.6 color #c0392b sight 6 path "-7 1 -12" "7 1 -12" pace 4 damage 14

when "دورية" spots you do
  say "الدورية شافتك!"
end
```

## الحارس اللي بيشوفك (v15.60)

`sight N` على أي جزء بيدّيه نظر لمسافة N. لو اللاعب دخل المسافة دي، الجزء بيجري وراه بسرعة `speed` بتاعته (الافتراضي 7)، ولو لمسه بياخد ضرر `damage`. لو اللاعب بعد عنه، الجزء بيرجع لمكانه الأول.

`when "اسم الجزء" spots you do ... end` بيشتغل أول ما الجزء يشوفك، مش كل ثانية.

```
part box "حارس" at -3 1 -10 size 1.4 2.2 1.4 color #c0392b sight 6 speed 5 damage 12
part box "حارس2" at 6 1 -10 size 1.4 2.2 1.4 color #c0392b sight 5

when "حارس" spots you do
  say "الحارس شافك! اجري بعيد"
end
```

## الشرا بيفضل (v15.59)

أي حاجة اللاعب بيشتريها بـ `buy` بتتحفظ على جهازه، فـ `owned "الاسم"` بيرجع 1 لما يرجع تاني. مع `save`/`saved` للكوينز، المتجر بقى كامل: كوينز بتتحفظ، وشرا بيتحفظ.

```
if owned "سرعة" then
  speed 16
end

when player taps "زر" do
  buy "سرعة" cost 3
  if owned "سرعة" then
    speed 16
  end
end
```

## الشارات (v15.58)

`badge "اسم"` بتدي اللاعب شارة مرة واحدة بس، وبتتحفظ على جهازه — لو رجع تاني مش هياخدها تاني، وبيطلع له تنبيه وقتها. `badges` قيمة بعدد الشارات اللي خدها في اللعبة دي، و`gui text ... auto badges` بيعرضها على الشاشة.

```
when player touches coin do
  score + 1
  remove touched
end

when score is 1 do
  badge "أول كوين"
end
```

## الحفظ على الجهاز (v15.57)

`save "الاسم" القيمة` بيحفظ رقم في جهاز اللاعب (زي DataStore صغير في Roblox)، و`saved "الاسم"` قيمة بترجّعه. كل لعبة ليها مساحة لوحدها، فمفتاح «فلوس» في لعبة مش هيظهر في لعبة تانية.

```
give coins saved "فلوس"

every 1 do
  save "فلوس" coins
end
```

## الكومبو (v15.56)

`combo 2.5` بتفتح عدّاد كومبو: كل ضربة على حاجة ليها صحة في أقل من 2.5 ثانية تزوّده واحد، ولو بطّلت الضرب المدة دي بيرجع صفر. `combo` قيمة عادية، فتقدر تكتب `score + combo` أو `if combo is more than 5 then`. و`gui text "كومبو" ... auto combo` بيعرضه على الشاشة.

```
combo 2.5
gui text "كومبو" "0" at 7 63 font 24 color #ffd166 auto combo

when "عدو1" dies do
  score + combo
end
```

## الانفجارات (v15.55)

`blast 5` على جزء معناها: لما الجزء يتضرب ويخلص دمه، ينفجر. الانفجار بيأذي كل جزء جواه صحة في مدى 5 متر، وبيولّع أي برميل تاني جوه المدى، ولو اللاعب قريب بيتأذى ويترمي لورا. `explode "الاسم"` بتفجّر الجزء من الكود.

```
part ball "برميل" at 0 1 -10 size 1.6 1.6 1.6 color #f2c14e glow hp 1 blast 5 damage 4

when player shoots do
  sound "hit"
end
```

## تغيير خصائص الأجزاء (v15.54)

`change "الاسم" الخاصية القيمة` بيغيّر خاصية جزء واللعبة شغالة — زي `part.Speed = 12` في Roblox. ده اللي بيخلي المراحل ممكنة: أول ما دم الزعيم ينزل، تغيّر لونه وسرعته ورميه.

الخصائص: `speed` (سرعة المشي) / `pace` (سرعة المشي على المسار) / `follow` (المسافة) / `damage` / `knock` / `dodge` / `shoot` (كل كام ثانية يرمي) / `shootspeed` / `attack` / `regen` / `armor` / `hp` / `color`.

```
part box "بوس" at 0 1.5 -18 size 2.8 2.8 2.8 color #4f46e5 glow hp 24 follow 12 shoot 4

when "بوس" hp is less than 12 do
  change "بوس" color #f2c14e
  change "بوس" speed 12
  change "بوس" shoot 2
end
```

## باب الكود (v15.53)

`when player types "1234" do ... end` بيتنفّذ لما اللاعب يكتب الكود ده في `gui input` ويأكّد، و`unlock "اسم الباب"` بيفتح باب `locked` من غير مفتاح. مناسب لأبواب الكود والألغاز.

```
gui input "كود" "اكتب الكود هنا" at 6 16 size 44 8
part wall "باب" at 0 1.5 -12 size 4 3 0.5 color #4f46e5 locked

when player types "1234" do
  unlock "باب"
end
```

## سباق اللفات (v15.52)

`lap` على أي جزء يخليه علامة لفة: كل مرة اللاعب يعدّي منها يتحسب لفة في عدّاد اسمه `لفات`، وتقدر تعرضه بـ `gui counter "لفات" "لفات" at 6 15 size 30 6 var "لفات"`. و`when player laps do ... end` بيتنفّذ كل لفة، و`laps` (أو `لفات`) بتتقرا في الشروط.

```
part ring "علامة" at 0 1 -14 size 4 4 4 color #f2c14e glow lap

when player laps do
  if لفات is more than 2 then
    win
  end
end
```

## الشراء مرة واحدة (v15.51)

`buy "اسم" cost 6` بيخصم الكوينز ويعلّم الحاجة إنها اتشرت. لو مش معاك كفاية بيقولك محتاج كام، ولو شاريها خلاص مش بيخصم تاني. و`if owned "اسم" then` بيقرا الحالة دي، فالترقية بتشتغل مرة واحدة. الشرط بقى ينفع من غير مقارنة كمان (`if owned "سرعة" then`).

```
when player taps "متجر" do
  if tapped is "سرعة 6" then
    buy "سرعة" cost 6
    if owned "سرعة" then
      set speed 13
    end
  end
end
```

## المطر والتلج (v15.50)

`weather rain` بينزّل مطر حوالين اللاعب، و`weather snow` تلج، و`weather clear` بيوقّفهم. زي `sky`، بينفع جوه أي حدث، والسحابة بتتحرك معاك فالجو بيبقى حواليك وانت ماشي.

```
when player touches "زر مطر" do
  weather rain
  gui set "جو" text "بينزّل مطر"
end

when player touches "زر وقف" do
  weather clear
end
```

## حيوان بيتبعك وبيقاتل (v15.49)

`follow N` بيخلي جزء يتبع اللاعب، و`attack N` بيخليه ينط على أقرب عدو حواليك (في حدود 8 وحدات) ويعضه N كل ثانية، وبيرجعلك لما مفيش عدو. و`when "اسمه" bites do ... end` بيتنفّذ كل عضة.

```
part box "كلب" at 2 1 -3 size 1.1 1.1 1.1 color #8b5a2b follow 3 attack 1
when "كلب" bites do
  count "عضات" + 1
end
```

## تغيير السما وانت بتلعب (v15.48)

`sky` مكانش بيشتغل غير في أول اللعبة. دلوقتي ينفع جوه أي حدث: `sky night` جوه `when player touches` بيقلب الدنيا ليل في نفس اللحظة، والشمس بتبهت مع السما الغامقة، و`sky day` بيرجّعها. مناسب لزرار ليل/نهار أو لبوس بيغيّر الجو لما صحته تنزل.

```
let night = 0

when player touches "زر" do
  if night is 0 then
    sky night
    set night = 1
  else
    sky day
    set night = 0
  end
end
```

## البوس اللي بيستدعي مساعدين (v15.47)

`summon "اسم" every N` على أي جزء ليه `hp`: كل N ثانية بينادي نسخة من الجزء اللي اسمه ده حواليه (على بعد حوالي 2.6 وحدة)، وبحد أقصى `max` نسخ حية. لو الاسم مش موجود في اللعبة، بينادي نسخة من نفسه. المساعدين بيقفوا على الأرض ومش بيستدعوا هم كمان.

```
part box "مساعد" at 20 1 20 size 1.6 2 1.6 color #f2c14e glow hp 2 max 3 opacity 0
part box "بوس" at 0 1.5 -15 size 3 3 3 color #e2504a glow hp 14 summon "مساعد" every 5
```

## علبة الرصاص (v15.46)

`ammo N` على أي جزء يخليه علبة رصاص: لما اللاعب يلمسها المخزن يتملي لحد آخره، والعلبة بتتشال. لو المخزن مليان بتفضل مكانها، ولو اللاعب معندوش سلاح بتقول «مش محتاج رصاص دلوقتي».

```
gun 1 ammo 4
part ball "رصاص" at 6 1 -6 size 1 1 1 color #f2c14e glow ammo 4
```

## موجات الأعداء (v15.45)

`waves N` على أي جزء يخليه مولد موجات: أول ما اللعبة تبدأ ينزّل أعداء (بعدد `max`) واقفين على الأرض، ولما اللاعب يخلّصهم كلهم تنزل الموجة اللي بعدها بعد ثانية ونص، ولما آخر موجة تخلص بيتنفّذ `when wave ends do ... end`. والموجة الجديدة بتنفّذ `when wave starts do ... end` (تقدر تعدّها بـ `count`). المولد نفسه مش بيتضرب بالرصاص — الأعداء بس.

```
part box "مولد" at 0 1 -15 size 1 1 1 color #4f46e5 glow nocollide waves 3 max 3 hp 2
gun 1 ammo 6

when wave starts do
  count "موجة" + 1
end
when wave ends do
  win
end
```

## العدو اللي بيتفادى (v15.44)

`dodge N` على أي جزء يخليه ينط على جنب لحد N وحدة بدل ما ياخد الضربة، وبعدها يقدر يتفادى تاني بعد 0.9 ثانية. فمش كل رصاصة هتوصل، واللاعب لازم يكمّل ضرب. و`when "اسم" dodges do ... end` بيتنفّذ كل مرة يتفادى.

```
part box "وحش" at 0 1.5 -16 size 3 3 3 color #e2504a glow hp 10 dodge 3
gun 1 ammo 6

when "وحش" dodges do
  count "تفادى" + 1
end
```

## المفتاح والباب (v15.43)

`locked` على أي جزء يخليه باب مقفول: ليه تصادم عادي، ومش بيفتح، ولما اللاعب يقرّب منه بيقول «الباب مقفول — دوّر على المفتاح». و`key "اسم الباب"` على أي جزء يخليه مفتاح: بيتشال لما اللاعب يلمسه، وبيفتح الباب اللي اسمه ده — التصادم بيتشال والباب بيخفّ وبيتزحلق لتحت زي باب بيفتح. ولما يتفتح بيتنفّذ `when "اسم الباب" unlocks do ... end`.

```
part wall "باب" at 0 1.5 -12 size 4 3 0.5 color #4f46e5 locked
part box "مفتاح" at -8 1 -4 size 0.9 0.9 0.9 color #f2c14e glow key "باب"

when "باب" unlocks do
  gui set "خبر" text "الباب اتفتح! خد الكنز"
  sound "power"
end
```

## رصاص وإعادة تعمير (v15.42)

`ammo N` بعد السلاح يدّيه مخزن: زرار «اضرب» بيعرض الرصاص الباقي، ولما يخلص بيبقى «اعمّر». دوسة واحدة على «اعمّر» بتبدأ التعمير (0.9 ثانية والزرار بيقول «...»)، وبعدها الرصاص يرجع كامل. من غير `ammo` السلاح بيفضل شغال من غير رصاص زي الأول.

```
gun 1 ammo 4
part box "وحش" at 0 1.5 -16 size 3 3 3 color #e2504a glow hp 12
```

## بوس بيشفي نفسه (v15.41)

`regen N` على أي جزء ليه `hp`: بيرجّع N صحة كل ثانية، بس مش على طول — بعد ثانيتين من آخر ضربة. يعني طول ما انت بتضرب، مفيش شفاء خالص؛ أول ما تسيبه، شريطه يبدأ يتملى. ولما يرجع كامل بيتنفّذ `when "اسم" healed do ... end` مرة واحدة.

```
part box "وحش" at 0 1.5 -16 size 3 3 3 color #2fa84f glow hp 12 regen 1.5
gui bar "البوس" at 6 19 size 88 4 color #e2504a auto "وحش"

when "وحش" healed do
  gui set "خبر" text "البوس رجع كامل — كمّل ضرب!"
  shake 1
  sound "alarm"
end
```

## السلاح بيضرب بجد (v15.40)

`gun` و`knife` بقوا شغالين فعلاً. أول ما اللاعب ياخد سلاح، زرار «اضرب» بيظهر جنب زرار النطة على الموبايل (وعلى الكمبيوتر مفتاح `F`). كل دوسة بتضرب أقرب حاجة ليها صحة قدامك، والرقم اللي بعد الكلمة هو الضرر: المسدس بيوصل من 24 وحدة، والسكينة ضررها أعلى بس لازم تبقى قريب (4 وحدات).

```
gun 1
part box "وحش" at 0 1.5 -16 size 3 3 3 color #e2504a armor 4 hp 10

when player shoots "وحش" do
  count "ضربات" + 1
end

when player shoots do
  sound "pop"
end
```

الضربة بالسلاح بقت هادية: صوت وشرارة ووميض على اللي اتضرب، من غير رسالة على الشاشة كل ضربة. ولو مفيش حاجة في المدى، مفيش حاجة بتحصل — مش بيطلع خطأ.

## درع البوس (v15.39)

`armor N` على أي جزء يدّيه درع: أول N ضربة بتكسر الدرع ومش بتنقص صحته، ولما الدرع يخلص بيتنفّذ `when "اسم" armor is broken do ... end` مرة واحدة. مناسب للبوس اللي لازم تكسر درعه الأول.

```
part box "وحش" at 0 1.5 -14 size 3 3 3 color #4f46e5 armor 5 hp 8
when "وحش" armor is broken do
  color "وحش" #e2504a
  chase "وحش" speed 3
  shake 1
end
```

## البوس بمرحلتين (v15.38)

`when "اسم البوس" hp is less than N do ... end` بيتنفّذ أول ما صحة الجزء تنزل تحت N، ومرة واحدة بس. بيه بينعمل المرحلة التانية: البوس يجري، يطلّع مساعد، والشاشة تتغيّر. وفيه كمان `hp is more than N`.

```
part box "وحش" at 0 1.5 -16 size 3 3 3 color #e2504a hp 12 shoot 2.4 damage 10
when "وحش" hp is less than 7 do
  chase "وحش" speed 3.5
  spawn "مساعد" at 6 1 -16
  shake 1
  sound "alarm"
end
```

## عدّادات المهمة (v15.37)

`count "اسم"` على أي جزء: كل ما اللاعب يلمسه (أو يقف عليه لو جزء صلب) عدّاد بالاسم ده بيزيد واحد. و`gui counter "اسم" "عنوان" var "اسم العدّاد"` بيوري القيمة على الشاشة. وفي كود: `count "اسم" + 1` أو `- 1` أو `= 0`، وبتقارن بـ `if اسم is more than 2`.

```
part coin "تفاحة" at 0 1 -6 count "apples" respawn 8
gui counter "c1" "تفاح" at 6 16 size 28 6 var "apples"
when player touches "تفاحة" do
  if apples is more than 2 then
    say "التفاح خلص!"
  end
end
```

## عدو بيقف على بعد ويرمي (v15.36)

`stopat N` على جزء بيجري ورا اللاعب (`chase`) يخليه يقف على بعد N ويضرب من بعيد بدل ما يخبط فيه. وبينفع مع `shoot` و `hp`.

```
part box "عدو" at 0 1 -12 size 1.6 2 1.6 color #e2504a hp 3 stopat 7 shoot 2 damage 10
chase "عدو" speed 4
```

## الدرع (v15.35)

`shield N` على أي جزء يدّي اللاعب درع لمدة N ثانية: مفيش ضرر يوصله، واللاعب بينوّر بنفسجي، وشريط `auto shield` بيعرض الوقت الباقي.

```
part ball "درع" at -6 1 -8 size 1.5 1.5 1.5 color #4f46e5 glow shield 8
gui bar "الدرع" at 8 78 size 62 4 color #4f46e5 auto shield
```

## اللي بيرمي نار (v15.34)

`shoot N` على أي جزء يخليه يقذف نسخة من نفسه ناحية اللاعب كل N ثانية، والقذيفة بتضرب لما تقرب منه. `shootspeed` سرعة القذيفة (الافتراضي 14).

```
part ball "قذيفة" at 0 3 -16 size 1.1 1.1 1.1 color #f2c14e glow damage 10 shoot 1.5 shootspeed 13
```

ولما جزء يخلص دمه: `when "اسم الجزء" dies do ... end`.

```
when "وحش" dies do
  win
  sound "win"
end
```

## زرار بتمسكه ومصعد (v15.33)

`hold` على زرار GUI يخليه زرار بتمسكه: بيتشغّل وهو ماسك وينطفي لما تسيبه. و`lift "اسم الزرار"` على أي جزء يخليه مصعد: بيطلع وانت ماسك الزرار، وينزل لما تسيبه، وبيمشي بيك وانت واقف عليه. `liftspeed` سرعته (الافتراضي 4)، وأقصى ارتفاع 14 وحدة فوق مكانه الأصلي.

```
gui button "زر" "امسك" at 60 62 size 34 9 color #4f46e5 hold sound "power"
part platform "مصعد" at 0 1 -6 size 5 0.6 5 color #4f46e5 lift "زر" liftspeed 5
```

وفي كود كمان: `when player holds "زر" do` و `when player releases "زر" do`.

## صوت لكل عنصر واجهة (v15.32)

أي عنصر GUI يقدر يبقى ليه `sound`: بيتشغّل أول ما تدوس عليه (زرار، صف في قايمة، أيوه/لأ في نافذة، سلايدر، صورة).

```
gui button "زر" "دوس" at 20 70 size 40 9 sound "pop"
gui dialog "تأكيد" "متأكد؟" yes "أيوه" no "لأ" sound "alarm" at 8 36 size 84 26
```

الأصوات المتاحة هي نفسها أصوات الأجزاء: coin / win / lose / jump / hit / bounce / splash / whoosh / alarm / pop / boom / power / sparkle / levelup.

## علامات الحفظ (v15.31)

`checkpoint` على أي جزء يخليه علامة حفظ: أول ما تلمسها، الموت بيرجّعك عندها، مع صوت ووميض. و`setspawn "اسم الجزء"` بتخلي نقطة الرجوع عند جزء معيّن، ولو الجزء بيتحرك (`path`) النقطة بتمشي معاه.

```
part box "علامة" at 0 1 -8 size 3 2 1 color #4f46e5 checkpoint
setspawn "علامة"
```

`setspawn` بالشكل القديم (`setspawn 0 1 0`) لسه شغال.

## منصات بتلف بين نقط (v15.30)

`path` بتخلي الجزء يمشي بين نقط بترتيبها ويرجع للأول تاني (زي Moving Platform في روبلوكس). اللاعب اللي واقف عليه بيتمشى معاه لوحده، مش محتاج يدوس حاجة. `pace` سرعة المشي (الافتراضي 4).

```
part platform "منصة" at -12 1 0 size 5 0.6 5 pattern tiles path "-12 1 0" "12 1 0" pace 5
part platform "مصعد" at 12 1 -10 size 5 0.6 5 path "12 1 -10" "12 9 -10" "12 1 -10" pace 4
```

كل نقطة 3 أرقام (س ص ع). أقل حاجة نقطتين. أول نقطة يفضل تكون نفس مكان الجزء اللي كتبته في `at`.

## لما الكود يبقى فيه غلط (v15.17)

لو فيه سطر مش مفهوم، كارت أحمر بيظهر على شاشة اللعبة نفسها: «خطأ في السطر رقم كذا» وتحته السبب بالعربي، والسطر الغلط بيتحدد في المحرر لوحده. على الكارت زرارين: «روح للسطر» يوديك للمحرر عند السطر، و«صلّحها بـ لازم AI» يفتح لازم AI والخطأ مكتوب في الطلب، فيصلّحه ويكتب لك الكود الصح وتدوس «حطّه في المحرر».

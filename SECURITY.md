# الأمان في Lazem Blox

## المشروع ده إيه

Lazem Blox موقع ستاتيك (HTML / CSS / JavaScript) بيلعب منه العيال ألعاب على المتصفح.
مفيش سيرفر بتاعنا، ومفيش تسجيل دخول، ومفيش دفع، ومفيش بيانات شخصية بنجمعها. اللعبة كلها ملفات
بتتنزّل على جهاز اللاعب من GitHub Pages أو من أي هوست ستاتيك.

الجزء الوحيد اللي بيتصل بالإنترنت من الموقع هو الأونلاين الاختياري:

- **Firebase** (Firestore أو Realtime Database) عشان غرف اللعب واللعب الجماعي والألعاب المنشورة.
  الإعدادات في `net/firebase-config.js` والقواعد في `net/firestore.rules` و`net/rtdb-rules.json`.
  لو المستخدم مش حاطط مشروع Firebase بتاعه، الأونلاين بيشتغل لوكال على نفس الجهاز بس.
- **لازم AI**: طلب واحد بيتبعت لخدمة توليد كود لما اللاعب يكتب طلبه. لو الشبكة واقفة، اللعبة
  بترجع لقوالب جاهزة ومفيش حاجة بتتقفل.

الكود اللي بيكتبه اللاعب بلغة «سَهل» مش بيتنفّذ كـ JavaScript: فيه مترجم بيفهمه ومشغّل (interpreter)
بيمشي على الشجرة بتاعته خطوة خطوة، فمفيش `eval` ولا `Function` لكود المستخدم.

## النسخ المدعومة

| النسخة | مدعومة | ملاحظات |
| --- | --- | --- |
| v1.x (النسخة الحالية) | ✅ | بنصلّح فيها أي مشكلة أمنية |
| أي بناء أقدم من v1.0 | ❌ | من غير إصلاحات — حدّث للنسخة الحالية |
| نسخ معدّلة أو منشورة على دومين تاني | ❌ | إحنا مسؤولين عن الريبو والموقع الرسمي بس |

النسخة الحالية مكتوبة في [CHANGELOG.md](CHANGELOG.md).

## إزاي تبلّغ عن ثغرة

من صفحة الريبو على GitHub: تبويب **Security** → **Report a vulnerability** (التحذير الخاص
اللي بيفتح محادثة بينك وبين المشرفين بس). الطريقة دي أفضل من أي مكان تاني، لأن البلاغ بيفضل
مخفي لحد ما نصلّحه.

لو مش قادر تستخدم النموذج ده، افتح Issue عادي في الريبو واكتب فيه إنك عايز تبلّغ عن ثغرة من غير
تفاصيل، ونبعتلك إزاي نكمّل على الخاص.

**من فضلك متكتبش تفاصيل الثغرة في Issue عام، ومتحطهاش في تعليق ولا في فيديو.**

## هتستنى إيه

- رد عليك خلال كام يوم إن البلاغ وصل وبنقراه.
- لما نصنّف البلاغ (مهم / مش مهم، وإيه اللي محتاج يتصلّح) بنبلّغك بالنتيجة.
- لما الإصلاح ينزل، بنكتب سطر في `CHANGELOG.md`. لو عايز اسمك يظهر مع الإصلاح قول لنا، ولو
  مش عايز يبقى من غير اسم — الاختيار بتاعك.

مفيش مكافآت مالية للمشروع ده، بس الشكر بيتكتب في التغييرات لو حبيت.

## إيه اللي بيعتبر ثغرة هنا

- لعبة منشورة توصل لبيانات لاعب تاني (اسمه، غرفته، أي حاجة مش المفروض تظهر).
- XSS من كود لعبة: اسم لعبة أو نص جوه اللعبة يطلع كـ HTML ويتنفّذ في متصفح حد تاني.
- أي حاجة تخلي لعبة لاعب تشتغل أو تنفّذ كود في جلسة لاعب تاني.
- قواعد Firebase تسمح لحد يعدّل أو يمسح بيانات لاعب تاني، أو يغيّر كود لعبة منشورة بعد نشرها.
- أي حاجة تسرّب مفاتيح أو إعدادات مش المفروض تكون في المتصفح.
- كسر حدود المشغّل: كود «سَهل» يوصل لـ `window` أو `document` أو الشبكة أو الملفات.

## إيه اللي مش ثغرة هنا

- أخطاء في اللعب نفسه (بوس مش بيموت، نقاط غلط، اللعبة بتقفل من غير سبب أمني) — دي بلاغ عادي في Issues.
- مشاكل الشكل على الموبايل، الخطوط، الألوان، أو العناصر اللي فوق بعض.
- طلبات خصائص جديدة أو أوامر ناقصة في اللغة.
- أي حاجة محتاجة وصول فيزيائي للجهاز، أو مشاكل في المتصفح نفسه.
- سبام أو محتوى لعبة وحش — ده بلاغ محتوى مش بلاغ أمني.

---

## English summary

Lazem Blox is a static browser game platform for kids: plain HTML/CSS/JavaScript, no server of
its own, no accounts, no payments, no personal data collected. The only network features are an
optional Firebase project (rooms, multiplayer, published games, configured in
`net/firebase-config.js` with rules in `net/firestore.rules` and `net/rtdb-rules.json`) and the
"Lazem AI" code generator, which falls back to local templates when the network is down.

Games written in the Sahl language are not executed as JavaScript: a parser builds an AST and an
interpreter walks it, so user game code never goes through `eval` or `Function`.

**Supported versions:** v1.x (current line) is supported; any build older than v1.0 and any
modified or third-party-hosted copy is not. The current version is listed in `CHANGELOG.md`.

**Reporting:** use the repository's **Security** tab → **Report a vulnerability** so the report
stays private. If you cannot use the advisory form, open an issue that says only that you have a
security report, and we will move the conversation somewhere private. Please do not post details
publicly.

**What to expect:** an acknowledgement within a few days, an update once the report is triaged,
and a line in `CHANGELOG.md` when it is fixed. Credit is given if you want it, and you can stay
anonymous. There is no bug bounty.

**In scope:** a published game exposing another player's data; XSS through a game's title or text;
anything that lets one player's game run code in another player's session; Firebase rules that let
one player change or delete another player's data or swap a published game's code; leaked secrets;
interpreter escapes that reach `window`, `document`, the network or files.

**Out of scope:** gameplay bugs, mobile layout or visual issues, missing features, anything that
needs physical device access or a browser bug, and spam or objectionable content (report those as
content issues instead).

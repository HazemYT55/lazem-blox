# تشغيل الأونلاين على مشروع Firebase بتاعك (lazem-games)

الإعدادات محطوطة بالفعل في `net/firebase-config.js`. باقي 3 خطوات منك في الكونسول
(أنا مش بعمل حاجة في مشروعك من غير موافقتك).

## 1. اختار قاعدة بيانات

**الأسهل (Firestore):**
1. افتح https://console.firebase.google.com/project/lazem-games/firestore
2. Create database → **Production mode** → اختار أقرب region (مثلاً `europe-west1` أو `me-central2`).
3. من تبويب **Rules** الصق محتوى `net/firestore.rules` واضغط Publish.

**أسرع في اللعب (Realtime Database):**
1. افتح https://console.firebase.google.com/project/lazem-games/database
2. Create Database → **Start in test mode**.
3. انسخ الـ URL اللي هيظهر (شكله `https://lazem-games-default-rtdb.firebaseio.com` أو نسخة فيها region).
4. حطه في `net/firebase-config.js` في `databaseURL`.
5. من تبويب **Rules** الصق `net/rtdb-rules.json`.

لو الاتنين متاحين، الكود بيختار: `databaseURL` موجود؟ Realtime Database. لأ؟ Firestore. مفيش حاجة؟ لوكال.

## 2. جرّب

افتح اللعبة، اضغط "غرفة"، حط اسم وكود غرفة. افتح تاب تاني بنفس الكود → لازم تشوف اللاعب التاني.
الشارة فوق بتقول: **أونلاين** (Firebase) أو **لوكال** (من غير Firebase).

## 3. عشان تبقى لينك يفتحه أي حد

طريقتين، **من غير أي تنزيل على جهازك**:

**أ) GitHub Pages (الأسهل، مفيش تنزيل خالص):**
1. نعمل ريبو جديد (مثلاً `Lazem-Blox`) ونرفع عليه ملفات اللعبة — بس بموافقتك انت.
2. Settings → Pages → Branch: main → Save.
3. اللينك هيبقى `https://hazemyt55.github.io/Lazem-Blox/`.

**ب) Firebase Hosting:** الموقع اسمه `lazem-blox`، و`firebase.json` و`.firebaserc` (على مشروع `lazem-games`) جاهزين في الفولدر.
محتاج Node.js + firebase-tools على جهازك (أول مرة بس). بعدها أمر واحد من فولدر اللعبة:

```
firebase deploy --only hosting:lazem-blox
```

هيديك `https://lazem-blox.web.app`. لو مش عايز تنزّل firebase-tools، خلينا على GitHub Pages —
مش محتاج أي تنزيل على الجهاز.

> ملاحظة: اللعبة ملفات ثابتة (HTML/JS). Firebase مش محتاج أي حاجة غير الـ Hosting للواجهة،
> وقاعدة البيانات (Firestore أو Realtime DB) للعب الجماعي.

## اللي محتاجينه منك (باختصار)

- [ ] Firestore متفعّل **أو** Realtime Database متفعّل + الـ URL بتاعه.
- [ ] القواعد ملصوقة (الملفين موجودين في `net/`).
- [ ] قرار: ننشر على Firebase Hosting؟
- [ ] (للمرحلة 2) Authentication → Anonymous مفعّل.

## تنبيه أمني بصراحة

القواعد المرفقة **مفتوحة** (أي حد يكتب) عشان تجرب بسرعة من غير تسجيل دخول.
ده مقبول للتجربة بينك وبين أصحابك. قبل ما تنشرها للناس لازم:
تسجيل دخول (Anonymous Auth) + قواعد تمنع الكتابة من غير مستخدم + فلتر شات على السيرفر.

## 4. النشر واللعب من اللاعبين (مجموعة `published`)

زر **نشر** في المحرر بيكتب مستند واحد في `published/{id}`:

```
title, author, tag, thumb, pack (الكود مشفّر), len, plays, ts
```

- اللاعبين بيقروا المستند ويشغّلوا `pack` بعد فك التشفير في المتصفح.
- القواعد بتسمح بتغيير `plays` بس (+1)، ومفيش delete — يعني محدش يقدر يبدّل كود لعبة
  منشورة ولا يمسحها.
- لو ظهرلك "مش قادر أجيب الألعاب"، معناها إن `net/firestore.rules` لسه ما اتلصقتش.

> الكود مشفّر ومش ظاهر على الشاشة، لكن اللعبة بتتنفذ في المتصفح فالمتصفح لازم يستلمها.
> الإخفاء الحقيقي 100% محتاج تشغيل اللعبة على سيرفر (Cloud Functions) — `docs/ROADMAP.md`.

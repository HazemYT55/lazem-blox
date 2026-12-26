<p align="center"><img src="assets/logo-512.png" width="120" alt="Lazem Blox"></p>

# Lazem Blox — بلوكس بالعربي

**اعمل لعبتك بنفسك، من الموبايل، بالعربي.**

Lazem Blox موقع بيعمل ألعاب ثلاثية الأبعاد زي روبلوكس، بس بالعربي وبكلمات بسيطة. بتكتب كام سطر بلغة اسمها **سَهل**، واللعبة بتشتغل على طول على الموبايل والكمبيوتر. فيه كمان **لازم AI** جواه: تكتبله بالعربي عايز لعبة إيه، وهو يكتبلك الكود، وانت بس تدوس «حطّه في المحرر».

## افتحه

- النسخة اللي على النت: **https://lazem-blox.surge.sh**
- نسخة جيت هاب: **https://hazemyt55.github.io/lazem-blox/**
- بيشتغل على الموبايل والتابلت والكمبيوتر، ومش محتاج حساب ولا تسجيل.

## أول لعبة في 10 سطور

افتح الموقع، دوس **＋ أنشئ**، وامسح اللي في المحرر واكتب ده:

```
world "لعبتي الأولى"
sky day
ground 40 #2f7f4f
speed 9
jump 12
goal 3
part coin "c1" at 0 1 -4 value 1
part coin "c2" at 3 1 -8 value 1
part coin "c3" at -3 1 -8 value 1
when player touches coin do
  sound "coin"
end
```

دوس **▶ تشغيل**. هتلاقي نفسك واقف في أرضية خضرا، قدامك 3 كوينز بتلف، وانت بتمشي بالعصاية اللي تحت شمال وبتنط بالزرار اللي تحت يمين. لما تلمس الكوينز، النقاط بتزيد والصوت بيتشغّل، ولما توصل 3/3 بتكسب.

**إيه اللي حصل في كل سطر؟**

| السطر | معناه |
| --- | --- |
| `world "لعبتي الأولى"` | اسم اللعبة |
| `sky day` | السما نهار (`night` ليل، `sunset` غروب) |
| `ground 40 #2f7f4f` | أرضية عرضها 40 ولونها أخضر |
| `speed 9` / `jump 12` | سرعة المشي وقوة النطة |
| `goal 3` | تكسب لما تجمع 3 |
| `part coin "c1" at 0 1 -4 value 1` | كوين في المكان ده، قيمته 1 |
| `when player touches coin do ... end` | لما تلمس أي كوين، شغّل صوت العملة |

## دليل المشاهد (My-Dev)

كل خطوة في الموقع مصوّرة، بالترتيب. الشرح الكامل في [كيف تصنع لعبة](docs/كيف-تصنع-لعبة.md).

| # | الخطوة | الصورة |
| --- | --- | --- |
| 1 | افتح الموقع | <img src="My-Dev/01-open-site.png" width="150"> |
| 2 | قايمة الألعاب في الرئيسية | <img src="My-Dev/02-home-list.png" width="150"> |
| 3 | ابدأ لعبة جديدة | <img src="My-Dev/03-new-game.png" width="150"> |
| 4 | زوّد جزء (صندوق) من لوحة الباني | <img src="My-Dev/04-add-part.png" width="150"> |
| 5 | غيّر لونه وحجمه | <img src="My-Dev/05-change-color-size.png" width="150"> |
| 6 | شغّل اللعبة | <img src="My-Dev/06-run-it.png" width="150"> |
| 7 | استخدم الأجزاء الجاهزة | <img src="My-Dev/07-ready-parts.png" width="150"> |
| 8 | صفحة اللغة (كل الأوامر) | <img src="My-Dev/08-language-page.png" width="150"> |
| 9 | لازم AI: اكتب طلبك | <img src="My-Dev/09-ai-panel.png" width="150"> |
| 10 | لازم AI: كود اللعبة جاهز | <img src="My-Dev/10-ai-generated.png" width="150"> |
| 11 | احفظ اللعبة | <img src="My-Dev/11-save.png" width="150"> |
| 12 | شاركها أو انشرها | <img src="My-Dev/12-share.png" width="150"> |

## الألعاب الجاهزة (44 لعبة)

كلها موجودة في الموقع تحت «أمثلة»، وتقدر تفتح أي واحدة وتعدّل فيها.

| صورة | اللعبة | بتعلّمك إيه |
| --- | --- | --- |
| <img src="My-Dev/games/01-coins.png" width="150"> | **اجمع العملات** | اجمع الكوينز واهرب من الحاجات اللي بتضرب |
| <img src="My-Dev/games/02-parkour.png" width="150"> | **باركور المنصات** | نط بين المنصات واوصل لآخر الطريق |
| <img src="My-Dev/games/03-clicker.png" width="150"> | **دوس على الكورة** | دوس على الزرار والنقاط تزيد |
| <img src="My-Dev/games/04-maze.png" width="150"> | **المتاهة** | اتحرك في متاهة لحد ما توصل |
| <img src="My-Dev/games/05-course.png" width="150"> | **كورس المنصات** | كورس فيه حواجز ومنحدرات |
| <img src="My-Dev/games/06-guard.png" width="150"> | **اهرب من الحارس** | حارس بيلف وبيحرس المكان |
| <img src="My-Dev/games/07-door.png" width="150"> | **افتح الباب** | باب بيفتح لما تقرب منه |
| <img src="My-Dev/games/08-gui.png" width="150"> | **لعبة بواجهة كاملة** | كل عناصر الواجهة في لعبة واحدة |
| <img src="My-Dev/games/09-quiz.png" width="150"> | **لعبة أسئلة بالواجهة** | أسئلة وإجابات بنقاط |
| <img src="My-Dev/games/10-showcase.png" width="150"> | **مغامرة كاملة (كل حاجة)** | معرض لكل الأشكال والنقشات |
| <img src="My-Dev/games/11-shop.png" width="150"> | **متجر الحظ** | اشتري حاجات من القايمة بالنقاط |
| <img src="My-Dev/games/12-guide.png" width="150"> | **مرشد ونقاط حفظ** | شرح على الشاشة خطوة بخطوة |
| <img src="My-Dev/games/13-meteor.png" width="150"> | **مطر النيازك** | نيازك بتنزل من السما وانت بتجمع |
| <img src="My-Dev/games/14-island.png" width="150"> | **جزيرة الكنز** | جزيرة فيها كنز وشرح يفتح ويقفل |
| <img src="My-Dev/games/15-boss.png" width="150"> | **معركة البوس** | بوس كبير ليه شريط صحة وبتضربه |
| <img src="My-Dev/games/16-teams.png" width="150"> | **مباراة فريقين** | مباراة فريقين بالنقاط |
| <img src="My-Dev/games/17-invaders.png" width="150"> | **غزاة** | تلات أعداء بيجروا ويرموا عليك |
| <img src="My-Dev/games/18-shield.png" width="150"> | **الدرع** | خد الدرع قبل ما الضربة توصلك |
| <img src="My-Dev/games/19-shooter.png" width="150"> | **بوس بيرمي نار** | بوس بيرمي قذائف وانت بتتخبى |
| <img src="My-Dev/games/20-lift.png" width="150"> | **المصعد** | امسك الزرار يطلع بيك المصعد |
| <img src="My-Dev/games/21-sounds.png" width="150"> | **لوحة الأصوات** | كل زرار بصوته |
| <img src="My-Dev/games/22-checkpoints.png" width="150"> | **سباق الحواجز** | علامات حفظ بترجعك لو وقعت |
| <img src="My-Dev/games/23-platform.png" width="150"> | **سباق المنصات** | منصات متحركة بين نقط |
| <img src="My-Dev/games/24-upgrade.png" width="150"> | **ورشة الترقيات** | اجمع كوينز واشتري ترقيات |
| <img src="My-Dev/games/25-quest.png" width="150"> | **مهمة الفواكه** | اجمع التفاح وعدّ اللي جمعته |
| <img src="My-Dev/games/26-armor.png" width="150"> | **بوس بدرع** | اكسر درع البوس الأول وبعدها اضربه |
| <img src="My-Dev/games/27-phases.png" width="150"> | **بوس بمرحلتين** | البوس بيتغيّر لما صحته تنزل |
| <img src="My-Dev/games/28-duel.png" width="150"> | **مبارزة المسدس** | بقى معاك مسدس: دوس «اضرب» وانت بعيد |
| <img src="My-Dev/games/29-regen.png" width="150"> | **بوس بيشفي نفسه** | كمّل ضرب من غير ما تسيبه، وإلا صحته ترجع |
| <img src="My-Dev/games/30-ammo.png" width="150"> | **رصاص محدود** | مسدس بـ 4 رصاصات: اعمّر لما تخلص |
| <img src="My-Dev/games/31-key.png" width="150"> | **المفتاح والباب** | الباب مقفول لحد ما تلاقي المفتاح |
| <img src="My-Dev/games/32-dodge.png" width="150"> | **بوس بيتفادى** | البوس بينط على جنب — كمّل ضرب |
| <img src="My-Dev/games/33-waves.png" width="150"> | **موجات الأعداء** | خلّص الموجة كلها عشان اللي بعدها تنزل |
| <img src="My-Dev/games/34-two-keys.png" width="150"> | **مغامرة المفتاحين** | مفتاحين وبابين وعلبة رصاص في الطريق |
| <img src="My-Dev/games/35-summon.png" width="150"> | **بوس بيستدعي مساعدين** | البوس بيطلّع مساعدين حواليه — خلّصهم الأول |
| <img src="My-Dev/games/36-sky.png" width="150"> | **ليل ونهار** | زرار بيقلب السما ليل ونهار |
| <img src="My-Dev/games/37-pet.png" width="150"> | **كلب بيساعدك** | كلب بيتبعك وبيعض الأعداء |
| <img src="My-Dev/games/38-weather.png" width="150"> | **مطر وتلج** | زرارين بيغيّروا الجو |
| <img src="My-Dev/games/39-shop2.png" width="150"> | **متجر الأسلحة** | اشتري سرعة ونطة ودرع — كل حاجة مرة واحدة |
| <img src="My-Dev/games/40-lap.png" width="150"> | **سباق اللفات** | عدّي من العلامة 3 مرات قبل ما الوقت يخلص |
| <img src="My-Dev/games/41-code.png" width="150"> | **باب الكود** | اكتب الكود في الخانة والباب يفتح |
| <img src="My-Dev/games/42-bossphase.png" width="150"> | **الزعيم المتحول** | زعيم بيتحول: يسرع ويرمي أكتر كل ما دمه ينزل |
| <img src="My-Dev/games/43-blast.png" width="150"> | **براميل متفجرة** | اضرب البرميل اللي جنب الأعداء: الانفجار بياخد اللي حواليه |
| <img src="My-Dev/games/44-combo.png" width="150"> | **كومبو** | اضرب بسرعة: الكومبو بيزيد والنقاط بتتضاعف |

## الدليل الكامل

| الدليل | فيه إيه |
| --- | --- |
| [كيف تصنع لعبة](docs/كيف-تصنع-لعبة.md) | من الصفر خطوة بخطوة بالصور |
| [دليل اللغة](docs/دليل-اللغة.md) | كل أوامر سَهل، كل أمر بمثال |
| [الذكاء الاصطناعي](docs/الذكاء-الاصطناعي.md) | إزاي تستخدم لازم AI وتكتب طلب حلو |
| [أسئلة شائعة](docs/أسئلة-شائعة.md) | مجاني؟ محتاج حساب؟ بيشتغل على الموبايل؟ |
| [آخر التحديثات](CHANGELOG.md) | إيه اللي اتزوّد في كل نسخة |

## الأصول (لوحات وشعارات)

كل الشعارات في فولدر [`assets/`](assets/):

- `logo.svg` — الشعار الأصلي (فيكتور، تقدر تلوّنه وتكبّره زي ما تحب)
- `logo-512.png` / `logo-192.png` — نسخ جاهزة للموقع والجيت هاب
- `favicon.png` / `favicon.ico` / `apple-touch-icon.png` — أيقونة التاب والموبايل

## تشغيله على جهازك

الموقع ملفات ثابتة (HTML + JS) ومش محتاج سيرفر خاص:

```
git clone https://github.com/HazemYT55/lazem-blox.git
cd lazem-blox
python3 -m http.server 8080
```

وبعدها افتح `http://localhost:8080`.

## فيديوهات (بدون صوت، بالعربي على الشاشة)

| الفيديو | مدته | فيه إيه |
| --- | --- | --- |
| [أول لعبة في دقيقة](My-Dev/videos/01-first-game.mp4) | 20 ثانية | من «أنشئ» لحد اللعبة وهي شغالة |
| [لازم AI بيكتب لعبة](My-Dev/videos/02-lazem-ai.mp4) | 30 ثانية | طلب بالعربي، كود جاهز، وبعدين تشغيل |
| [لفة على الألعاب](My-Dev/videos/03-games-tour.mp4) | 21 ثانية | 8 ألعاب جاهزة ورا بعض |

<p><img src="My-Dev/gifs/games-tour.gif" width="220" alt="لفة على الألعاب"> <img src="My-Dev/gifs/lazem-ai.gif" width="220" alt="لازم AI"></p>

## الرخصة

المشروع مفتوح تحت رخصة MIT — شوف ملف [LICENSE](LICENSE). والعابك اللي بتعملها بتبقى بتاعتك انت.

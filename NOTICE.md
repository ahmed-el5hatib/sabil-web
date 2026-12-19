# NOTICE

الملف ده **بيتولّد آلياً** من `docs/third-party-sources.json` بالأمر
`node scripts/generate-notice.mjs` — متعدّلوش بإيد. القائمة دي هي المرجع الواحد
لكل حاجة من طرف تالت بتتشحن في سبيل، وكل ترخيص فيها اتقري من مصدره بتاريخ
2026-12-19. اللي مش متحقّق مكتوب إنه مش متحقّق، وما بنكتبش ترخيص من عندنا.

## كود التطبيق
MIT — حقوق Ahmed Elkhatib. All three repos carry an MIT LICENSE file. Any NOTICE text saying the code is private or the repo is not public is wrong and must be removed.

رخصة MIT بتغطي كود التطبيق بس. الأصول اللي تحت (الخطوط، النص القرآني، نصوص
المكتبة، الصوت) لكل واحدة ترخيصها المكتوب في قسمها، ورخصة MIT مش بتغطيها.

## المكوّنات اللي بتتشحن في نسخة الويب
### نص القرآن العثماني — Tanzil Uthmani text v1.1 (Feb 2021)

- الاستخدام: نص البحث وعرض الآية آية ومطابقة التفسير؛ في الديسكتوب كمان data/quran/tanzil-uthmani.txt
- الترخيص: CC BY 3.0
- نص الترخيص: https://tanzil.net/docs/text_license
- المصدر: https://tanzil.net/download/
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: نص القرآن: مشروع تنزيل (Tanzil Project) — https://tanzil.net — النسخة 1.1 (فبراير 2021)، رخصة CC BY 3.0، من غير أي تعديل.
- التغييرات: NOT ALLOWED — the licence permits verbatim copies only; changing the text is not allowed. State 'من غير أي تعديل'.
- **الحالة: verified.**

### بيانات الصفحات والأجزاء والأحزاب — Tanzil quran-data.xml

- الاستخدام: حدود الصفحات والأجزاء وأسماء السور وقت البناء (scripts/build-quran.mjs)
- الترخيص: CC BY (كما هو مكتوب في رأس الملف نفسه)
- نص الترخيص: https://tanzil.net/res/text/metadata/quran-data.xml
- المصدر: https://tanzil.net/res/text/metadata/quran-data.xml
- طريقة الوصول في نسخة الويب: build-time
- الإسناد المطلوب: بيانات الصفحات والأجزاء والأحزاب: quran-data.xml من مشروع تنزيل — https://tanzil.net — حقوق (C) 2008-2009 Tanzil.info، رخصة CC BY.
- التغييرات: لا حاجة — البيانات بتتقرا زي ما هي.
- **الحالة: verified.**

### بيانات صفحات مصحف المدينة QCF4 — pages/, index.json, verses.json, font-map.json, qbsml.json

- الاستخدام: رسم الـ604 صفحة، خريطة الخطوط، فهرس السور/الأجزاء، وربط كل كلمة بآيتها
- الترخيص: MIT
- نص الترخيص: https://github.com/MohamadHajjRabee/quran-qcf4/blob/main/LICENSE.md
- المصدر: https://github.com/MohamadHajjRabee/quran-qcf4
- طريقة الوصول في نسخة الويب: bundled (chunk per page)
- الإسناد المطلوب: بيانات صفحات المصحف QCF4 (مصحف المدينة، طبعة ١٤٤١هـ): مستودع quran-qcf4 — https://github.com/MohamadHajjRabee/quran-qcf4 — رخصة MIT، حقوق (c) 2026 Mohamad Hajj Rabee.
- التغييرات: مش مطلوب. لو حصل أي تحويل للبيانات (مثلاً دمج أو إعادة تنسيق) يُذكر في سطر «اللي اتغيّر».
- **الحالة: verified.** ناقص: البيانات نفسها بتوصف تخطيط طبعة المجمع، لكن الترخيص المذكور بيغطي ملفات JSON زي ما جهّزها صاحب المستودع، مش حقوق الطبعة نفسها.

### خطوط QCF4 — ٤٧ خط حفص + QCF4_QBSML

- الاستخدام: رسم صفحة المصحف وأشرطة السور
- الترخيص: غير مفتوحة — «للرسم القرآني فقط»، وإعادة التوزيع أو التعديل أو الاستخدام التجاري بدون إذن صريح من أصحاب الحقوق ممنوعة
- نص الترخيص: https://github.com/MohamadHajjRabee/quran-qcf4/blob/main/LICENSE.md
- المصدر: https://cdn.jsdelivr.net/gh/MohamadHajjRabee/quran-qcf4@5130511027e769f0a8f4eeb7f00f46bde3788d60/fonts-woff2 (desktop + android, pinned); web fetches @main with a raw.githubusercontent mirror
- طريقة الوصول في نسخة الويب: fetched at runtime from jsDelivr @main, cached by the service worker
- الإسناد المطلوب: خطوط QCF4: الخط بخطاطة عثمان طه، إنتاج مجمع الملك فهد لطباعة المصحف الشريف بالمدينة المنورة، ونسخة WOFF2 من إعداد أحمد الغريب. الخطوط مش مفتوحة المصدر ومش مشمولة برخصة MIT، وبتتحمّل من مصدر الموزّع وقت التشغيل. مفيش عندنا إذن مكتوب من المجمع.
- التغييرات: الخطوط ما بتتغيّرش وما بتتعدّلش (ولا تجزئة).
- **الحالة: terms verified, permission NOT held.** ناقص: إذن مكتوب من مجمع الملك فهد. الترخيص وصف للغرض المسموح، مش منح. أي بيع أو اشتراك أو حزمة فيها الخطوط = استخدام تجاري بدون إذن. الـweb بياخد @main مش نسخة مثبّتة، فالملفات ممكن تتغيّر تحت المستخدم.

### قصص الأنبياء لابن كثير

- الاستخدام: كتاب نصّي كامل داخل المكتبة، بفصول وأرقام وبحث
- الترخيص: CC BY-SA 4.0
- نص الترخيص: https://creativecommons.org/licenses/by-sa/4.0/
- المصدر: https://ar.wikisource.org/wiki/قصص_الأنبياء_لابن_كثير/الجزء_الأول
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: قصص الأنبياء لابن كثير (ت 774هـ): النص من ويكي مصدر العربي — https://ar.wikisource.org — رخصة CC BY-SA 4.0. اللي اتغيّر: إعادة تنسيق الفقرات، وفصول بمفاتيح أرقام لأن العناوين مكررة. النص غير مشكول ومنقول كما هو.
- التغييرات: مطلوب: إعادة تنسيق الفقرات + مفاتيح الفصول الرقمية (موجود في النص الحالي).
- ملاحظة: المادة دي عليها شرط مشاركة بالمثل (ShareAlike).
- **الحالة: verified.**

### صحيح البخاري وصحيح مسلم

- الاستخدام: كتب الحديث الكاملة داخل المكتبة
- الترخيص: Unlicense (ملك عام)
- نص الترخيص: https://unlicense.org
- المصدر: https://github.com/fawazahmed0/hadith-api (editions/ara-bukhari.min.json, editions/ara-muslim.min.json)
- طريقة الوصول في نسخة الويب: built in CI, served from /library
- الإسناد المطلوب: صحيح البخاري وصحيح مسلم: نصوص من fawazahmed0/hadith-api — https://github.com/fawazahmed0/hadith-api — رخصة Unlicense (ملك عام). المتن ورقم الحديث ورقم الكتاب زي ما هم. أسماء الكتب والأبواب غير موجودة في المصدر، فبتظهر بأرقامها.
- التغييرات: لا تغيير على النص. اللي مش في المصدر (أسماء الأبواب العربية) مش مكتوب عندنا.
- **الحالة: verified.**

### رياض الصالحين، بلوغ المرام، الأدب المفرد، الأربعون النووية

- الاستخدام: كتب الحديث الأربعة الباقية في المكتبة
- الترخيص: UNVERIFIED — مفيش ملف ترخيص في المستودع
- المصدر: https://github.com/AhmedBaset/hadith-json
- طريقة الوصول في نسخة الويب: built in CI, served from /library
- الإسناد المطلوب: رياض الصالحين وبلوغ المرام والأدب المفرد والأربعون النووية: نصوص من AhmedBaset/hadith-json — https://github.com/AhmedBaset/hadith-json — المصدر مش بينص على ترخيص.
- التغييرات: غير معروف.
- **الحالة: غير متحقّق.** ترخيص من صاحب المستودع، أو استبدال المصدر بمصدر موثّق، أو إخراج الأربعة كتب من الحزمة.

### التفسير الميسّر، تفسير السعدي، تفسير ابن كثير

- الاستخدام: تفسير الآية داخل المصحف وصفحة المكتبة
- الترخيص: المستودع MIT؛ نصوص التفاسير نفسها UNVERIFIED
- نص الترخيص: https://github.com/spa5k/tafsir_api/blob/main/LICENSE
- المصدر: https://github.com/spa5k/tafsir_api/tree/main/tafsir/ar-tafsir-muyassar | .../ar-tafseer-al-saddi | .../ar-tafsir-ibn-kathir
- طريقة الوصول في نسخة الويب: built in CI, served from /library
- الإسناد المطلوب: التفاسير الثلاثة: التجميع من spa5k/tafsir_api — https://github.com/spa5k/tafsir_api — رخصة المستودع MIT. النصوص نفسها مصدرها Quranic Universal Library وquran.com حسب جدول الطبعات في المستودع، ولكل نص شروطه اللي لسه مش متحققة.
- التغييرات: لا تغيير على النصوص.
- **الحالة: غير متحقّق.** شروط كل نص على حدة من QUL، وإذن/توثيق للنص الميسّر (إصدار مجمع الملك فهد).

### أصوات الأذان — بصراوي، خوج، رائس، زبيدي

- الاستخدام: أصوات الأذان في صلاتي وفي المنبّه
- الترخيص: UNVERIFIED — صفحة شروط IslamHouse مش موجودة
- المصدر: https://islamhouse.com/ar/audios/808260/ (الأذان بأصوات متعددة، ٤١ مقطع، ٢٠١٥)
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: أصوات الأذان: مجموعة «الأذان بأصوات متعددة» من IslamHouse — https://islamhouse.com/ar/audios/808260/ — بأسماء المؤذنين كما نشرها الموقع.
- التغييرات: لا تغيير على الملفات.
- **الحالة: غير متحقّق.** إذن إعادة توزيع مكتوب من IslamHouse، أو استبدال الأصوات بأصوات موثّقة الرخصة.

### تكبيرة قصيرة — takbir.mp3

- الاستخدام: نغمة/تكبير داخل الأذان
- الترخيص: UNVERIFIED — مفيش مصدر ولا صاحب معروف
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: تكبيرة قصيرة: ملف محلي قديم، مش منسوب لصاحبه.
- **الحالة: غير متحقّق.** التوصية: يتشال من الحزمة، أو يتوثّق مصدره.

### Amiri Quran

- الاستخدام: الخط البديل لصفحة المصحف وعرض الآيات لما صفحة QCF مش متاحة
- الترخيص: SIL Open Font License 1.1
- نص الترخيص: https://openfontlicense.org
- المصدر: https://github.com/aliftype/amiri
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: Amiri Quran — Copyright 2010-2022 The Amiri Quran Project Authors (https://github.com/aliftype/amiri) — SIL Open Font License 1.1، نص الرخصة كامل في assets/fonts/AmiriQuran-OFL.txt.
- نص الرخصة مرفق في الموقع: `web/public/licenses/AmiriQuran-OFL.txt`
- التغييرات: الخط مشحون زي ما هو، من غير تعديل ولا تجزئة.
- **الحالة: verified.**

### Cairo

- الاستخدام: خط الواجهة الأساسي
- الترخيص: SIL Open Font License 1.1
- نص الترخيص: https://openfontlicense.org
- المصدر: https://github.com/Gue3bara/Cairo (Google Fonts: https://github.com/google/fonts/tree/main/ofl/cairo)
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: Cairo — Copyright 2009 The Cairo Project Authors (https://github.com/Gue3bara/Cairo) — SIL Open Font License 1.1.
- نص الرخصة مرفق في الموقع: `web/public/licenses/Cairo-OFL.txt`
- التغييرات: مشحون زي ما هو.
- **الحالة: verified; licence text now bundled.**

### Aref Ruqaa

- الاستخدام: خط العناوين
- الترخيص: SIL Open Font License 1.1
- نص الترخيص: https://openfontlicense.org
- المصدر: https://github.com/aliftype/aref-ruqaa
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: Aref Ruqaa — Copyright 2015-2022 The Aref Ruqaa Project Authors (https://github.com/aliftype/aref-ruqaa)، مع Reserved Font Name EURM10 — SIL Open Font License 1.1.
- نص الرخصة مرفق في الموقع: `web/public/licenses/ArefRuqaa-OFL.txt`
- التغييرات: مشحون زي ما هو، والاسم المحجوز مش مستخدم في خط مشتق.
- **الحالة: verified; licence text now bundled.**

### أيقونات التطبيق وإطار شريط السورة

- الاستخدام: أيقونة التطبيق في التلات نسخ، وإطار شريط اسم السورة في صفحة QCF
- الترخيص: عمل أصلي للمشروع (MIT مع كود التطبيق)
- نص الترخيص: https://github.com/ahmed-el5hatib/sabil-app/blob/main/LICENSE
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: أيقونات التطبيق وإطار شريط السورة: عمل أصلي للمشروع، مرسوم بالسفج مش مقصوص من صورة المرجع.
- **الحالة: verified.**

### تلاوات mp3quran.net (٣٠٠+ قارئ)

- الاستخدام: بث وتنزيل التلاوات وقت التشغيل
- الترخيص: بيان سماح على الموقع، مش رخصة
- نص الترخيص: https://www.mp3quran.net/eng/contact-us
- المصدر: https://mp3quran.net/api (API v4) / https://cdn.mp3quran.net
- طريقة الوصول في نسخة الويب: runtime stream
- الإسناد المطلوب: التلاوات: mp3quran.net — https://mp3quran.net — بتتبث وتتنزّل من عندهم وقت التشغيل، مفيش صوت مشحون مع التطبيق. الموقع بيقول إنه بيسمح باستخدام أي رابط من موقعه.
- **الحالة: statement verified; not a licence.** ناقص: مفيش رخصة مكتوبة. البيان كفاية للاستخدام الشخصي؛ لأي استخدام تجاري يُفضل تأكيد مكتوب.

### إذاعات القرآن (radiojar / qurango)

- الاستخدام: بث مباشر داخل شاشة الإذاعات
- الترخيص: UNVERIFIED لكل بث
- المصدر: https://stream.radiojar.com … / https://backup.qurango.net …
- طريقة الوصول في نسخة الويب: runtime stream
- الإسناد المطلوب: الإذاعات: بث من جهات خارجية وقت التشغيل، مش متضمّن في التطبيق.
- **الحالة: غير متحقّق.** حق إعادة البث أو توثيق مصدر كل بث.

### الابتهالات — ٦٦ تسجيل من archive.org وتسجيلات يوتيوب

- الاستخدام: شاشة الابتهالات
- الترخيص: UNVERIFIED لكل تسجيل
- المصدر: https://archive.org (per item)
- طريقة الوصول في نسخة الويب: runtime stream
- الإسناد المطلوب: الابتهالات: تسجيلات من archive.org وقنوات يوتيوب، بتتقرا وقت التشغيل.
- **الحالة: غير متحقّق.** ترخيص لكل تسجيل، أو الاكتفاء بالمصادر الموثّقة.

### الأذكار والأدعية — حصن المسلم

- الاستخدام: شاشة الأذكار والسبحة والأدعية
- الترخيص: UNVERIFIED — حقوق التجميع مش موثّقة
- المصدر: https://www.hisnmuslim.com
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: الأذكار والأدعية: من «حصن المسلم» للإمام سعيد بن علي بن وهف القحطاني، وكل نص معاه مرجعه.
- التغييرات: الاختيار والترتيب من الكتاب ومنسوب له.
- **الحالة: غير متحقّق.** توثيق وضع حقوق التجميع، أو الاعتماد على النص المأثور بمرجعه فقط.

### تقويم أم القرى — بيانات مستمدة من hijridate

- الاستخدام: التاريخ الهجري في الواجهة والورد
- الترخيص: MIT
- نص الترخيص: https://github.com/dralshehri/hijridate/blob/main/LICENSE
- المصدر: https://github.com/dralshehri/hijridate
- طريقة الوصول في نسخة الويب: bundled
- الإسناد المطلوب: التاريخ الهجري: تقويم أم القرى (KACST) — البيانات مستمدة من مكتبة hijridate برخصة MIT — https://github.com/dralshehri/hijridate.
- التغييرات: البيانات اتحوّلت لجدول ثابت داخل الكود.
- **الحالة: غير متحقّق.** مش واضح هل الجدول المشحون مأخوذ حرفيًا من hijridate ولا مكتوب لوحده؛ لو مأخوذ، سطر الإسناد كفاية.

### دروس المشايخ وقنواتهم (يوتيوب)

- الاستخدام: كتالوج الدروس والتشغيل والتنزيل الشخصي
- الترخيص: محتوى أصحابه — بيتعرض من عندهم، مش بيتنشر
- نص الترخيص: https://www.youtube.com/t/terms
- المصدر: https://www.youtube.com (channels, playlists, RSS feeds)
- طريقة الوصول في نسخة الويب: runtime (embedded player); thumbnails from i.ytimg.com
- الإسناد المطلوب: الدروس والبودكاستات: المحتوى ملك أصحابه وبيتعرض من قنواتهم الرسمية. التطبيق مش بيستضيف ولا بيعيد نشر أي مادة، والتنزيل للاستخدام الشخصي. الصور المصغّرة مش موجودة في المستودع.
- **الحالة: verified as a description, not a licence.**

### حزم التطوير — Electron، React، Vite، electron-updater وغيرها

- الاستخدام: بناء التطبيقات التلاتة
- الترخيص: MIT / Apache-2.0 / BSD حسب الحزمة
- نص الترخيص: per package
- المصدر: package.json in each repo
- طريقة الوصول في نسخة الويب: bundled into the site
- الإسناد المطلوب: مكتبات البناء والتشغيل: Electron وReact وVite وغيرها برخص MIT/Apache-2.0/BSD، ونصوص تراخيص Chromium بتيجي جوّه مثبّت الديسكتوب في LICENSES.chromium.html.
- **الحالة: verified by package metadata.**

## مخاطر مفتوحة
- QCF4 fonts: no permission from the King Fahd Complex. Blocks any paid or commercial release, and blocks bundling the fonts.
- AhmedBaset/hadith-json: four books with no licence at all. Either get one, replace the source, or drop the books.
- Tafsir texts: the aggregator is MIT but the texts come from QUL/quran.com with per-resource terms that are not verified, and the build stamps them with an invented label 'Public / Educational' that is not a licence.
- IslamHouse adhan voices: no terms page reachable, so no redistribution permission is documented.
- takbir.mp3: no owner, no source. Remove it.
- Web build fetches QCF fonts from @main while desktop and Android pin a commit: the same page can render from different font bytes on different builds, and the source can change under the user.
- Cairo and Aref Ruqaa OFL text files are missing from every build, which OFL 1.1 §1 requires alongside the font.
- None of the three NOTICE files is generated from a single source, which is how they drifted apart.

## خطوط صفحة المصحف (QCF4)
خطوط QCF4 **مش بتتشحن مع التطبيق**: بتتجاب وقت التشغيل من jsDelivr وبيخزّنها
service worker. مفيش أي إذن مكتوب من مجمع الملك فهد، والقائمة بتسجّل ده صريح.

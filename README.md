<div align="center">

# شُعاع · Shuaa

**مهارة لـ Claude Code تحوّل أي متجر إلكتروني إلى كاشير حيّ ثلاثي الأبعاد**

*A Claude Code skill that turns any online store into a living 3D checkout lane*

<img src="media/shuaa-demo.gif" width="320" alt="منتجات ثلاثية الأبعاد تمرّ تحت شعاع ليزر، وتطير إلى السلة، وتوصيل على خريطة حيّة">

<img src="media/still-1.jpg" width="200" alt="بطاقة السعر"> <img src="media/still-2.jpg" width="200" alt="المنتج يطير إلى السلة"> <img src="media/still-3.jpg" width="200" alt="الإيصال يُطبع ويلتفّ">

[▶ الفيديو على الهاتف](media/shuaa-phone.mp4) · [▶ معاينة قصيرة على الحاسوب](media/shuaa-desktop.mp4)

</div>

<div dir="rtl">

## ماذا تفعل

- **المنتجات مجسّمات حقيقية** تمرّ على سير الكاشير تحت شعاع ليزر، فيصدر صوت المسح وتظهر بطاقة السعر، ثم تسقط في الكيس.
- **إيصال حيّ** يُطبع سطرًا سطرًا مع كل منتج.
- **ضغطة واحدة** فيطير المنتج مجسّمًا إلى السلة، ويُلصق عليها «+1».
- **عند تأكيد الطلب** يخرج الإيصال من الطابعة ويلتفّ طرفه، ويُتابَع التوصيل على خريطة مدينة ثلاثية الأبعاد.
- **عربي من اليمين إلى اليسار وإنجليزي**، نهاري وليلي، للحاسوب والهاتف، ومعه نسخة هادئة لمن يفضّل حركة أقل، ونسخة لا تحتاج إلى WebGL.
- **يفتح بنقرة مزدوجة** بلا خادم وبلا CDN.

الناتج **نموذج تفاعلي للاعتماد** (موك أب) تعرضه على عميلك قبل أي كود إنتاج.

## التثبيت

داخل Claude Code، شغّل الأمر الأول ثم الثاني:

</div>

```
/plugin marketplace add reemalfadly/shuaa
```

```
/plugin install shuaa@shuaa
```

<div dir="rtl">

## ماذا تحتاج

- Claude Code
- Python 3.9 أو أحدث (على ماك ولينكس قد يكون اسمه `python3`)
- اتصال بالإنترنت مرة واحدة عند أول نموذج، لتنزيل three.js (إصدار مثبّت يُتحقق من بصمته) والخطوط من سجل npm
- لتسجيل الفيديوهات فقط: Node.js 20 أو أحدث، وPlaywright مع متصفح Chromium (تنزيل لمرة واحدة)، وffmpeg لتحويلها إلى MP4

## الاستعمال

اكتب في Claude Code:

</div>

```
/shuaa:mockup متجر كتب وقرطاسية في الكويت، عربي أولًا
```

<div dir="rtl">

أو بكلماتك: «صمّم لي متجرًا بأسلوب شُعاع»، ثم صِف متجرك.

تسألك المهارة عمّا ينقصها: ما يبيعه المتجر، وجمهوره، ولغته، وعملته. ثم تعرض عليك خريطة الحركة لتوافق عليها، ثم تبني النموذج وتفحصه، وتسلّمك:

- مجلدًا يُفتح بنقرة مزدوجة؛
- فيديو للحاسوب وفيديو للهاتف؛
- لقطات رئيسية؛
- تقرير فحص (التباين بمستوى AA، والأوزان، وغياب CDN، وتقطيع الحروف العربية).

## الخصوصية

لا ترفع الإضافة أي ملف إلى أي مكان، والنموذج يعمل على جهازك. المحادثة نفسها تمرّ عبر Claude كالمعتاد. التنزيلات الوحيدة: three.js والخطوط من سجل npm، ومتصفح Chromium إن ثبّتّ Playwright للتسجيل.

## الترخيص

الاستعمال لك ولعملائك، وما تصنعه بها ملكك. لا يجوز بيعها ولا إعادة نشرها باسم آخر. التفاصيل في [LICENSE](LICENSE).

</div>

---

## English

**What it does.** Real 3D products ride a checkout belt under a laser, beep, pop a price tag and tumble into the bag while a live receipt prints. One tap flies a product to the cart with a «+1» sticker. On confirm, the receipt prints and curls, and delivery is tracked on a 3D city map. Arabic RTL and English, day and night, desktop and phone, with designed reduced-motion and no-WebGL versions. Opens by double-click, with no server and no CDN. The output is an **interactive mockup for approval**, not production code.

**Install**, in Claude Code, one after the other:

```
/plugin marketplace add reemalfadly/shuaa
```

```
/plugin install shuaa@shuaa
```

**You need** Claude Code, Python 3.9+ (`python3` on macOS and Linux), and internet once for the first mockup (a pinned, sha512-verified three.js and fonts from the npm registry). For recording only: Node.js 20+, Playwright with Chromium (a one-time download) and ffmpeg for MP4.

**Use it**: `/shuaa:mockup a books and stationery store, Arabic first`, or just ask for "a store in the Shuaa style" and describe it. It asks what is missing, shows the motion map for your go-ahead, builds and checks the mockup, then delivers the folder, desktop and phone videos, key stills and a check report.

**Privacy**: the plugin uploads no files and the mockup runs on your computer; your conversation goes through Claude as usual.

**Licence**: free to use for your own work and your clients'; what you make is yours. Not for resale or republishing under another name. See [LICENSE](LICENSE).

<div align="center">

by **eng. Reem Alfadly** · [@iconReem](https://instagram.com/iconReem)

</div>

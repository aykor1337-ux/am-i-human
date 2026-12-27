# AM I HUMAN? — هل أنا إنسان؟

**A story born from one creator, built with AI-assisted craft, and opened to the world.**

An original bilingual mystery and puzzle adventure by **Aykor OS (@aykor1337-ux)**. AI-assisted tools helped develop code and create some artwork and sound; the characters, story, world, puzzles, and endings are the creator's original work. The game does not use an online AI service at runtime.

مغامرة ألغاز وغموض ثنائية الأبعاد بالعربية والإنجليزية، مبنية على Phaser 4 وTypeScript وVite. تتضمن القصة ستة فصول وخاتمتين، وحفظاً محلياً في ثلاث خانات مستقلة.

**العب مباشرة:** [AM I HUMAN? — GitHub Pages](https://aykor1337-ux.github.io/am-i-human/). التقدم يُحفظ محلياً على الجهاز والمتصفح الذي تلعب منه.

القصة والشخصيات والعالم والألغاز والنهايات من إبداع **Aykor OS (@aykor1337-ux)**. استُخدمت أدوات AI للمساعدة في تطوير الشيفرة وصنع بعض الرسوم والأصوات؛ ولا تعتمد اللعبة على خدمة AI عبر الإنترنت أثناء التشغيل.

> **To developers, artists, puzzle makers, and storytellers:** this began as one creator's story. Help it become a richer game. Bring your own ideas, mechanics, art, accessibility improvements, translations, and experiments. Build boldly, credit the original creator, and keep the story's heart intact. Start a discussion or send a pull request; every thoughtful contribution can open another door.

**دعوة للمطورين والفنانين والكتّاب:** بدأت اللعبة كقصة صاحب واحد. ساعدونا على تطويرها إلى تجربة أغنى: قدّموا أفكاراً وآليات ورسومات وترجمات وتحسينات وصول من إبداعكم. طوّروا بحرية مع حفظ نسبة القصة الأصلية لصاحبها واحترام جوهرها. نرحب بالنقاشات وطلبات الدمج. ابدأوا من [دليل المساهمة](CONTRIBUTING.md).

## التشغيل المحلي

```sh
npm ci
npm run dev
```

افتح رابط Vite الذي يظهر في الطرفية. يتطلب المشروع Node.js وnpm؛ لا يحتاج إلى خدمات مدفوعة أو تنزيل أصول عند التشغيل.

## اللعب

- تحرّك بالأسهم أو A/D، وافحص بـ E، وافتح المذكرات بـ J، واستخدم Esc للإيقاف أو الرجوع. على الهاتف استخدم عناصر اللمس داخل اللعبة.
- شاشة البداية تتيح متابعة الرحلة أو اختيار واحدة من ثلاث خانات أو بدء رحلة جديدة. استبدال رحلة موجودة يحتاج إلى تأكيد.
- التقدم محفوظ محلياً في المتصفح. بيانات الخانات لا تنتقل تلقائياً بين المتصفحات أو الأجهزة.
- من الإعدادات يمكن تغيير اللغة وحجم النص والصوت والحركة. الألغاز تعمل دون صوت.

## الاختبارات والبناء

```sh
npm test
npm run build
npm run preview
```

سجل اللعب وحدود الاختبار في [docs/PLAYTEST.md](docs/PLAYTEST.md). حالة المشروع في [docs/STATUS.md](docs/STATUS.md).

## الترخيص

- الشيفرة الأصلية: [MIT](LICENSE).
- القصة والنصوص والأعمال الفنية الأصلية للمشروع: [CC BY 4.0](LICENSE-CONTENT.md). انسب القصة إلى **Aykor OS (@aykor1337-ux)** عند إعادة الاستخدام.
- الاعتماديات الخارجية تحت تراخيصها الخاصة؛ راجع بيانات الحزم ومصادر الأصول في [docs/ART_SOURCES.md](docs/ART_SOURCES.md).
- ملف النص السردي الكامل: [القصة الأصلية بالعربية](story/ORIGINAL_STORY_AR.md). قواعد حماية الائتمان في [CODEOWNERS](.github/CODEOWNERS).

الأصول المصنّعة للمشروع منشورة مع الملفات المرخّصة أعلاه. لا يشمل ذلك Phaser أو خطوط النظام أو أي اعتماد خارجي.

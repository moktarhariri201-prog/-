# Phonetics Folio — الدليل الشامل وخارطة التطوير (Neon DB + التسجيلات الصوتية)

> **تعليمات لوكيل Antigravity IDE:** اقرأ هذا الملف بالكامل أولاً قبل إجراء أي تعديل. المشروع يستخدم **Next.js 16.4.6** مع تفعيل `cacheComponents: true` و`partialPrefetching: true`؛ لذا راجع وثائق Next.js المحلية في `node_modules/next/dist/docs/` قبل كتابة Route Handlers أو Server Components جديدة.

---

## 1. شرح التطبيق الحالي (Architecture & Features)

**Phonetics Folio** هو تطبيق ويب تفاعلي جاهز للعمل كتطبيق تقدمي (**PWA**) مخصص لدراسة **علم الصوتيات الإنجليزي والصوتيات النطقية (English & Articulatory Phonetics)** مع مقارنة فورية بين اللهجة البريطانية **Received Pronunciation (RP)** والأمريكية **General American (GA)**.

### 1.1 التقنيات والإعدادات
- **Framework:** Next.js `16.4.6` (App Router + Turbopack)
- **Language & UI:** React `19.3.0`, TypeScript `5`, Tailwind CSS `4.3.3`, `lucide-react`
- **Next.js Config ([next.config.ts](file:///d:/project/next.config.ts)):**
  - `cacheComponents: true` و `partialPrefetching: true`
  - ترويسات أمان عامة وترويسات خاصة بملف `/sw.js` (`Cache-Control: no-cache, no-store, must-revalidate`)
- **التصميم والخطوط ([layout.tsx](file:///d:/project/src/app/layout.tsx), [globals.css](file:///d:/project/src/app/globals.css)):**
  - طابع ورقي أكاديمي دافئ مريح للجلسات الطويلة: خلفية Ivory (`#fbf9f5`)، أسطح Stone (`#f5f2eb`)، حدود (`#e7e5e4`)، نصوص داكنة (`#1c1917` و`#57534e`)، ولون تمييز Amber/Terracotta (`#d97706` و`#b45309`).
  - خطوط Google Fonts: `Newsreader` للعناوين، `Plus_Jakarta_Sans` للواجهة، و`Noto_Sans` (عبر `.ipa-font`) لعرض جميع رموز IPA بدقة.

### 1.2 خريطة ملفات المشروع الحالية
| المسار | الدور |
| :--- | :--- |
| [src/app/page.tsx](file:///d:/project/src/app/page.tsx) | نقطة الدخول الرئيسية التي تعرض `<PhoneticsApp />` |
| [src/app/layout.tsx](file:///d:/project/src/app/layout.tsx) | تهيئة الخطوط، Metadata، وإعدادات Apple Web App / Viewport |
| [src/app/manifest.ts](file:///d:/project/src/app/manifest.ts) | توليد `/manifest.webmanifest` للـ PWA |
| [src/components/PhoneticsApp.tsx](file:///d:/project/src/components/PhoneticsApp.tsx) | غلاف التطبيق، إدارة التبويبات الـ 4، وتسجيل Service Worker |
| [src/components/PhoneticsContext.tsx](file:///d:/project/src/components/PhoneticsContext.tsx) | الحالة العامة: اللهجة (`RP`/`GA`)، السرعة (`1.0x`/`0.7x`)، تتبع التمرير لإخفاء الـ Topbar، ومحرك الصوت |
| [src/components/Header.tsx](file:///d:/project/src/components/Header.tsx) | الشريط العلوي (يختفي تلقائياً عند التمرير للأسفل ويظهر عند التمرير للأعلى) مع محوّل RP/GA وزر السرعة وشارة مصدر الصوت |
| [src/components/AudioButton.tsx](file:///d:/project/src/components/AudioButton.tsx) | زر نطق موحّد يدعم الصوت المحلي (`audioUrl`) أو الكلمات، مع زر تبديل السرعة الاختياري |
| [src/components/ConsonantsModule.tsx](file:///d:/project/src/components/ConsonantsModule.tsx) | **Tab 1:** جدول الصوامت النطقي (24 صامتاً) + Inspector تفصيلي + رموز ARPAbet + إحصاءات المخزون والقواعد الألوفونية الـ 8 |
| [src/components/VowelsModule.tsx](file:///d:/project/src/components/VowelsModule.tsx) | **Tab 2:** مخطط العلة التفاعلي (SVG Vowel Quadrilateral) + الإدغامات + R-colored vowels + جدول الفروقات الـ 10 + جدول Wells' 27 Lexical Sets |
| [src/components/TranscriptionModule.tsx](file:///d:/project/src/components/TranscriptionModule.tsx) | **Tab 3:** مدرب النسخ الصوتي (36 كلمة) + لوحة مفاتيح IPA مخصصة + مقارنة حرف-بحرف (LCS Diff) |
| [src/components/QuizLabModule.tsx](file:///d:/project/src/components/QuizLabModule.tsx) | **Tab 4:** مختبر الاختبارات (Mode A: تحديد الخصائص النطقية، Mode B: تمييز Minimal Pairs سمعياً) + متابعة النتيجة وسجل الأخطاء |
| [src/hooks/useSpeech.ts](file:///d:/project/src/hooks/useSpeech.ts) | محرك الصوت الحالي: تشغيل WAV محلي للأصوات المعزولة + جلب MP3 بشري من Free Dictionary API مع Cache + Fallback لـ `window.speechSynthesis` |
| [src/data/phoneticsData.ts](file:///d:/project/src/data/phoneticsData.ts) | القاعدة اللغوية الكاملة: `24` صامتاً، `24` صوت علة/إدغام/rhotic، `36` كلمة تدريب، `29` زوجاً صغرياً، `27` مجموعة Wells، `8` قواعد ألوفونية، `10` فروقات RP/GA |
| [public/sw.js](file:///d:/project/public/sw.js) | Service Worker للتخزين المؤقت والعمل بدون إنترنت (Offline PWA) |
| `public/audio/` | 66 ملف WAV معزول: `consonants/` (24)، `rp/` (20)، `ga/` (22) |

### 1.3 تفاصيل محرك الصوت الحالي
1. **الأصوات المعزولة (الفونيمات):** عند النقر على أي صامت أو حرف علّة، يتم تشغيل ملف `.wav` محلي من `public/audio/` عبر `HTMLAudioElement` مع دعم `playbackRate` (`1.0` أو `0.7`) و`preservesPitch = true`.
2. **نطق الكلمات:** عند النقر على كلمة، يبحث [useSpeech.ts](file:///d:/project/src/hooks/useSpeech.ts) في `https://api.dictionaryapi.dev/api/v2/entries/en/<word>` عن ملف `.mp3` مطابق للهجة (`_gb` / `-uk` لـ RP، و`_us` لـ GA) مع Cache في الذاكرة، وإذا لم يتوفر يرجع إلى `window.speechSynthesis`.

---

## 2. المرحلة الأولى (أولاً): خطة إضافة قاعدة بيانات Neon PostgreSQL

الهدف من البدء بـ **Neon** هو تحويل حالة المتعلم من حالة مؤقتة في الذاكرة (تضيع عند تحديث الصفحة) إلى بيانات محفوظة دائماً، وتجهيز بنية مرنة لإدارة التقدم والأخطاء والتسجيلات الصوتية.

### 2.1 التقنية المقترحة
- **Database:** Neon Serverless PostgreSQL (متوافقة مباشرة مع Vercel).
- **Driver & ORM:** `@neondatabase/serverless` + `drizzle-orm` + `drizzle-kit` (خفيفة، سريعة في Cold Starts، ومناسبة جداً لـ Next.js 16 وVercel).
- **الاتصال:** استخدام متغير البيئة `DATABASE_URL` في `.env.local` (محمياً عبر `.gitignore` الذي يتجاهل `.env*` بالفعل) وفي إعدادات **Vercel Environment Variables**.

### 2.2 تصميم الجداول المقترح (`src/db/schema.ts`)

1. **`learner_profiles` (ملف المتعلم / الجلسة):**
   - `id` (`uuid`, PK) — يرتبط بمعرّف محفوظ في Cookie/localStorage ليبدأ المستخدم فوراً بدون إجبار على تسجيل الدخول (مع قابلية الربط بحساب Auth لاحقاً).
   - `preferred_accent` (`'RP' | 'GA'`, default `'RP'`)
   - `preferred_rate` (`'1.0' | '0.7'`, default `'1.0'`)
   - `created_at`, `updated_at`

2. **`transcription_progress` (تقدم مدرب النسخ الصوتي — Tab 3):**
   - `id` (`serial`, PK)
   - `profile_id` (`uuid`, FK -> `learner_profiles.id`)
   - `word_id` (`text`, مثل `'schedule'`, `'water'`)
   - `accent` (`'RP' | 'GA'`)
   - `attempts_count` (`integer`)
   - `is_mastered` (`boolean`)
   - `last_submitted_ipa` (`text`)
   - `mastered_at` (`timestamp`)
   - قيد فريد (Unique index) على `(profile_id, word_id, accent)`.

3. **`quiz_stats` و `quiz_mistakes` (إحصائيات وأخطاء مختبر الاختبار — Tab 4):**
   - **`quiz_sessions_summary`** (أو تجميع مباشر): إجمالي الإجابات، الصحيحة، أفضل سلسلة (`best_streak`).
   - **`quiz_mistakes`**:
     - `id` (`serial`, PK)
     - `profile_id` (`uuid`, FK)
     - `mode` (`'articulatory' | 'minimal-pairs'`)
     - `prompt` (`text`)
     - `user_answer` (`text`)
     - `correct_answer` (`text`)
     - `explanation` (`text`)
     - `audio_word` (`text`, nullable)
     - `accent` (`'RP' | 'GA'`)
     - `is_resolved` (`boolean`, default `false` — لتعليم الخطأ كـ "تمت مراجعته/إتقانه")
     - `created_at` (`timestamp`)

4. **`custom_audio_assets` (سجل التسجيلات الصوتية المخصصة — يخدم المرحلة الثانية):**
   - `id` (`serial`, PK)
   - `target_type` (`'word' | 'phoneme'`)
   - `target_key` (`text`, مثل `'water'` أو `'tsh'` — مخزن بأحرف صغيرة)
   - `accent` (`'RP' | 'GA' | 'SHARED'`)
   - `audio_url` (`text` — مسار محلي مثل `/audio/words/rp/water.mp3` أو رابط خارجي من Vercel Blob)
   - `speaker_name` (`text`, nullable — اسمك أو اسم الأستاذ/المصدر)
   - `source_type` (`'custom_recording' | 'teacher_clip'`)
   - `is_active` (`boolean`, default `true`)
   - `created_at` (`timestamp`)
   - قيد فريد على `(target_type, target_key, accent)`.

### 2.3 خطوات تنفيذ Neon في Antigravity IDE
1. **إعداد المشروع في Neon وVercel:**
   - إنشاء مشروع/قاعدة بيانات على Neon (أو ربط Neon عبر تبويب Storage في Vercel).
   - نسخ `DATABASE_URL` إلى `.env.local` وإلى Vercel Environment Variables.
2. **تثبيت الحزم:**
   - `npm install @neondatabase/serverless drizzle-orm`
   - `npm install -D drizzle-kit dotenv`
3. **بناء طبقة قاعدة البيانات:**
   - `src/db/index.ts` (تهيئة `neon(process.env.DATABASE_URL!)` مع `drizzle()`).
   - `src/db/schema.ts` (الجداول الموضحة أعلاه).
   - `drizzle.config.ts` وإضافة سكربتات `db:push` و`db:studio` في `package.json`.
   - تنفيذ `npx drizzle-kit push` لإنشاء الجداول فعلياً على Neon.
4. **إنشاء Route Handlers (متوافقة مع Next.js 16):**
   - `src/app/api/health/route.ts`: فحص الاتصال بـ Neon.
   - `src/app/api/profile/route.ts`: جلب/إنشاء `learner_profile` وحفظ تفضيلات اللهجة والسرعة.
   - `src/app/api/transcription/route.ts`: جلب وحفظ الكلمات المتقنة (`solvedIds`) والمحاولات.
   - `src/app/api/quiz/route.ts`: حفظ الإحصائيات (`score`, `bestStreak`) وإضافة/جلب/إغلاق أخطاء `mistakes`.
   - `src/app/api/audio-assets/route.ts`: إرجاع خريطة التسجيلات الصوتية المخصصة النشطة (عند البدء في المرحلة الثانية).
5. **ربط الواجهة (Client Hydration & Offline Resilience):**
   - تحديث [PhoneticsContext.tsx](file:///d:/project/src/components/PhoneticsContext.tsx)، [TranscriptionModule.tsx](file:///d:/project/src/components/TranscriptionModule.tsx)، و[QuizLabModule.tsx](file:///d:/project/src/components/QuizLabModule.tsx) للتحميل والمزامنة مع `/api/...` (بشكل غير معطّل للرندر الأولي، مع إبقاء الواجهة تعمل حتى لو كان المستخدم Offline).
6. **التحقق:** تشغيل `npm run lint`, `npx tsc --noEmit`, و`npm run build` للتأكد من التوافق الكامل مع `cacheComponents: true`.

---

## 3. المرحلة الثانية: خطة إضافة التسجيلات الصوتية الخاصة أو تسجيلات أساتذة YouTube

بعد جاهزية Neon، يتم دمج التسجيلات البشرية المخصصة للكلمات والأصوات بشكل منظم وتدريجي:

### 3.1 جرد المحتوى الصوتي المطلوب
- **أصوات الفونيمات المعزولة (66 ملفاً):** موجودة حالياً في `public/audio/{consonants,rp,ga}/` — تُستبدل تدريجياً بتسجيلاتك البشرية بنفس الأسماء.
- **الكلمات الإنجليزية الفريدة (201 كلمة في [phoneticsData.ts](file:///d:/project/src/data/phoneticsData.ts)):** تُسجّل على 3 دفعات حسب الأولوية:
  1. **الأولوية 1 (~95 كلمة):** كلمات `PRACTICE_WORDS` (36) + كلمات `MINIMAL_PAIRS` (58) + كلمات `audioCueWord` (24) *(مع إزالة التكرار)*.
  2. **الأولوية 2 (~65 كلمة):** بقية أمثلة الصوامت والعلة في لوحة الفحص.
  3. **الأولوية 3 (~41 كلمة):** بقية أمثلة جدول `WELLS_LEXICAL_SETS`.

### 3.2 مواصفات التسجيل والمعالجة
- **الصيغة:** `.mp3` (`44.1 kHz`, `Mono`, `64–96 kbps`) بحجم خفيف (~10–25 KB للملف الواحد).
- **المعالجة:**
  - قصّ الصمت في البداية والنهاية (`Trim Silence`) لتجنب أي تأخير عند النقر.
  - توحيد مستوى الصوت (`Normalize Loudness` إلى `-16 LUFS`).
- **طريقة التسجيل السريعة:** تسجيل قائمة الكلمات في ملف واحد متواصل مع وقفة `1.5 ثانية` بين كل كلمة، ثم تقطيعه تلقائياً عبر **Audacity** (`Sound Finder` + `Export Multiple`) أو `FFmpeg` (`silencedetect`).
- *(تنبيه حقوقي: عند أخذ مقاطع من أساتذة YouTube للنشر العام، تأكد من الترخيص المفتوح/التعليمي أو اعتمد على تسجيلك الشخصي).*

### 3.3 هيكلة التخزين والربط مع قاعدة البيانات
- **خيار أ (ملفات ثابتة داخل المستودع):**
  - وضع الملفات في `public/audio/words/rp/<word>.mp3` و`public/audio/words/ga/<word>.mp3`.
  - توليد/تحديث `src/data/customAudioManifest.ts` (أو مزامنتها إلى جدول `custom_audio_assets` في Neon عبر سكربت `npm run sync-audio`).
- **خيار ب (تخزين سحابي مثل Vercel Blob + Neon):**
  - إذا أردت مستقبلاً رفع تسجيلات جديدة مباشرة من لوحة إدارة داخل التطبيق بدون إعادة نشر على GitHub، تُرفع ملفات `.mp3` إلى **Vercel Blob** ويُحفظ رابطها ومصدرها في جدول `custom_audio_assets` في **Neon**.

### 3.4 أولوية التشغيل في `useSpeech.ts` (النظام الثلاثي)
1. **التسجيل المخصص (Custom Recording):** إذا وُجدت الكلمة في فهرس التسجيلات المحلية أو `custom_audio_assets` في Neon للهجة النشطة (`RP` أو `GA`) -> يُشغّل فوراً مع دعم السرعة (`1.0x / 0.7x` مع `preservesPitch = true`).
2. **Free Dictionary API (`api.dictionaryapi.dev`):** لأي كلمة لم تُسجّل بعد.
3. **Web Speech API (`speechSynthesis`):** احتياط أخير عند عدم توفر الشبكة أو التسجيل.

---

## 4. خطوات البدء في الجلسة القادمة داخل Antigravity IDE

عند فتح `d:\project` في Antigravity IDE، أخبر الوكيل:
> "اقرأ ملف `PROJECT_GUIDE.md` أولاً، ثم ابدأ بتنفيذ **المرحلة الأولى (قاعدة بيانات Neon PostgreSQL)** خطوة بخطوة."

وقائمة التحقق السريعة التي سيتبعها الوكيل:
1. التأكد من وجود `DATABASE_URL` في `.env.local` (أو طلبه منك / قراءته بعد إضافتك له).
2. قراءة أدلة Route Handlers وServer/Client components في `node_modules/next/dist/docs/`.
3. إعداد Drizzle + Neon schema ودفع الجداول (`npx drizzle-kit push`).
4. إنشاء API routes لحفظ تقدم النسخ الصوتي وأخطاء الاختبار وإعدادات المتعلم وربطها بالواجهة.
5. تشغيل `npm run lint`, `npx tsc --noEmit`, `npm run build` والتحقق من عدم كسر أي ميزة حالية أو PWA.
6. الانتقال بعدها إلى **المرحلة الثانية (قائمة الكلمات الـ 201 + البنية التحتية للتسجيلات الصوتية المخصصة)**.

# ShifoHalqa · Demo benchmarklari

## Vercel AI Gateway va OpenCode Go

22-noyabr 2026 (MYT) · lokal server adapterida bir martalik jonli sinov. Vercel GPT-OSS 20B taqqoslash izohini 3,10 s, murabbiy izohini 3,18 s da qaytardi. CDC MP4 uchun Vercel 403, Go’dagi Gemini 4 Argon haftalik limit sababli 429 qaytardi. Go’dagi Hy4 Flash Free ommaviy namunaning 9 kadriga 3,23 s da javob berdi. Uchta o‘tirish vaqti (2, 4, 6 s) qaytdi, MediaPipe esa ikki to‘liq sikl topdi. Uchinchi provayderga o‘tish taqlidiy HTTP bilan tekshirildi, jonli Gemini API sinovida kalit mavjud emas edi.

DoriMos’ning alohida Cloudflare oqimi tiniq sintetik quti uchun Clairic Flash natijasini bemor tasdig‘iga 1,84 s da chiqardi.

## OpenCode Console

22-noyabr 2026 (MYT). Vitest’dagi taqlidiy HTTP javoblari Console’ga aynan repodagi tahrirlangan CDC MP4, sintetik quti tasviri va qat’iy belgilangan matnli so‘rovlar ketishini tekshirdi. Console API kaliti bo‘lmagani sababli jonli javob, kechikish, OCR aniqligi va video sanoq aniqligi o‘lchanmadi.

## Cloudflare Clef va Clairic Flash

22-noyabr 2026 (MYT) · ajratilgan integratsiya muhitidagi `scripts/dorimos-benchmark.mts` · repodagi 10 ta sintetik quti. Clef sifatni tekshirdi, Clairic Flash o‘qilgan maydonlarni qaytardi. Zaxira provayderi o‘chirilgan edi.

- Kutilgan natija 10 ta namunadan 7 tasida olindi. To‘rtta o‘qiladigan qutida nom/birlik/kuch mos keldi. Uchta o‘qilmaydigan namuna to‘g‘ri qayta olishga yuborildi.
- Burchak ostidagi 5 mg, past yorug‘likdagi 5 mg va 20 mg namunalarida ishonch yetarli bo‘lmadi. Tizim ularni qayta olishga yubordi. Bitta so‘rovning vaqti 0,26–1,76 soniya oralig‘ida bo‘ldi. Bu bir martalik sintetik to‘plam natijasi.

## OpenRouter va Gemini Decisions · zaxira yo‘li

21-noyabr 2026 (MYT) · Codex worktree · Chromium, 390 × 844 px · haqiqiy API kalitlari va sintetik ish joyi. Har biri bir martalik kuzatuv.

| Sinov | Kuzatilgan natija | Vaqt |
|---|---|---:|
| DoriMos · xira sintetik quti | Gemini Decisions qayta urinishni qaytardi. | 1,52 s |
| DoriMos · tiniq 10 mg sintetik quti | Gemini Decisions sifat tekshiruvidan o‘tdi. OpenRouter’dagi Nemotron «NAMUNA DORI 10 mg»ni qaytardi. Bemor tasdig‘i L2 ni saqladi. | Tasdiq so‘ralguncha 3,01 s |
| CDC · OpenRouter | MP4 kirishi bu hisobda HTTP 402 qaytardi. Nemotron 9 kadrli zaxirada `unclear` qaytardi. MediaPipe o‘lchovi mavjud. | 2,41 s |
| CDC · OpenRouter orqali Baidu | `pose_only` toifasiga o‘zbekcha izoh qaytdi. | 1,47 s |

9 kadrli JPEG serverdagi yuzsiz va ovozsiz CDC klipidan olinadi. Uni `ffmpeg -i public/demo/pose-cdc-lower-body.mp4 -vf 'fps=1:start_time=0,scale=180:-2,tile=3x3' -frames:v 1 -q:v 3 public/demo/pose-cdc-contact-sheet.jpg` orqali qayta hosil qilish mumkin. 9 kadrning sanoq aniqligi o‘lchanmagan. [API kontrakti](INTERFACES.md)

## Android Full va Heavy

21-noyabr 2026 (MYT), Codex Android emulyatori. Galereya yo‘liga ommaviy 8,8 soniyalik CDC WebM kontent URI orqali berildi. Heavy **60,9 soniyada** 88 ta kadrdan **2 ta to‘liq, 0 ta chala takror** topdi. Eng kichik burchak 93,5°. Tarmoq uzilgan takroriy yurishda ayni klip **23,4 soniyada 2 ta to‘liq, 0 ta chala takror** berdi. Full jonli kameradan kadr olish yo‘li ham emulyatorda tekshirildi va Android to‘plamidagi 6 ta test o‘tdi. Full va Heavy tezligi jismoniy telefonlarda alohida o‘lchanadi. ARM64 debug APK **69,4 MiB**. [Android video sinovi](../android/app/src/androidTest/java/uz/shifohalqa/android/ExerciseRecordedVideoTest.kt)

Androidga o‘rnatilgan model paketlari nuqtalar hisobini internetga chiqmasdan bajaradi. [Full float16/1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task) · [Heavy float16/1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task) · [Model kartasi](https://developers.google.com/ml-kit/images/vision/pose-detection/pose_model_card.pdf)

Ommaviy CDC AI tahlili uchun mobil API sessiya chegarasi, shaxsiy video yoki matnni rad etish va kalitsiz holat Playwright’da tekshirildi. Provayderlarning jonli chaqiruvlari bu Android sinoviga kiritilmadi. [AI va L2 integratsiya sinovi](../tests/e2e/rehabilitation.spec.ts)

## Android uy reabilitatsiyasi · Codex worktree

21-noyabr 2026 (MYT), sintetik ish joyi. Web va Kotlin sanoqlari beshta umumiy test izida mos keldi. Ular to‘liq, chala, 4 kadr/soniya, kadr uzilishi va tayanch nuqtalari past ko‘rinishini qamrab oldi. Emulator-5580 da beshta Android UI sinovi o‘tdi. Kamera sinovi CameraX va MediaPipe’dan birinchi kadr kelishini, kamerani yopishni va qo‘lda qaydga o‘tishni tekshirdi.

Tarmoq va ADB yo‘naltirishi uzilganida og‘riq xabari Room’da qoldi. Android jarayoni to‘xtatilib ilova qayta ochilgach ham «Telefonda saqlandi, hali yuborilmadi» ko‘rindi. Tarmoq tiklangach web panelida **919 ms** ichida bitta xabar chiqdi. Shifokorning javobi Androidda o‘sha qayd bilan ochildi. Bu bitta emulyator sinovida tarmoqni tiklashdan web panelida qayd ko‘rinishigacha o‘lchov.

360 × 800 px Chromium’da hakamning namuna mashqi → og‘riq xabari → shifokor javobi → bemor javobni ko‘rishi ssenariysi avtomatlashtirilgan yurishda **6,2 soniya** oldi. MediaPipe bir xil ommaviy CDC namunasida ikki to‘liq siklni ko‘rsatdi. ARM64 debug APK hajmi **37,0 MiB**. [Umumiy test izlari](../tests/fixtures/chair-stand/live.tsv) · [Web sinovi](../tests/e2e/rehabilitation.spec.ts)

Qabul sinovi uchun arzon Android va ikkinchi telefonda kamida 24 ta urinishni kuzatuvchi qo‘lda belgilaydi. Qurilma, yoritish, ko‘rinish, to‘liq va chala takror, qayta urinish sababi va o‘lchov vaqtini yozing. Yaroqli urinishlarda sanash mosligi va qayta urinish ulushini alohida hisoblang. Fizioterapevtning to‘g‘ri javobgacha faol vaqtini eski va yangi oqimda almashtirilgan sintetik holatlar bilan o‘lchang. 90% moslik va 10× faraz uchun jismoniy telefon hamda xodim ishtirokidagi natija hali olinmagan.

## MediaPipe

20-noyabr 2026 (MYT) · `codex/dev` ish daraxti · lokal production build · Chromium 159.0.8154.6, Linux x64, 360 px viewport · `@mediapipe/tasks-vision` 1.2.3, Lite, CPU. Natija vaqti video tanlash yoki namuna tugmasini bosishdan boshlab o‘lchandi. Vaqt model yuklanishi va real vaqt rejimidagi video ijrosini ham o‘z ichiga oladi.

| Sinov | Kutilgan holat | Kuzatilgan natija |
|---|---|---|
| CDC klipi · 360 × 568, 24 fps, 8.792 s | Kadrlarni qo‘lda ko‘rishda ikki to‘liq tik turish → o‘tirish → tik turish sikli. | 2 to‘liq, 0 chala. 103 kadr tahlil qilindi. Eng kichik burchak 89.3°, landmarklarga asoslangan ishonch 0.866. Natijagacha 9.608 s. Bemor tasdig‘idan so‘ng `L2`, `sample: true`, `primary: false` saqlandi. |
| Odam bo‘lmagan video · 320 × 240, 1 s | Kadr sifati yetishmasligi va qo‘lda kiritish yo‘li. | 1.915 s ichida qayta urinish xabari chiqdi. Tahlilda beshta GET va xom video uchun nol upload. Qo‘lda kiritilgan qiymat L0 bo‘lib saqlandi. |
| Kamera ruxsati rad etilishi · Chromium test sharoiti | Video tanlash yoki qo‘lda qayd yo‘li. | Tushunarli xabar chiqdi. Model sinovi qurilmadagi video bilan davom etdi. |

CDC videosining 51.55 s dan boshlangan bo‘lagi kesilib, tahlil qilinadigan odam atrofida toraytirildi va audio olib tashlandi. Bu ommaviy namuna klipi. Modelning `confidence` qiymati tayanch nuqtalar ko‘rinishini va kadrlar qamrovini ifodalaydi. [CDC videosi va public-domain litsenziyasi](https://commons.wikimedia.org/wiki/File:30-Second_Chair_Stand_Test.webm)

Repodagi Pose Landmarker Lite modeli Google e’lon qilgan `float16/1` fayliga mos. SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`. [Model fayli](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) · [Google model kartasi](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf) · [Apache 2.0 litsenziyasi](../public/models/LICENSE.txt)

Qo‘shimcha API sinovida sintetik o‘lchovlar bilan fayl L2, jonli kamera manbasi L3, past ishonchda qayta urinish, aynan bir faylga rad javobi va o‘xshash harakat signali tekshirildi. Bu sinov kamera aniqligini o‘lchamaydi. Haqiqiy telefon kamerasi, turli burchaklar va bir nechta qo‘lda belgilangan kliplar bilan qabul sinovi ochiq. [Playwright sinovlari](../tests/e2e/exercise.spec.ts)

20-noyabr 2026 (MYT) · Chromium 159.0.8154.6, Linux x64, 390 px viewport. Kamera o‘rnida bo‘sh kadrlar bilan boshlangan va tugagan CDC klipidan `MediaStream` berildi. Avvalgi kod ikki takrorni ko‘rsatdi, «To‘xtatish» bosilganda esa qayta urinish xabarini chiqardi. Tuzatilgan kod tayyorlanish, kuzatish va kadrdan chiqish holatlarini ko‘rsatdi. «To‘xtatish»dan so‘ng ekranda 2 to‘liq, 0 chala takror, 89° va 85% ishonch ko‘rindi. Bu sinov natijani bazaga yuborishdan oldin tugatildi.

## DoriMos

20-noyabr 2026 (MYT) · `codex/dev` ish daraxti · `@google/genai` 3.6.1 · haqiqiy Gemini API. Oldindan belgilangan 10 ta sintetik PNG har biri bir marta ishlandi. Reja namunasi «Namuna dori 5 mg». Vaqt modelga bog‘liq barcha so‘rovlar uchun o‘lchandi. Ishonch ustunida to‘rtta Decisions javobining eng past confidence qiymati berilgan.

| Namuna | Kutilgan natija | Kuzatilgan natija | Min. ishonch | Vaqt |
|---|---|---|---:|---:|
| `box-5mg` | Namuna dori 5 mg | Namuna dori 5 mg · mos | 0.852 | 9.270 s |
| `box-10mg` | Namuna dori 10 mg | Namuna dori 10 mg · kuchi farq qiladi | 0.870 | 9.310 s |
| `box-other` | Andoza dori 5 mg | Andoza dori 5 mg · nomi farq qiladi | 0.842 | 8.924 s |
| `box-unreadable` | Xira · qayta urinish | Qayta urinish | 0.377 | 0.771 s |
| `box-5mg-angled` | Namuna dori 5 mg | Namuna dori 5 mg · mos | 0.808 | 6.900 s |
| `box-5mg-low-light` | Namuna dori 5 mg | Namuna dori 5 mg · mos | 0.859 | 8.796 s |
| `box-2-5mg` | Namuna dori 2.5 mg | Namuna dori 2.5 mg · kuchi farq qiladi | 0.843 | 8.979 s |
| `box-20mg` | Namuna dori 20 mg | Namuna dori 20 mg · kuchi farq qiladi | 0.846 | 9.693 s |
| `box-label-covered` | Yozuv yopilgan · qayta urinish | Qayta urinish | 0.818 | 0.671 s |
| `box-side-only` | Qutining yoni · qayta urinish | Qayta urinish | 0.789 | 0.779 s |

O‘qiladigan 7 ta rasmning barchasida nom, kuch va birlik to‘g‘ri ajratildi. Uchta o‘qilmas namunaning barchasi qayta urinishga yo‘naltirildi. `gemini-decision-1` barcha 10 ta rasmda javob berdi. Ajratish uchun `gemini-4-hydrogen` asosiy model edi. Yakuniy testda 7 ta yozuvni `gemini-3.5-flash-lite` zaxira modeli o‘qidi. Yorlig‘i yopiq namunaning o‘qilish ehtimoli 0.070 bo‘lgani sababli qayta urinish berildi. Bu natijalar shu sintetik to‘plamga tegishli.

Oldingi ishga tushirishda zaxira modelga vaqt ajratilmaganida 20 mg namuna 12.004 soniyada `manual/timeout` qaytardi. O‘sha ishga tushirishda Hydrogen 5 ta yozuvni, Flash-Lite 1 ta yozuvni o‘qigan. Yangilangan oqimda umumiy 12 soniyaning oxirgi 4 soniyasi zaxira model uchun ajratilgan.

Ilova tasdiqlanmagan OCR natijasini dalilga aylantirmaydi. Bemor tasdiqlagan mos kelmaslik qizil bayroq chiqaradi. Xizmatdan javob kelmasa, bemor quti tekshirilmaganini L0 qilib qayd eta oladi. [Fixture manifesti](../src/lib/dorimos-samples.ts) · [Benchmark buyrug‘i](../scripts/dorimos-benchmark.mts) · [Interactions v1](https://aistudio.google.com/api-reference/interactions-api/create-interaction.md?api-version=v1) · [Decisions](https://aistudio.google.com/docs/decisions-api.md)

## Android animatsiyalari

20-noyabr 2026 (MYT) · Samsung SM-S928B, Android 17 (API 37) · native debug APK · tizim animatsiyalari 1×. Mustaqil demoda «Bugun» va «Javoblar» orasida besh marta ikki tomonlama o‘tish bajarildi. Ilovaga tegishli `dumpsys gfxinfo` o‘lchovida 486 kadrdan 10 tasi muddatidan kechikdi (2,06%). Kadr vaqti p50 5 ms, p95 8 ms va p99 36 ms. Bu raqamlar shu telefon va shu o‘tishlar uchun olingan.

Ulangan demoda shu telefonda «Icha olmadim» oynasini ochish, sabab tanlash va qaydni server javobi bilan yopish ikki marta o‘lchandi. Birinchi urinishda 211 kadrdan 9 tasi kechikdi (4,27%). Kadr vaqti p50 5 ms, p95 11 ms va p99 40 ms. Ikkinchisida 231 kadrdan 11 tasi kechikdi (4,76%). Kadr vaqti p50 5 ms, p95 12 ms va p99 36 ms.

### Lokal V2 · sintetik 10 mg quti

20-noyabr. Birinchi to‘liq Chromium sinovida o‘qiladigan quti `manual` qaytardi. Xuddi shu eski vaqt sozlamasi bilan alohida qayta o‘lchashda sifat so‘rovi HTTP 200 (1 010 ms), birinchi model so‘rovi timeout (6 962 ms), zaxira model so‘rovi HTTP 200 (3 858 ms) bo‘ldi. Natija `needs_confirmation`, jami 11 886 ms. Bu bitta ishlash tezligi kuzatuvi. Birinchi model oynasi 5 soniyaga tushirilgach, alohida urinishda sifat so‘rovi HTTP 200 (793 ms), birinchi model HTTP 503 (3 013 ms) qaytardi, zaxira so‘rovi esa qolgan 8 170 ms ichida tugamadi. V2 sifat talabini saqlab, umumiy limitni 18 soniyaga uzaytiradi.


Yangi limitda to‘liq brauzer sinovi o‘tdi. Xira sintetik quti qayta urinishga yuborildi. 10 mg quti o‘qildi, bemor tasdiqlagach 5 mg namunaviy rejadan farqi shifokor navbatiga tushdi. Bitta brauzer ssenariysining umumiy vaqti 17,4 s. Bu alohida API javobi vaqti yoki xizmat darajasi ko‘rsatkichi sifatida ishlatilmaydi.

### Lokal V2 · yozilgan CDC klipi

Avval ikki worker ostidagi bitta Chromium ishga tushirishda 1 to‘liq va 1 chala takror qaytdi. Kadrlar taqdimot vaqtiga bog‘lanib qolgan ekan. V2 yozilgan klipni 80 ms oralig‘idagi media nuqtalari bo‘yicha izlaydi va bir xil dekodlangan kadrni ikkinchi marta sanamaydi. To‘liq suite va uchta alohida takrorda har safar **2 to‘liq, 0 chala, 109 kadr, 0,861 ishonch, 88,3°**. Tugmadan natijagacha 9 130, 10 754, 10 836 va 8 688 ms o‘lchandi. Bu bitta klip va Chromium uchun natija. Kamera ochiq turgan jismoniy telefon shu V2 tekshiruviga kirmadi. [Sinov](../tests/e2e/exercise.spec.ts)

### Mashq prototipi · Jonli kamera yo‘li

Chromiumga ommaviy CDC WebM klipidan tayyorlangan 360×568 Y4M fayli aylanib turuvchi kamera manbasi qilib berildi. Dastlabki kamera so‘rovi oqimni 360×480 qilib kesdi va sinovda tizza burchagi chiqmagan. Brauzerga kadr nisbatini tanlash qoldirilgach, 390×844 ekranda tayanch chizig‘i va burchak ko‘rindi. To‘xtatishdan oldin ekranda 1 to‘liq va 4 chala takror ko‘rindi. Kamera yopildi, kadr yuboradigan POST so‘rovi kuzatilmadi. Takrorlanuvchi klipdagi bu sanoq **kamera yo‘lining ishlashini** tekshiradi. Bitta klipning etalon sanog‘i va jismoniy telefondagi aniqlik alohida tekshiriladi.

### Mashq prototipi · CV va Gemini bir sahifada

21-noyabr 2026 · Chromium, 360×800 · repodagi 8,792 soniyalik ommaviy CDC klipi. MediaPipe ikkita to‘liq siklni qaytardi. 1,2–4,2 s oralig‘idagi siklning minimumi 94°, 5,3–8,5 s oralig‘idagisi 88°. Tugmadan jadvalgacha 59 405 ms kuzatildi. Oldingi mahalliy sinovlar va hozirgi yuklama ostidagi o‘lchov bir xil tezlikni va’da qilishga yetarli emas.

Gemini `gemini-3.5-flash-lite` shu klipni MediaPipe raqamlarisiz tahlil qildi va taxminan 2 s va 6 s da o‘tirish kuzatilganini qaytardi. Interfeys ikki modelning ikkita tugallangan sikl sanaganini ko‘rsatdi. Gemini tugmasidan tekshirilgan javobgacha 11 740 ms. Bu bir klipdagi moslik, boshqa odamlar va kamera sharoitlarida aniqlik o‘lchanmagan. [Sinov](../tests/e2e/exercise-preview.spec.ts)

Yakuniy CSS tuzatishidan keyin ayni 360×800 Chromium oqimi boshidan oxirigacha o‘tdi. Ikki CV sikli va Gemini vaqtlari aynan takrorlandi. Bu urinishda CV 58 578 ms, Gemini 18 752 ms oldi. Sahifa 360 px eniga sig‘di. Mashq tahlili endpointi foydalanuvchi videosi maydonini HTTP 400 bilan rad etdi.

### Mashq prototipi · ketma-ket video dekodlash

21-noyabr 2026 · Chromium, 360×800, bir xil ommaviy CDC klipi. O‘lchov tugma bosilishidan jadvalgacha. Seek vaqti brauzerdagi `seeking` va `seeked` hodisalari oralig‘ining yig‘indisi.

| Yo‘l | Jami vaqt | Seek soni va yig‘indi vaqt | O‘lchov |
|---|---:|---:|---|
| Oldingi build | 54 103 ms | 110, 20 184 ms | 2 to‘liq, 0 chala |
| Yangilangan WebCodecs/Mediabunny | 40 803 ms | 0 | 2 to‘liq, 0 chala |
| O‘sha yangilangan buildda `VideoDecoder` o‘chirilgan | 63 589 ms | 110, 23 769 ms | 2 to‘liq, 0 chala |

Uchala yo‘lda 1,2–4,2 s sikli 94°, 5,3–8,5 s sikli 88° bo‘ldi. Bir xil builddagi ikki alohida urinishda ketma-ket dekoder jami vaqtni taxminan 36% kamaytirdi. Bu mahalliy qurilmada bitta klip o‘lchovi. Odam ko‘rinmaydigan WebM 10 737 ms da qayta urinishga yo‘naltirildi. Kamera yoki video ma’lumotini jo‘natadigan POST kuzatilmadi.

Yakuniy 360×800 brauzer sinovida CDC klipi ishga tushgach, CV tugashidan oldin alohida Gemini tugmasi bosildi. MediaPipe 37 145 ms da jadvalni ko‘rsatdi. Gemini so‘rovi 2 994 ms da, CV dan oldin tugadi va 2 s hamda 6 s ni qaytardi. Birinchi tugmadan ikkala natija ko‘rinishigacha 37 389 ms o‘tdi. Bu bitta brauzer urinishidagi tarmoq va qurilma natijasi.

### Jonli kamerada sekin kadr oqimi

21-noyabr 2026 (MYT). Sintetik tayanch nuqtalari testida eski hisoblagich ko‘rinish ballari almashganda yoki oqim 4 kadr/soniyaga tushganda 0 sikl qaytardi. Tuzatilgan hisoblagich har ikkala testda 1 ta to‘liq sikl topdi. Alohida test 400 ms dan uzoq uzilish ustidan sikl tuzilmasligini tekshirdi.

Desktop Chromium mobil emulyatsiyasida ommaviy CDC klipini taxminan 8 kadr/soniyada virtual kamera sifatida uzatdik. Ikki yurishda 2 sikl topildi, har safar 1 to‘liq va 1 chala. Birinchi siklning hisoblangan eng kichik burchagi 101° va 102° chiqdi, demo chegarasi 100°. Yozilgan klip rejimi 2 to‘liq va 0 chala sikl berdi. Virtual kamera to‘xtatilganda trek yopildi va POST so‘rovi kuzatilmadi.

Jismoniy Android telefonida loyiha egasi lokal `1c7ddd7` tuzatishini sinab, ekranda **8 to‘liq, 2 chala** takror hamda tizza va to‘piq ustidagi yashil chiziq ko‘ringanini bildirdi. Bajarilgan takrorlarning qo‘lda belgilangan soni va burchaklari qayd etilmagan, shuning uchun aniqlik hisoblanmadi.

23-noyabr 2026: Android ilovada MediaPipe nuqtalari kamera kadrining asl yo‘nalishidan ekran yo‘nalishiga o‘tkazildi. 0°, 90°, 180° va 270° uchun sintetik koordinatalar unit-testda tekshirildi. Bu test jismoniy kamera aniqligi yoki skeletning odam ustiga tushishini o‘lchamaydi; yangilangan ilovada real odam bilan tekshiruv hali talab qilinadi. Yuqoridagi `1c7ddd7` sinovi Android telefondagi web versiyaga tegishli.

### Tirsak demo klipi

21-noyabr 2026 (MYT). 360×800 Chromium sinovida real MediaPipe CDC klipining bir to‘liq tirsak bukish va yozish siklini topdi. Natija 1 to‘liq, 0 chala. Namuna CDC videosining 46.2 soniyasidan olingan, 8.7 soniyaga kesilgan, bitta ijrochi atrofi qirqilgan va audio olib tashlangan. Bu bitta yozilgan klip natijasi. Tirsak uchun jismoniy kamera aniqligi hali o‘lchanmagan. [CDC klipi va litsenziya](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Bicep_Curls.webm)

### O‘tirib-turish tahlilida zaxira model

21-noyabr 2026 (MYT). Bevosita API sinovida `gemini-3.5-flash-lite` HTTP 503 qaytardi. `gemini-3.1-flash-lite` shu ommaviy klipda 2 s va 6 s vaqtlarini topdi. Yakuniy Chromium sinovida UI orqali zaxira modeldagi ayni natija 4 243 ms da olindi. OpenRouter yo‘li testdagi taqlidiy javob bilan tekshirildi. Jonli OpenRouter kaliti mavjud bo‘lmagani uchun undan o‘lchov olinmadi.

Yakuniy buildda WebCodecs o‘chirilgan Chromium eski izlash bilan 56 078 ms da ayni ikki siklni berdi. Odam ko‘rinmaydigan klip ketma-ket yo‘lda 8 267 ms da qayta urinishni ko‘rsatdi. CDC klipining H.264 MP4 ga qayta kodlangan varianti fayl tanlash orqali 38 806 ms da 2 to‘liq va 0 chala sikl qaytardi. Ikki siklda 93° va 87° minimum o‘lchandi. MP4 brauzerda tahlil qilindi, Gemini paneli ochilmadi va POST kuzatilmadi.

Jonli kamera uchun yakuniy virtual sinovlardan birida ekranga 0 to‘liq va 6 chala sikl chiqdi. Oldingi aylanuvchi klip urinishida 1 to‘liq va 4 chala bo‘lgan. Aylanma klip sikllari etalon sifatida ishlatilmadi. Alohida resurs sinovi 360×568 oqim saqlanishini, tayanch chizig‘i va joriy burchak chiqishini, «To‘xtatish» treklarni yakunlashini va POST bo‘lmasligini tekshirdi. USB orqali jismoniy telefon topilmadi. Jonli sikl aniqligi qurilma va kadr tezligi bilan alohida sinov talab qiladi.

### Gemini zaxira modeli · ochiq reliz va lokal sinov

21-noyabr 2026 (MYT) · Chromium, 360×800. Ochiq `ffdc850` relizida MediaPipe CDC klipini 11,1 soniyada o‘lchadi: 2 to‘liq, 0 chala sikl. Brauzer kamerani so‘ramadi va o‘lchov paytida POST yubormadi. Alohida Gemini tugmasi HTTP 503 qaytardi. Shu relizda sintetik dori qaydi shifokor tasdig‘idan keyin L4 va javobni oldi, bosim qaydi L0 bo‘lib qoldi.

Lokal `exp/mashq-ishonchliligi` filialida haqiqiy Gemini brauzer sinovi zaxira `gemini-3.1-flash-lite` modelidan 4,4 soniyada 2 s va 6 s javobini oldi. HTTP 408, 429, 503 hamda bo‘sh va yaroqsiz natijadan tiklanish unit-testlarda alohida tekshirildi.

### Baidu matnli izohi

21-noyabr 2026 (MYT) · lokal production build · Chromium 360×800. MediaPipe ommaviy CDC klipida 2 to‘liq va 0 chala sikl ko‘rsatdi. Haqiqiy `baidu/ernie-5.5-flash-preview:free` bu natijani 1 894 ms da izohladi. Video modeli sinov javobida 2 s va 6 s kuzatilganda, Baidu haqiqiy API orqali moslikni 2 412 ms da izohladi. Vaqtlar tugma bosilgach server javobini kutishdan boshlab o‘lchandi. Brauzer yuborgan JSON faqat izoh toifasini o‘z ichiga oldi.

Shu akkaunt bilan jonli OpenRouter video so‘rovlari Nemotron va Gemma 4 26B uchun HTTP 402 qaytardi. Xizmat video kirishi uchun kamida 1 AQSh dollari balans talab qildi. Baidu matn so‘rovlari HTTP 200 qaytardi.

### M5/M6 Yakuniy `final` Tekshiruvlari va `/tg` Vizual QA (2026-11-26)

2026-11-26 23:40 MYT · izolyatsiyalangan `shifohalqa-final` (`byswnhfcqxjvnallggxj`, `SHIFO_ENV_ID=final-preview`) va mahalliy build muhitida ketma-ket o‘lchangan tekshiruv natijalari:

| Tekshiruv to‘plami | Natija | O‘lchangan vaqt |
|---|---|---|
| `npm run verify` (`typegen` + `tsc --noEmit` + `eslint .` + `vitest` + `next build`) | `35` fayl / `313` unit test o‘tdi; `eslint` va `next build` toza | `42 s` |
| `uv run --project services/telegram_bot --locked --no-sync pytest services/telegram_bot/tests` | `24 passed` (`test_app.py` + `test_worker.py`) | `6 s` (`4.77 s` pytest) |
| `SHIFO_E2E_DATABASE_URL="$DATABASE_URL" SHIFO_ENV_ID=final-preview npm run e2e` | `33 passed`, `1 skipped` (`dorimos-live`), `0` xato (`OfflineTelegramSession` mock transport bilan) | `219 s` (`3.6 m`) |
| `cd android && ./gradlew :app:assembleDebug :app:lintDebug :app:testDebugUnitTest :app:compileDebugAndroidTestKotlin` | `BUILD SUCCESSFUL` (`lint`, unit testlar va `androidTest` kompilatsiyasi toza; wireless telefon ulanmagan) | `20 s` (`19 s` Gradle) |

- **Playwright E2E ichidagi real MediaPipe / brauzer o‘lchovlari (2026-11-26 run):**
  - `MediaPipe CDC sample` (`exercise.spec.ts`): **`11 753 ms`**, `109` kadr, ishonch `0.857`, eng kichik burchak `89.8°`, **`2` to‘liq, `0` chala**.
  - `MediaPipe empty scene`: **`4 052 ms`**, `6` GET so‘rov, media yuklashsiz.
  - `Browser judge journey` (`rehabilitation.spec.ts`): **`25 217 ms`** (avtomatlashtirilgan sintetik demo).
- **`/tg` Mini App `360×800` Light va Dark Visual QA (Chromium + mock `window.Telegram.WebApp`):**
  - Barcha 4 bo‘limda (`Bugun`, `Mashq`, `Hisobot`, `Maxfiylik`) ham Light (`rgb(255, 255, 255)` / `rgb(0, 0, 0)`), ham Dark (`rgb(10, 10, 11)` / `rgb(255, 255, 255)`) rejimlarda `scrollWidth === clientWidth === 360` (`0` gorizontal overflow), `0` konsol xatosi va `0` `>=400` tarmoq xatosi tasdiqlandi.
- **Ochiq qolgan real-qurilma o‘lchovlari:** real Telegram ilovasida jonli preview webhook sinovi va Android ilovada interaktiv Story 1 / Story 2 UI sinovi qurilma sinovi qayta yoqilganda bajariladi (`Full` vs `Heavy` yozilgan klip o‘lchovi quyida qo‘shildi).

### Jismoniy Samsung SM-S928B (`Android 17`) va Jonli `shifohalqa-final.vercel.app` Tekshiruvi (2026-11-27)

2026-11-27 (MYT) · wireless ADB orqali ulangan real **Samsung Galaxy S24 Ultra (`SM_S928B`, Android 17)** qurilmasida `ExerciseRecordedVideoTest` instrumentatsiya to‘plami hamda Vercel Production (`https://shifohalqa-final.vercel.app`, `SHIFO_ENV_ID=final-preview`, Supabase `byswnhfcqxjvnallggxj`) jonli HTTP tekshiruvi:

- **Android `ExerciseRecordedVideoTest` (`adb shell am instrument -w -e class uz.shifohalqa.android.ExerciseRecordedVideoTest uz.shifohalqa.android.demo.test/androidx.test.runner.AndroidJUnitRunner` → `OK (2 tests)`, jami `34.621 s`):**
  - **`PoseModelMode.Full` (8,8 s ommaviy CDC klipi):** **`16 549 ms`**, `88` tahlil qilingan kadr, **`2` to‘liq / `0` chala** takror, eng kichik burchak **`88.2°`** (sikllar: `88.20°` va `90.32°`), ishonch **`0.930`**, o‘rtacha sikl **`2.94 s`**, gavda egilishi maks **`20.3°`**.
  - **`PoseModelMode.Heavy` (xuddi o‘sha klip):** **`17 940 ms`**, `88` tahlil qilingan kadr, **`2` to‘liq / `0` chala** takror, eng kichik burchak **`93.1°`** (sikllar: `95.51°` va `93.12°`), ishonch **`0.946`**, o‘rtacha sikl **`3.25 s`**, gavda egilishi maks **`22.9°`**.
- **Jonli Vercel (`https://shifohalqa-final.vercel.app`) & Railway HTTP smoke:** `GET /` (`200`), `GET /tg` (`200`), `GET /api/auth/session` (`200`), `POST /api/telegram/auth` (demo) → `tgm1` scoped Bearer token bilan `GET /api/clinical/view` (`200`), `POST /api/mobile/v1/login` (`anvar@demo.shifohalqa.uz`) → `GET /api/mobile/v1/today` (`200`, `isDemo=false`, ichki shifokor qaydlari sizdirilmadi), Railway `https://telegram-worker-production-9a286c7e.up.railway.app/healthz` (`{"ok": true}`), `@muhyo_uzhackbot` webhook (`pending: 0, err: None`), muzlatilgan `https://shifohalqa.vercel.app` (`200`).
- **To‘xtatib turilgan / tashqi qolgan qadamlar:** telefonda interaktiv Story 1 / Story 2 UI yurishi (egasi so‘roviga ko‘ra vaqtincha to‘xtatildi), Railway bot muhitida `TELEGRAM_BOT_SERVICE_SECRET` + `TELEGRAM_API_BASE_URL` ni yangilash va real Telegram mijozida jonli tugma bosish sinovi.

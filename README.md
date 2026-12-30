# SmartBoard 0.5

Ustoz yozadi va gapiradi. O‘quvchilar havoladan kirib tinglashadi, ustoz qabulni ochganda o‘z ismi bilan savol berishadi. Doska va ovoz shu server orqali tarqaladi. Kamera yoqilsa faqat ustozning o‘ziga ko‘rinadi, uzatilmaydi. SmartBoard ekran tasvirini olmaydi. Dars xohishga ko‘ra yozib olinadi: video emas, ovoz va doska harakatlari saqlanadi.

## Planshetda yozish

- Pastdagi **Stilus** tugmasini bosing. **Faqat stilus** dastlab yoqilgan. Barmoq siyoh qoldirmaydi. Sichqoncha kompyuterda ishlayveradi. **Barmoq ham** rejimi oddiy sensorli qalam bilan yozishga yordam beradi. Bunday qalamni brauzer barmoq sifatida ko‘rishi mumkin.
- **Odatiy** himoyada bitta barmoq varaqlarni suradi. **Kuchli** himoyada bir barmoq oddiy varaqni surmaydi. Kaftni qo‘yib yozadiganlar uchun shu rejimni tavsiya qilamiz. Ikkala rejimda ham stilus sahifaga tegsa, barmoq bilan harakat to‘xtaydi. Sozlamalar qurilmada eslab qolinadi. Brauzer katta tegish maydonini uzatsa, kaftga o‘xshash tegishlar qo‘shimcha ravishda filtrlanadi.
- Sahifani ikki barmoq bilan kerakli joydan 1–5 marta kattalashtiring, suring yoki kichraytiring. Foiz tugmasi asl o‘lchamga qaytaradi. Xohlasangiz ikki barmoq bilan qisqa tegib oxirgi amalni bekor qilishni yoqing. 3D jism ustidan boshlangan harakat o‘sha jismni boshqaradi. Varaqni kattalashtirishni jism tashqarisidan boshlang.
- Sinov maydonida yozing. Stilus bosimi brauzer uzatgan ma’lumotga bog‘liq. Qiymat doim 50% bo‘lsa, qurilma yoki brauzer bosimni bermayotgan bo‘lishi mumkin. Chiziq qalinligiga ta’sirini beshta darajadan biriga sozlang. Bosim erkin qalamda ishlaydi. Marker va avtomatik tekislangan shakllar bir xil qalinlikda qoladi.
- Doskada 1–2 soniya uzluksiz chizing, keyin **Stilus** oynasini oching. Oxirgi uzun chiziq paytida sekundiga nechta kadrda qalam izi yangilangani chiqadi. Natija ekran, brauzer, stilus va yuklamaga bog‘liq. 60 va 120 kadr/s maqsadlari har bir qurilmada kafolatlanmaydi.
- Harakat vaqtida vaqtinchalik Canvas qatlamiga faqat yangi nuqtalar chiziladi. Stilus ko‘tarilganda SVG vektor saqlanadi. Bosim qiymatlari ham o‘quvchi tomonga boradi va chiziq shakli PDF eksportida saqlanadi.

## Yozish asboblari

- **Qalinlik:** paneldagi uchta nuqta qalam, marker va o‘chirg‘ich uchun alohida eslab qolinadi. Aniq qiymat ⋯ menyusida.
- **Kattalashtirib yozish:** PDF yoki rasmni ikki barmoq bilan 5 martagacha kattalashtiring. Yangi chiziq ekranda bir xil qalinlikda chiqadi, ya’ni betga nisbatan ingichkaroq bo‘ladi va mayda yozish mumkin. Oldingi yozuvlar bet bilan birga kattalashadi. ⋯ menyusidagi belgi bilan o‘chirish mumkin.
- **O‘chirg‘ich:** «Qisman o‘chirish» faqat tegilgan joyni, «Butun chiziq» chiziqning hammasini oladi. Stilusning yon tugmasi yoki orqa uchi ham o‘chiradi, agar brauzer uni uzatsa.
- **Belgilash (lasso):** yozuvni o‘rab chizing yoki ustiga teging. Keyin suring, burchagidan kattalashtiring, rang tugmasi bilan rangini almashtiring, ko‘paytiring, nusxalab boshqa betga qo‘ying yoki o‘chiring. 3D jismlar va PDF foni belgilanmaydi.
- **Geometriya** (shakllar tugmasi): kesma, to‘rtburchak, uchburchak va aylana tutash yoki punktir chiziladi. **Sirkul** markazdan tortib aylana chizadi. **Nuqta** har tegishda A, B, C … qo‘yadi; nuqtaga qayta tegilsa harfi boshqa tomonga o‘tadi. **Burchak** uchta tegishda (uchi, ikki tomoni) yoy va gradusni chizadi, 90° to‘g‘ri burchak belgisi bo‘ladi; gradusni yozmaslik ham mumkin. Kesma, sirkul va burchak yaqindagi nuqta va uchlarga yopishadi.
- **Lazer:** qalinlik va rang qalamniki turgan qatorda tanlanadi. Yorqin nur dumidan ingichkalashib so‘nadi, bosib turilsa joyida yonib turadi. O‘quvchilar xuddi shu nurni ko‘radi, u daftarda qolmaydi.
- **Uchidan surish:** «Belgilash» asbobida har bir shakl uchida tutqich chiqadi. Uchburchak, to‘rtburchak va kesma uchi, aylana radiusi suriladi; umumiy uchli tomonlar va belgilar birga yuradi, burchaklar qiymati shu paytda ko‘rinadi.
- **Aqlli burchaklar:** kesishgan joy va chiziq ustidagi nuqta ham uch hisoblanadi, chizishda ular yopishadi. «Belgilash»da uchga yoki kesishmaga tegilsa hamma burchaklar doskada qoladi (yana tegilsa ketadi), surilganda qiymati yangilanadi. Yozilgan gradusga tegilsa: x, ?, faqat yoy. Surganda chiziq ustidagi nuqta o‘z o‘rnida qoladi, balandlik 90° da, kesishma kesishmada qoladi. Qo‘shni burchaklar yig‘indisi 180°, uchburchakniki 180° bo‘lib yaxlitlanadi.
- Tayyor shakllar xossasini saqlaydi: teng yonli, teng tomonli, to‘g‘ri burchakli uchburchak, kvadrat, to‘g‘ri to‘rtburchak, parallelogramm, romb, trapetsiya; teng tomonlar va 90° belgisi o‘zi qo‘yiladi. O‘rta chiziq, ichki va tashqi chizilgan aylana ham bor.
- **Ildiz:** qalam bilan ildiz belgisini (tomi bilan) chizib, bir lahza ushlab turing: u tekis chiziladi. Tomidan davom etib chiziq torting yoki **Belgilash**da uchidan suring, tom uzayadi.
- **Integral:** integral belgisini chizib ushlab turing. **Belgilash**da pastki uchidan surib balandligini o‘zgartiring, chegaralarini qalam bilan yozing. Tekshiruvi: `node snap_test.js`.
- **Qavslar ( ) [ ] { }, yig‘indi Σ, strelka:** bir chiziqda chizib ushlab turing. Strelkani o‘qdan boshlab, uchidan qaytib chizing. Qavsni pastki uchidan cho‘zsa bo‘ladi.
- **Son o‘qi:** torting. O‘qqa tegish — nuqta (to‘la, bo‘sh, o‘chadi), ustiga — oraliq ishorasi (+, −), nuqta ostiga — soni, oraliq ostiga — shtrix.
- **Birlik aylana:** markazdan torting, nuqtani suring: burchak, radian, sin va cos o‘zi chiqadi.
- **Grafikda:** `y =` ustiga bosib tengsizlik (>, <, ≥, ≤) tanlang — soha bo‘yaladi. **∫ Yuza** — egri chiziq ostidagi yoki ikki chiziq orasidagi yuza, qiymati bilan. **Jadval** — qiymatlar jadvali.
- **Sektor, yoy:** markazdan torting, uchlarini suring; markaziy burchak yoziladi.
- **Muntazam ko‘pburchak:** markazdan torting; ichiga tegsangiz tomonlar soni ortadi (3–12).
- **Diagramma:** joyini torting, `A=5; B=8; C=3` deb yozing. Ustunli va doiraviy; o‘rtacha va mediana.
- Fazo chizmalari (3D → “Tekislik va chiziq”): perpendikulyar va og‘ma, uch perpendikulyar, tekislikni kesuvchi chiziq, ikki yoqli burchak, kesishuvchi va parallel tekisliklar, ayqash chiziqlar, koordinata o‘qlari.
- **Yasashlar xossasi bilan** (shakllar oynasida): **mediana** (teng yarmlarga bir xil chiziqchalar), **bissektrisa** (teng yoylar), **balandlik** (90° belgisi, o‘tmas burchakda asos davomi punktir), **parallel** (bir xil yo‘nalish belgisi), **urinma** (aylanaga tegilsa shu nuqtada, tashqaridagi nuqtaga tegilsa ikkalasi, teng kesmalar belgisi bilan), **tomon uzunligi** (katakda, x yoki ?). Uchlar surilganda xossa saqlanadi.
- **Chiziq turi** (shakllar oynasining pastida): tutash, punktir, shtrix-punktir; kesma, nur, vektor, ikki tomonli strelka.
- **3D cho‘zish:** jism tanlanganda «Cho‘zish» tugmasi yoqlarda tutqich chiqaradi: balandlik, radius yoki eni va chuqurligi o‘zgaradi, mos burchak ko‘rsatiladi. Muntazam ko‘pyoqlar va shar cho‘zilmaydi.
- **Belgilar va yasashlar:** **teng tomonlar** (tomonga tegish: 1, 2, 3 chiziqcha), **perpendikulyar** (asos tomon, keyin nuqta: balandlik va to‘g‘ri burchak belgisi), **parallel** (asos tomon, keyin nuqtadan tortish).
- **Chizg‘ich va transportir:** shakllar ichidan qo‘yiladi, tanasidan suriladi, to‘q sariq tutqichdan buriladi va uzaytiriladi, ✕ bilan yig‘iladi. Qalam chizg‘ich chetidan to‘g‘ri yuradi. Daftar va PDFga tushmaydi.
- **↶ va ↷** har bir bet uchun alohida ishlaydi, boshqa betga o‘tib qaytsangiz ham saqlanadi. Sahifa yangilansa tarix tozalanadi.
- Klaviatura: Ctrl+Z, Ctrl+Y, Ctrl+C, Ctrl+V, Ctrl+D, Delete, Esc.

## Kitobdan misol yechish

1. PDF kitobni qo‘shing, paneldan metka asbobini tanlab, misol raqami yoniga bosing.
2. Yechim oynasi ochiladi. Uni sarlavhasidan suring, o‘ng, pastki chetidan yoki burchagidan o‘lchamini o‘zgartiring. Barcha asboblar ichida ham ishlaydi. Pastga yozgan sari varaq uzayadi.
3. Oyna ochiq turganda kitobning o‘ziga ham yozsa bo‘ladi: qaysi biriga tegsangiz, o‘sha faol bo‘ladi.
4. Yopilganda faqat metka qoladi. Bosilsa yechim yana ochiladi, surilsa metka ko‘chadi.

Har yechim alohida saqlanadi va yuklanadi. PDF eksportiga yechimlar kirmaydi.

## 3D jismlar

Jismni tanlab, **Xossalar**ni bosing:

- **Ko‘rinish:** burchakdan, old, yon, tepa. Barmoq bilan istalgan tomonga burasa ham bo‘ladi.
- **Yoyilma:** «Yoyish» jismni harakat bilan ochadi, surgich istalgan holatda to‘xtatadi. Shar aniq yoyilmaydi, u 12 bo‘lakda taxminiy ko‘rsatiladi. Ellipsoid yoyilmaydi.
- **Chizmalar:** harflar, yoq va ichki diagonallar (bitta, hammasi), balandlik, apofema, yasovchi, radius, o‘q, diagonal va parallel kesimlar, ichki va tashqi chizilgan shar. Jismga mos kelmaydigani ro‘yxatda chiqmaydi.
- **Nuqtalarni ulash:** uch, qirra o‘rtasi, yoq markazidan istalgan ikkitasi kesma bilan ulanadi. **Uch nuqtadan kesim** ko‘pyoq kesimini o‘zi hisoblaydi.

O‘quvchilar buning hammasini jonli ko‘radi. Geometriya `web/solids.js` da, tekshiruvi: `node solids_test.js`.

**O‘quvchilarga havola** (⋯ menyusi): `/b/...` manzili daftarni faqat o‘qish uchun ochadi, metka bosilsa yechim chiqadi. Havolani bilgan har kim ko‘radi. U ustoz obunasi faol paytda ishlaydi va istalgan vaqtda o‘chiriladi. PostgreSQL va Telegram kirishi kerak.

**Boshqa asboblar:** rasm ochiq betga qo‘yiladi (paneldagi tugma yoki Ctrl+V) va lasso bilan suriladi. «T» matn yozadi. Varaq turi ⋯ menyusida. Bet 8 martagacha kattalashadi, PDF matni aslidan qayta chiziladi. Skaner qilingan kitobda tiniqlik skanerga bog‘liq. Bu versiyadan oldin qo‘shilgan PDF’ni tiniqlashishi uchun qayta qo‘shing.

## Internet uzilsa

Ochiq doskada yozishni davom ettiring. Yozuvlar va hujjatlar shu brauzerning IndexedDB xotirasida saqlanadi. HTTPS yoki localhost manzilida ilova birinchi muvaffaqiyatli yuklanganda ustoz oynasining fayllari Service Worker orqali keshlanadi. Brauzer keshni tozalasa yoki maxfiy rejimda bo‘lsangiz, oflayn qayta ochish ishlamasligi mumkin. Aloqa tiklanganda jonli xona faol bo‘lsa, joriy sahifa o‘quvchilarga qayta jo‘natiladi. Uzilish paytidagi ovoz va kamera yozib olinmaydi. HTML demo internetdan mustaqil ishlaydi. Jonli dars uchun serverli versiyani ishga tushiring.

## 3D geometriya

1. Yuqori paneldan **3D** ni bosing. Oltita bo‘limda jami 34 xil jism bor. Kub, ikki turdagi parallelepiped, 3, 4, 5, 6, 8, 10 va 12 burchakli prizma, piramida hamda kesik piramida, silindr, konus, kesik konus, shar, yarim shar, ellipsoid va muntazam ko‘pyoqlarni tanlash mumkin. Asosiy bo‘lim ko‘p ishlatiladiganlarini bir joyda ko‘rsatadi.
2. Jism varaqda paydo bo‘ladi. Uni bir barmoq, stilus yoki sichqoncha bilan burang. Ikki barmoq, +/− yoki tanlangan jism ustidagi sichqoncha g‘ildiragi bilan o‘lchamini o‘zgartiring. **Surish** bilan joyini o‘zgartirib, **Burish** bilan aylantiring. ▶ avtomatik aylantiradi. Punktir belgisi yashirin qirralarni, rangli doira jism rangini boshqaradi. Aylanma strelka dastlabki burchakni qaytaradi.
3. **Tayyor** tugmasi tahrirlashni tugatadi. Jismga qayta tegib uni tanlang. Bir varaqqa bir nechta jism qo‘shish mumkin. Doskadagi yozuvlar jism bilan birga aylanmaydi. Jism ustidan sichqoncha bilan chizishni boshlash uchun Shift tugmasini tuting. PDFga joriy ko‘rinish vektor chizma sifatida kiradi.
4. **Kubni avtomatik tanish** uchun ikkita taxminan teng kvadratni bir-biridan biroz yuqoriga va yon tomonga siljitib chizing. To‘rtta mos uchni ulang. Qalamni ko‘tarib, taxminan 0,6 soniya kuting. Oddiy namunani **3D → Qanday chiziladi?** orqali ko‘ring. Bu tajriba funksiyasi faqat kubni aniqlaydi. 12 qirrali eskiz yoki 9 ko‘rinadigan qirrali tasvir kerak. Uchlari juda uzoq tushsa yoki nisbatlar farqlansa tanimasligi mumkin. Xato tanisa ↶ tugmasini bosing. 3D menyusidagi belgi bilan tanishni o‘chirish mumkin.
5. Three.js jism va uning burilishini hisoblaydi. Brauzer ko‘rinadigan yuzalarni va qirralarni SVGda chizadi. Shu sababli ichki 34 jism uchun WebGL talab qilinmaydi. Ustoz harakatlantirganida tarmoqdan holat koordinatalari o‘tadi. Aloqa sekinlashsa oraliq holatlar tashlab ketilishi mumkin. Harakat oxirida jismning to‘liq parametrlari jo‘natiladi. O‘quvchi sahifasida tahrirlash paneli yo‘q.

## Tik daftar va telefon ekrani

- PDF ochilgach barcha varaqlar bir-birining tagida turadi. Barmoq bilan tepaga yoki pastga suring, kompyuterda g‘ildirak yoki trekpaddan foydalaning. Tez o‘tish uchun strelkalar va «Daftar» saqlangan. Har bir varaqning yozuvlari o‘sha varaqqa birikadi.
- Ustozdagi ko‘z belgisi o‘quvchi ko‘rinishini ochadi. Qaytish uchun ekranga teging yoki Esc bosing. Ustozning yuqori va pastki panellari, bet raqamlari va ishtirokchilar ro‘yxati tinglovchining dars ekranida ko‘rinmaydi.
- Telefon faol betga ergashadi. Ustoz bir necha betdan tez o‘tsa, aylantirish to‘xtagach markazdagi bet uzatiladi. Varaq ekranga sig‘sa u to‘liq ko‘rinadi. Sig‘masa ustoz ko‘rayotgan qismga moslanadi. Tik telefonda alohida kamera varaq ostida, yon holatda o‘ngda turadi.
- O‘quvchi doskaga ikki marta tegib tasvirni o‘zida ikki karra kattalashtiradi. Kattalashtirilgan tasvirni surish mumkin. Yana ikki marta tegsa asl holatga qaytadi. Yangi bet ochilganda telefon kattalashtirishi tiklanadi.
- **Savollar** orqali savol yozing. Qoralama shu oynada saqlanadi. **Belgilash**ni bosib, doskadagi kerakli joyga teging. Ustoz qabulni ochganda **Yuborish**ni bosing yoki **Menda ham shu savol** orqali boshqalarga qo‘shiling. Har ikkisi ham limitdan bittasini ishlatadi.

## Bir kompyuterda sinash

Python 3.12 va yangilangan Chrome yoki Edge bilan sinang. Birinchi o‘rnatishda internet kerak. Windows PowerShell orqali arxivdan ochilgan SmartBoard papkasida bajaring.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

Ubuntu uchun quyidagi buyruqlarni ishlating.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

1. Ustoz oynasida http://127.0.0.1:8020 ni oching. Ustozning boshqa darsi shu brauzerda ochiq turmasin.
2. **Jonli dars** tugmasini bosib, o‘quvchi havolasini boshqa oynada oching. Ism yozing. Bu manzil faqat shu kompyuterda ishlaydi.
3. Ustoz mikrofonini yoqing. Aks-sado chiqmasligi uchun quloqchin taqing. O‘quvchilar mikrofon va kamera ruxsatini bermaydi.
4. Bir chiziqda shakl chizib, uchida yarim soniya ushlab turing. Taxminiy tekislashni menyudan o‘chirish mumkin. Aniq shakllar uchun alohida tugmalar bor. O‘chirg‘ich tushgan chiziqni butunlay olib tashlaydi.
5. Fayl qo‘shish tugmasi bitta yoki bir nechta faylni ochadi. Uch nuqtali menyudan stilus, katak va qalam qalinligini sozlang. **Daftar → PDF saqlash** orqali barcha betlarni bitta faylga oling.
6. **Savollar** panelida muddat va har bir o‘quvchi uchun limitni tanlab, **Savol qabulini ochish**ni bosing. Dastlab qabul yopiq. Vaqt tugaganda yoki ustoz uzilganda qabul yopiladi. Savollarda kirishda yozilgan ism ko‘rinadi. Limit bir darsdagi brauzer oynasi uchun amal qiladi.
7. Qabul yopilgach, **Javob berish** yoki **Doskada ochish**ni bosing. Savolni hamma ko‘radi. **Javob berildi**dan so‘ng avvalgi betga qaytasiz. Savol egalari tushunganini bildirishi mumkin. **Tushunarlimi?** esa butun sinfga 10 soniyalik so‘rov yuboradi. **Tugatish** barchani chiqaradi.

## Haqiqiy planshet va telefonlar

### Shu Wi-Fi tarmog‘ida, domensiz

Windows’da `web-sinov.bat` ni ikki marta bosing. U kutubxonalarni o‘rnatadi, HTTPS serverni ochadi, manzil va ustoz kodini ko‘rsatadi. Ustoz planshetda shu manzilni ochib, kodni kiritadi, o‘quvchilar taklif havolasi orqali kiradi.

- Windows Firewall so‘rasa, faqat xususiy (Private) tarmoqqa ruxsat bering.
- Sertifikat o‘zimizniki, shuning uchun brauzer birinchi safar ogohlantiradi. Bu rejimda internetsiz qayta ochilish va ilova sifatida o‘rnatish ishlamasligi mumkin.
- Ustoz ham, taklif havolasi ham chiqqan manzildan ochilsin. `127.0.0.1` dan olingan havola boshqa qurilmada ochilmaydi.
- Boshqa shahardagi o‘quvchilar kira olmaydi. Buning uchun quyidagi domenli usul kerak.

### Internet orqali

Boshqa qurilmalar uchun domen, HTTPS va WebSocket proksisi kerak. Ustoz kodini BOARD_PIN muhit o‘zgaruvchisida belgilang. Bu kod faqat yangi xona ochishni cheklaydi. O‘quvchi havolasini olgan har kim istalgan ism bilan kira oladi. Pullik xizmat uchun pastdagi «Ustoz hisoblari, Telegram bot va obuna» bo‘limiga qarang.

Bitta manzildan 10 daqiqada 20 tagacha xona ochiladi, ustoz kodini 10 marta xato kiritish mumkin. Bir maktabda ustozlar ko‘p bo‘lsa, ROOMS_PER_IP qiymatini oshiring. `/health` manzili server ishlayotganini bildiradi. Jurnal terminalga chiqadi, unda ism, xabar va kalitlar yo‘q.

Bitta serverda app.py ni bitta jarayon sifatida ishlating. Caddy orqali namunaviy sozlama quyida. Manzilni o‘z domeningizga almashtiring.

```text
doska.example.com {
    reverse_proxy 127.0.0.1:8020
}
```

Ustoz ham domen orqali kirishi kerak. Proxy asl Host sarlavhasini saqlashi zarur. Tashqi darsdan avval mobil internetda ovozni tekshiring. Chrome yoki Edge tavsiya etiladi. iPad/Safari sinovdan o‘tmagan. Ovoz uchun AudioEncoder yoki AudioDecoder orqali Opus qo‘llovi zarur. Telefon ekranini ochiq tuting.


## Ustoz hisoblari, Telegram bot va obuna

DATABASE_URL berilmasa hisoblar o‘chiq, SmartBoard avvalgidek BOARD_PIN bilan ishlaydi. Berilsa, jonli dars ochish uchun ustoz hisobi va faol obuna kerak bo‘ladi, BOARD_PIN ishlatilmaydi. O‘quvchiga hisob kerak emas. Doskaning o‘zi hisobsiz ham ishlaydi.

Ustoz Telegram ID bo‘yicha taniladi. Telefon raqam va parol so‘ralmaydi. Bitta Telegram hisobiga sinov muddati bir marta beriladi.

1. Telegramda @BotFather orqali bot oching va tokenni oling. Tokenni hech kimga bermang va Gitga qo‘shmang.
2. Bo‘sh PostgreSQL bazasi va foydalanuvchi yarating. Jadvallarni server o‘zi yaratadi.
3. Serverni ishga tushiring. Bot shu jarayon ichida ishlaydi, unga ochiq manzil shart emas. Bitta token bilan bir vaqtda faqat bitta server ishlasin.

```powershell
$env:DATABASE_URL = "postgresql://smartboard:PAROL@127.0.0.1:5432/smartboard"
$env:TELEGRAM_BOT_TOKEN = "BotFather bergan token"
.\.venv\Scripts\python.exe app.py
```

Kirishda SmartBoard ikki xonali raqam ko‘rsatadi. Ustoz botda shu raqamni tanlaydi. PUBLIC_URL berilsa, bot doskani Telegram ichida ham ochadi va ustoz o‘zi kirgan bo‘ladi. Mikrofon va kamera Telegram ichida ishlamasligi mumkin, jonli darsni brauzerda oching.

| O‘zgaruvchi | Vazifasi | Odatda |
|---|---|---|
| PUBLIC_URL | Botdagi tugmalar uchun https manzil | bo‘sh |
| TRIAL_DAYS | Yangi hisob uchun bepul kunlar | 14 |
| SUPPORT_CONTACT | Hisob oynasi va botda ko‘rinadigan aloqa | bo‘sh |
| DATA_DIR | Dars va daftar fayllari papkasi | data |
| QUOTA_MB | Bitta ustoz uchun serverdagi joy | 1024 |
| MAX_ROOMS | Bir vaqtdagi darslar soni | 100 |

To‘lov tizimi hali ulanmagan. Obunani Telegram ID yoki username bo‘yicha qo‘lda uzaytirasiz. Ustoz ID raqamini botga /start yozib biladi.

```text
python manage.py list
python manage.py grant 123456789 30 "Naqd to‘lov"
python manage.py grant @username 30
```

Bitta hisobda bir vaqtda bitta dars bo‘ladi. Boshqa qurilmada ochilsa, ustoz darsni o‘sha yerda davom ettirishi yoki yangisini boshlashi mumkin.

Internetga joylash: `deploy/README.md`. Ustozlar uchun Android ilova: `android/README.md`.

## Daftarlar serverda

- Kirgan ustozning daftari bir necha soniyada serverga saqlanadi. Jonli dars paytida ovozga xalaqit bermaslik uchun daqiqada bir marta. Faqat o‘zgargan betlar yuboriladi. Asosiy nusxa qurilmada, shuning uchun internetsiz ham yozish mumkin.
- **⋯ → Daftarlarim** orqali daftarlarni boshqa qurilmada oching, nomini o‘zgartiring yoki o‘chiring. O‘chirilgan daftar tiklanmaydi.
- Bitta daftar ikki qurilmada alohida o‘zgartirilsa, hech biri yo‘qolmaydi. Ikkinchisi «(nusxa)» nomi bilan saqlanadi.
- Obuna tugasa, serverdagi daftarlarni ochish va o‘chirish mumkin, yangi o‘zgarishlar faqat qurilmada qoladi.
- Zaxira nusxa uchun bazani (`pg_dump`) va DATA_DIR papkasini birga saqlang.

## Darsga qaytish va to‘lgan bet

- Ustoz oynani yopib qo‘ysa, shu brauzerda SmartBoardni qayta ochib **Darsga qaytish** tugmasini bosadi. O‘quvchilar xonada kutib turadi. O‘quvchisiz bo‘sh xona ustoz chiqqach 1 soat saqlanadi. PostgreSQL ulangan bo‘lsa, server qayta ishga tushganda ham dars o‘zi tiklanadi. Savollar va so‘rovlar tarixi server qayta ishga tushganda tiklanmaydi. Bazasiz rejimda xona yo‘qoladi.
- Bir betdagi yozuvlar taxminan 6 MB dan oshsa, dars uzilmaydi. Yangi chiziqlar ustoz daftarida qoladi, lekin o‘quvchilarga ko‘rinmaydi va ogohlantirish chiqadi. Yangi varaq oching.

## Darsni yozib olish

- Dars paytida **Yozib olish**ni bosing. Yana bossangiz yoki dars tugasa, yozuv yopiladi va havolasi chiqadi. Keyin **Sozlamalar → Yozib olingan darslar**dan topasiz.
- Ustozning ovozi va o‘quvchilarga ko‘ringan doska yoziladi. Kamera, savollar va o‘quvchilarning ismi yozilmaydi. O‘quvchilarga yozib olish boshlangani haqida xabar chiqadi.
- O‘quvchi `/r/...` havolasida darsni ko‘radi: to‘xtatadi, kerakli joyga o‘tadi, 2 baravargacha tezlatadi. **Havolani olgan har kim yozuvni ocha oladi.** Yozuv o‘chirilsa havola ham ishlamaydi.
- Bir soatlik ovoz taxminan 11 MB. Chizma va fayllar alohida qo‘shiladi. Bitta ustozga joy `RECORD_MB` bilan belgilanadi, odatda 2048. Joy tugasa yozish to‘xtaydi, dars davom etadi.
- Ustoz uzilib qaytsa, yozuv davom etadi, kutish vaqti yozilmaydi. Server birdan o‘chsa, oxirgi bir necha soniya yo‘qoladi va qaytgach yangi yozuv boshlanadi.
- Fayllar `DATA_DIR/records` papkasida. Hisobsiz rejimda ro‘yxat kaliti dars o‘tilgan brauzerda turadi, brauzer xotirasi tozalansa ro‘yxat yo‘qoladi.
- Ijro uchun Ogg Opus kerak: Chrome, Edge, Firefox yoki yangi Safari. iPhone va iPad’da sinalmagan.

### MP4 yuklab olish

Yozuvlar ro‘yxatidagi yuklab olish belgisi yangi oyna ochadi. Video shu qurilmaning o‘zida yasaladi (1920×1080, 30 fps gacha, H.264 va AAC 48 kbit/s), serverga yuk tushmaydi va ekran yozib olinmaydi. Oxirida **Saqlash**ni bosing. Kompyuterda Chrome yoki Edge kerak. GLB modellar videoga tushmaydi.

### Funksiya grafigi

Asboblar qatoridagi grafik tugmasi betga kichik grafik oynasini qo‘yadi, uni yechim oynasi ichiga va PDF bet ustiga ham qo‘yish mumkin. Chap yuqori burchagidagi tutqichdan tortib suriladi; tutqichga tegilsa sozlamalar va klaviatura bitta oynada ochiladi. Tanlangan grafikni istalgan joyidan surish, sariq burchagidan kattalashtirish mumkin. Yechim kabi kichik belgiga yig‘ib qo‘yiladi va tegilsa qayta ochiladi. `x^2 - 4x + 3`, `kx + b`, `sin 2x`, `|x - 1|`, `sqrt x`, `1/x` kabi formulalar yozilgan zahoti chiziladi, bitta oynada to‘rttagacha. Harflar uchun surgich chiqadi, ildizlar, uchlar va kesishish nuqtalari ko‘rsatiladi. Ustiga qalam bilan yozish mumkin. Lasso bilan nusxalanadi va o‘chiriladi. Formula qatori ochilganda tizim klaviaturasi o‘rniga pastda matematik klaviatura chiqadi (`arcsin`, `arcctg`, `sec`, `log_2(x)`, `root_3(x)` ham bor), **Qoidalar** tugmasida yozish qoidalari. Aylana va `x = 3` kabi tenglamalar hozircha yo‘q.

### Videoga olish rejimi

Ustoz qurilmaning o‘z ekran yozgichidan foydalansa, pastki paneldagi **Videoga** tugmasini bosadi. Savollar matni, o‘quvchilar ismi va bildirishnomalar ekranda ko‘rinmaydi, faqat savollar soni qoladi. Qayta bosilsa hammasi ko‘rinadi, o‘qishdan oldin ekran yozgichni to‘xtatib turing. Sukut bo‘yicha o‘chiq. SmartBoard o‘zi ekranni yozmaydi.

## Hujjatlar va yozuvlar

- **Daftar → Fayl qo‘shish** orqali PDF, PNG, JPG, WebP va GLB tanlang. Birinchi import boshlang‘ich bo‘sh bet o‘rnini oladi. Keyingi fayllar oxiriga yoki tanlangan betdan oldin yoki keyin tushadi. Daftardagi varaqlarni tanlab strelkalar bilan siljiting. Sichqoncha bilan sudrash ham mumkin. «Nusxa» betni yozuvlari bilan ko‘paytiradi. «Ochish» betga o‘tadi.
- Hisobga kirilmagan bo‘lsa, daftar faqat qurilma brauzerining IndexedDB xotirasida qoladi. Har bir manzilda bitta joriy daftar bor. Bir vaqtda ikkita ustoz oynasida tahrirlamang. Yangi daftar ochishdan oldin kerakli materialni PDF saqlang. Brauzer xotirasi tozalansa nusxa o‘chadi.
- PDFning har bir beti alohida fon sifatida saqlanadi. Yangi importda PNG hajmi 1600 KiB gacha bo‘lsa, ranglarni saqlash uchun PNG ishlatiladi. Kattaroq fonlar trafikni kamaytirish uchun JPEG formatiga o‘tkaziladi. Eski daftarlar avvalgi formatda qoladi. Uzun tomoni 2400 piksel. Rasmlar uchun chegara 2600 piksel, shaffof fon oq bo‘ladi. Matn qidiruvi, havola va formalar saqlanmaydi. Qalam izlari vektor bo‘lib qoladi. Parolli PDF uchun avval parolsiz nusxa tayyorlang. Ayrim maxsus shriftlar va siqish turlari to‘liq ochilmasligi mumkin.
- 100% tugmasi asl ko‘rinishga qaytaradi. Kattalashtirgach, to‘rt yo‘nalishli tugma bilan bet bo‘ylab yuring. O‘quvchilar shu joyni ko‘rishadi. Betning to‘liq ko‘rinishi eksport qilinadi.
- WebGL 2 uchun model va teksturalari ichida joylashgan oddiy GLB ishlating. Draco, KTX2, Meshopt, tashqi fayllar va animatsiya ijrosi qo‘shilmagan. «3D aylantirish» faol bo‘lsa modelni sudrang. Yozish uchun qalamni tanlang. Chizmalar betga birikadi. Model aylansa, chizmalar o‘z joyida qoladi. PDFga joriy rakurs tushadi. Juda katta geometriyani planshet uchun avval yengillashtiring.

## Kamera va sust internet

1. **Kamera → Doska ustida** rejimida dumaloq yoki to‘rtburchakni tanlang. O‘lchamni sozlang. Yoqilgach kamera oynasini bevosita kerakli joyga suring.
2. **Kamera → O‘ng panelda** rejimida kamera varaqdan tashqarida turadi. Panel enini 19–45% oralig‘ida belgilang.
3. **Kamera o‘quvchilarga uzatilmaydi.** U faqat ustoz ekranida ko‘rinadi, ekran yozgich bilan video oladiganlar uchun.
4. Jonli darsda faqat Opus ovozi (24 kbit/s, 40 ms) va JSON chizmalar yuboriladi.
5. Serverga faqat ko‘rsatilgan betning foni yoki modeli alohida HTTP orqali yuklanadi. Katta fayl birinchi ochilishda ancha trafik olishi mumkin. Model aylantirilganda faqat holati yuboriladi. Bir aktiv 30 MB gacha, xonadagi jami aktivlar 256 MB gacha. Oldin ko‘rsatilgan material xona yopilguncha havolasini olgan qatnashchiga ochiq qolishi mumkin.
6. WebSocket ulanishi uzilib qaytsa joriy bet tiklanadi. O‘tkazib yuborilgan ovozni qayta tinglash yo‘q. Mutlaq uzluksizlik kafolatlanmaydi.

## Tekshiruvlar

Server bitta jarayonda ishlaydi. Ishlayotgan mahalliy serverga nisbatan ikkinchi terminalda shu Python muhitidan quyidagilarni bajaring.

- **python load_test.py** bilan 200 ulanish, 201-ulanishni rad etish, doska, 3D burilish va audio paketlar tekshiriladi.
- **python reliability_test.py** bilan xona limiti, to‘lgan bet, noto‘g‘ri xabar va ustozning qaytishi tekshiriladi. BOARD_PIN qo‘yilgan bo‘lsa, ikkala terminalda bir xil bo‘lsin.
- **python questions_test.py** bilan savol qabuli, limit, «Menda ham shu savol», so‘rov va qayta ulanish 100 ta ulanishda tekshiriladi. Boshqa portdagi server uchun BOARD_TEST=127.0.0.1:PORT bering.
- **python records_test.py** bilan darsni yozib olish, yozuvga o‘quvchi ma’lumoti tushmasligi va uni faqat egasi o‘chira olishi tekshiriladi.
- **python account_test.py** bilan Telegram orqali kirish, obuna va bitta hisobda bitta dars qoidasi tekshiriladi. **python books_test.py** daftarlarni serverda saqlashni tekshiradi. Ikkalasi o‘z serverini va soxta Telegramni o‘zi ishga tushiradi, faqat DATABASE_URL kerak. Haqiqiy baza emas, sinov bazasini bering: books_test.py eski fayllarni tozalaydi.
- Real darsga chiqishdan oldin kamida ikkita mobil operator, planshet, tashqi kamera, 30 daqiqalik ovoz va sahifa o‘zgarishini sinash kerak. Hozirgi versiya mahalliy pilot uchun.

## Interfeys

Tugmalar, oynalar, selectlar, daftarlar va o‘quvchi sahifasi `ui/` papkasida React, TypeScript, Tailwind va Radix bilan yozilgan. Siyoh, stilus va 3D chizish `web/*.js` da oddiy JavaScript bo‘lib qoldi. Ikkalasini `web/state.js` bog‘laydi: chizish qismi holatni `ui.set` bilan yozadi, React uni o‘qiydi va tugma bosilganda chizish funksiyasini chaqiradi. Savollar `await ui.ask(...)` orqali beriladi.

`ui/` ichida biror narsa o‘zgarsa, qayta yig‘ing va `web/ui` ni ham Gitga qo‘shing:

```bash
cd ui
npm install
npm run build
```

Tayyor fayllar `web/ui` da turadi, shuning uchun serverga Node.js kerak emas. Yangi versiya chiqarganda `sw.js` dagi versiya raqamini oshiring, aks holda brauzerlarda eski interfeys qolishi mumkin.

## Kutubxonalar

Serverga Node.js kerak emas. PDF.js 5.4.624, pdf-lib 1.17.1, Three.js 0.188.0 va Mediabunny 1.66.8 (MPL-2.0, AAC kodlagichi FFmpeg’dan, LGPL-2.1) hamda litsenziyalari web/vendor ichida. 3D modulni qayta yig‘ish uchun loyiha papkasida quyidagilarni bajaring.

```bash
npm install --no-save three@0.188.0 esbuild@0.28.2
npx esbuild model-source.js --bundle --minify --format=esm --outfile=web/vendor/model.mjs
echo 'export {Output,Mp4OutputFormat,BufferTarget,CanvasSource,AudioSampleSource,AudioSample,EncodedAudioPacketSource,EncodedPacket,canEncodeVideo} from "mediabunny"; export {registerAacEncoder} from "@mediabunny/aac-encoder";' > mp4-entry.js
npm install --no-save mediabunny@1.66.8 @mediabunny/aac-encoder@1.66.8
npx esbuild mp4-entry.js --bundle --minify --format=esm --outfile=web/vendor/mediabunny.mjs
npx esbuild solids-source.js --bundle --minify --format=iife --global-name=SpaceMath --outfile=web/spacemath.js
```

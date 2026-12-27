# Lexora · Huquqiy ta’lim

## Huquqiy kutubxona

Bosh sahifadan kutubxonani oching. Hujjatlarni mavzu va turi bo‘yicha saralash, «MK 257», «19¹» yoki kalit so‘z bilan izlash mumkin. «Matn ichidan ham izlash» tanlangan toifadagi hujjatlarni yuklaydi. Katta hajmdagi matnlar bosh sahifani ochishda yuklanmaydi.

Kutubxonadagi matnlar o‘quv nusxalaridir. Lex.uz havolasi bo‘lsa, tahrir va asl jadvalni o‘sha yerda tekshiring. 39 ta Lex.uz hujjati, Mehnat, Jinoyat va Fuqarolik kodekslari (ikki qism), Notariat to‘g‘risidagi qonun va PQ-280 matni manbalardagi havolalardan olindi. Qolgan 11 ta hujjat taqdim etilgan MD yoki DOCX nusxalariga asoslanadi. Ulardagi sana hujjat sanasi. Tahrirlar avtomatik yangilanmaydi. Nashrga oid ayrim texnik izohlar chiqarib tashlangan, jadvallar matn shaklida.

`library-build.mjs` ketma-ket yettita `library-data/partN.bin` qismini birlashtiradi. Birgalikda ular gzip bilan siqilgan UTF-8 JSON bo‘lib, birinchi element katalog, ikkinchisi hujjat identifikatoridan bo‘limlar ro‘yxatiga xarita. Yangilashda hujjat va bo‘lim identifikatorlarini saqlang, aks holda eski belgilar boshqa matnga bog‘lanib qolishi mumkin.

Mehmon izohlari shu brauzerda saqlanadi. Telegram foydalanuvchilarining belgilari va izohlari D1 dagi `library_marks` jadvalida hisoblar bo‘yicha ajratilgan. Jadval birinchi tasdiqlangan so‘rovda yaratiladi. Mavjud o‘quv natijalarini ko‘chirish talab qilinmaydi.

Yig‘ishdan keyin `node library-api-test.mjs` va Playwright hamda Chrome o‘rnatilgan muhitda `node library-qa.cjs` orqali tekshiring.

Telegram Mini App va mustaqil brauzer rejimi. Interfeys o‘zbek tilida.

## Ishga tushirish

Node.js 22.13+ yoki 24 bilan loyiha ildizida `node build.mjs` va `node test.mjs` buyruqlarini bajaring. `index.html` asosiy o‘quv materiali va avvalgi ilova qolipi. Yig‘ilgan, profil qo‘shilgan sahifa `dist/index.html` da yaratiladi. Unda server bo‘lmasa mehmon rejimi ishlaydi.

`npx wrangler dev` orqali mahalliy Worker’ni ishga tushirishdan oldin `npx wrangler d1 execute huquq-talim --local --file=schema.sql` buyrug‘i bilan mahalliy bazani tayyorlang. `qa.cjs` uchun Playwright va Chrome talab etiladi. `node qa.cjs` ikkita sinov qurilmasida tarmoq javoblarini taqlid qiladi. Haqiqiy foydalanuvchilar ma’lumotlariga tegmaydi.

## Nashr

Cloudflare Workers Builds uchun loyiha ildizi `/`, asosiy tarmoq `main`. Nashr buyrug‘i `npx wrangler@4.177.0 deploy`. Wrangler yig‘ish va sinovlarni avtomatik bajaradi. Alohida build buyrug‘i shart emas. Ishchi bazaga ega versiyada boshqa tarmoqlar uchun avtomatik nashrni o‘chiring. `development` da mahalliy D1 bilan sinang. Ishchi D1 sxemasi avval yaratilgan. Yangi muhit uchun alohida baza, uning ID si va tegishli bot ID sini kiriting.

## Hisob va maxfiylik

- Telegram menyusi yoki asosiy Mini App orqali oching. Kirish ma’lumoti bo‘lmasa mehmon mashqlari qurilmada qoladi. `initData` imzosi Telegramning ochiq Ed25519 kaliti bilan tekshiriladi. Bot tokeni kerak emas.
- Kirish uchun ma’lumot 5 daqiqa amal qiladi. Tasdiqlangan seans 12 soat amal qiladi. Seans kaliti sahifa xotirasida, bazada faqat uning xeshi saqlanadi. Muddati tugagan seanslar yangi kirishda tozalanadi.
- Telegram ID, ixtiyoriy profil va fan bo‘yicha mashq holati D1 da saqlanadi. Telegramdan kelgan ism faqat joriy oynada ishlatiladi. Telefon raqami va kalkulyator summalari saqlanmaydi.
- Har bir hisob va fan uchun natija nusxasining tartib raqami bor. Bir vaqtdagi tahrirlarda foydalanuvchi nusxani tanlaydi. Bu shaxsiy mashq tarixi. Kelgusida ommaviy reyting yaratilsa ballarni serverda mustaqil tekshirish lozim.
- Yangi fan uchun `subjects` jadvaliga yozuv, fan materiallari, holat tekshiruvi va API ruxsat etilgan fanlari ro‘yxatiga kod qo‘shiladi. Profil umumiy, natijalar fanlar bo‘yicha alohida.


## Sessiya
200 dars theory.json, gaps.json, prof.json va reasoning.json asosida yig‘iladi. Bo‘shliqlar asl javobdagi JavaScript indekslariga bog‘langan. Javob o‘zgarsa, indekslar ham yangilanishi kerak. Manbadagi Word jadvallari matn satrlariga aylantirilgan. 157-savolda hujjat faqat yaqin umumiy normalarni beradi.

Mashqlar variantlarini tanlash kifoya. Birinchi urinish to‘liq, ikkinchisi yarim ball beradi. Bosqichlar 30, 30, 25 va 15 balldan. Oxirgi beshtagacha darsning o‘rtacha natijasiga ko‘ra 55 va 85 ball chegaralarida 3, 4 yoki 6 bo‘shliq tanlanadi. Imtihon biletida uchta nazariy savol va bitta kazus teng vaznga ega. Qayta urinishlar birinchi aylanishdan so‘ng beriladi.

Mehmon rejimida natijalar brauzerda saqlanadi. Telegram orqali tasdiqlangan hisob uchun natijalar progress jadvalida saqlanadi. Oldingi yozma javoblar arxivi saqlangan. Avvalgi versiyadagi tugallanmagan yozma biletlar yangi biletga avtomatik aylantirilmaydi.

Mahalliy tekshiruv uchun node build.mjs, node test.mjs, node --test stats.test.mjs, node sessiya-qa.cjs va node qa.cjs buyruqlarini ishlating. Oxirgi ikkita buyruq uchun Playwright va Chrome kerak. Mashqlar manba matni asosida qoliplar yordamida ham ishlab chiqilgan. Nashrdan oldin huquqiy tahrir tavsiya etiladi.

## Boshqaruv va murojaatlar
Admin huquqi Worker ichida Telegram imzosi tasdiqlangan ID asosida tekshiriladi. Boshqa egani tayinlash zarur bo‘lsa, Cloudflare Worker uchun ADMIN_ID o‘zgaruvchisini o‘rnating. U mavjud bo‘lsa, dastlabki egani almashtiradi. Telegram menyusi «Shaxsiy kabinet» → «Boshqaruv» orqali ochiladi. Alohida /admin.html sahifasida «Veb-kirish» orqali olingan 2 daqiqalik bir martalik kod kerak. Veb-seans 30 daqiqa amal qiladi. Seans faqat shu sahifa xotirasida saqlanadi.

Telegram foydalanuvchilarining bo‘limga kirish sanasi va oxirgi faol vaqti visits jadvalida saqlanadi. Navbatdagi faollik qaydida 90 kunlik oynadan tashqaridagi yozuvlar olib tashlanadi. Hisob Toshkent vaqti bo‘yicha yuritiladi. Eng faol talabalar faol kunlar bo‘yicha saralanadi. Birinchi test urinishlari va kazus xatolari mavjud natijalardan hisoblanadi. Ishlatiladigan qo‘shimcha D1 jadvallari birinchi murojaatda avtomatik yaratiladi.

«Xatolik haqida xabar berish» orqali murojaat yuboriladi. Holatlarni foydalanuvchi «Murojaatlarim»da ko‘radi. «E’lon» faqat Mini App ichida ko‘rinadi. Telegram chatiga ommaviy yuborish yoqilmagan. Mahalliy sinov uchun node admin-qa.cjs buyrug‘ini ishga tushiring.

## Materiallar boshqaruvi
Telegram yoki veb boshqaruv panelidagi «Materiallar» bo‘limida test, kazus, Sessiya darsi va atamani toping. «Qoralama saqlash» faqat administratorga ko‘rinadi. «Nashr qilish» yoki «Testni yashirish» tasdiqlangach, material ilova qayta ochilganida yangilanadi. Versiyalar tarixida nusxani ochib, «Tiklash va nashr qilish» orqali qaytarish mumkin. Bir paytda ikki muharrir saqlasa, eski nusxa ustidan yozilmaydi.

Testda «To‘g‘ri javob» maydonini tekshiring. Variantlar talaba uchun aralashtiriladi. Yangi testni ilovada mavjud kodeks moddasi bilan bog‘lang. Mavjud yozuvlarning raqamlari o‘zgarmaydi. Sessiya javobida [[1]], [[2]] kabi markerlarni saqlang. Tegishli ibora «Bo‘shliq» ostida tahrirlanadi. Qoidani yangilaganda u bilan bog‘liq izoh va variantlarni ham tekshiring.

Manba katalogi node build.mjs bilan dist/cms papkasida yaratiladi. Server katalogga ASSETS orqali murojaat qiladi. Tahrirlar D1 cms_versions jadvaliga fan, material kaliti va versiyasi bo‘yicha saqlanadi. Dastlabki versiyalar manba fayllarida qoladi. Kelgusida bazaviy fayllarni o‘zgartirishda material indekslarini ko‘chirmang. Sinovlar uchun node test.mjs va node admin-qa.cjs buyruqlaridan foydalaning.


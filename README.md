# Huquq ta’limi · Mehnat huquqi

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

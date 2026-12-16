NAFIS — CHOY MAROSIMI  (3D premium sayt, demo)
=============================================

Bu nima?
--------
Qora-oltin uslubidagi "qimmat" ko‘rinishdagi choy sayti. Bosh sahifada 3D stol turibdi:
  1) choynak (qopqog‘i bilan) tepaga ko‘tarilib, oltin changga aylanib yo‘qoladi;
  2) ikkita piyola birin-ketin olib tashlanadi;
  3) yangi gulli "England Tea Cup" tepadan sekin tushib, aynan o‘sha joyga qo‘nadi
     (qo‘nganda halqa to‘lqini, uchqunlar, "tiq" ovozi va piyoladan bug‘ chiqadi).
Pastga surganingizda kamera stol bo‘ylab harakatlanadi: Marosim → Kolleksiya → Piyola → Aloqa.


Qanday ochiladi?
----------------
  index.html faylini ikki marta bosing (Chrome, Edge, Firefox, Safari). Internet va server shart emas.
  Birinchi ochilishda 3D sahna yuklanishi 2–5 soniya olishi mumkin.

  Boshqaruv:
   • "Kirish"  — ovoz bilan, "ovozsiz kirish" — ovozsiz boshlash (tepada o‘ng burchakda ovoz tugmasi bor)
   • "O‘tkazib yuborish" — kirish animatsiyasini o‘tkazib yuboradi
   • "Animatsiyani qayta ko‘rish" — boshidan qayta ijro etadi
   • Sichqoncha — kamera sal qimirlaydi;  "Piyola" bo‘limida piyolani sudrab aylantirish mumkin
   • "Buyurtma" — demo buyurtma oynasi (ism, telefon, soni)

  Talab: WebGL ishlaydigan zamonaviy brauzer. WebGL bo‘lmasa, sayt 3D sahnasiz (rasm fon bilan) ochiladi.
  Telefonlarda ham ishlaydi (kadr va sifat avtomatik moslashadi).


Papkalar
--------
  index.html, css/, js/, fonts/, img/   — tayyor sayt (shuni serverga yuklash yoki shunday ochish mumkin)
  js/models/*.js                        — 3D modellar (base64 ko‘rinishida — shuning uchun file:// da ishlaydi)
  kod/                                  — manba kodi (o‘zgartirib qayta yig‘ish uchun)


Nimani qayerdan o‘zgartirish mumkin? (kod/ papkasida)
-----------------------------------------------------
  kod/src/config.js   — animatsiya vaqtlari (SEQ), piyola qo‘nadigan joy (LAND), piyola kattaligi va burilishi (CUP),
                        har bir bo‘lim uchun kamera burchaklari (PRESETS — kompyuter, PRESETS_M — telefon)
  kod/src/index.html  — barcha matnlar (sarlavha, kolleksiya, narxlar, aloqa, kreditlar)
  kod/src/style.css   — ranglar va shriftlar (fayl boshidagi :root ichida: --gold, --bg, --serif ...)
  kod/src/main.js     — mahsulotlar ro‘yxati va narxlari (PRODUCTS), buyurtma oynasi mantiqi
  kod/src/scene.js    — 3D sahna: yorug‘lik, soya, bug‘, uchqunlar, vaqt chizig‘i
  kod/src/audio.js    — ovozlar (kod bilan sintez qilingan, tashqi fayl yo‘q)

  Brend nomi "NAFIS" — kod/src/index.html (hamma joyda) va kod/src/style.css (loglar) ichida; qidirib almashtiring.

  Qayta yig‘ish (Node.js 18+ kerak):
     cd kod
     npm install
     node build.mjs
  Natija kod/dist/ papkasida chiqadi (tayyor sayt, shuni ishlatasiz).


Boshqa modelga almashtirish
---------------------------
  kod/models/table.glb  (stol)  va  kod/models/cup.glb  (piyola) — .glb fayllar.
  Animatsiya stol ichidagi shu nomli obyektlarga bog‘langan: x_teapot, x_teapot_lid, x_cup_a, x_cup_b (olib tashlanadiganlar)
  va x_mat (kigiz). Boshqa stol modelida bu nomlarni Blender'da mos obyektlarga bering va scene.js dagi
  'x_...' nomlarini shunga moslang. Piyola modeli markazi (0,0) da, tagi pastda bo‘lsa — avtomatik joylashadi.


Django yoki boshqa serverga joylash
-----------------------------------
  Papka tarkibini statik fayllar ichiga (masalan static/nafis/) qo‘ying va shablonda app.js dan OLDIN yo‘lni ko‘rsating:
     <script>window.NAFIS_BASE = "{% static 'nafis/' %}";</script>
     <script src="{% static 'nafis/js/app.js' %}"></script>
  CSS va shriftlar nisbiy yo‘l bilan ishlaydi.

  Buyurtmalar hozir faqat shu brauzerning localStorage ("nafis_orders") ida saqlanadi — bu DEMO.
  Haqiqiy buyurtma uchun kod/src/main.js dagi submitOrder() ichida fetch('/api/orders', {method:'POST', ...}) yozing
  (Django'da Order modeli + POST endpoint).


MUHIM — litsenziya va kreditlar
-------------------------------
  3D modellar Sketchfab'dan olingan, saytning pastki qismida mualliflar ko‘rsatilgan (ularni olib tashlamang):

  • "Chinese style tea table" — DailyArt (https://sketchfab.com/D.art)
    Litsenziya: CC BY-NC 4.0  →  FAQAT NOTIJORAT. Demo, portfolio, o‘qish uchun — mumkin.
    Pullik/tijorat saytda ishlatish uchun muallifdan ruxsat oling yoki boshqa stol modeli qo‘ying.
    Manba: https://sketchfab.com/3d-models/chinese-style-tea-table-3f0bae38d9a74ff6bf9ac5fcfb9fd176

  • "England Tea Cup" — chung_the_artist (https://sketchfab.com/chung_the_artist)
    Litsenziya: CC BY 4.0 (muallif ko‘rsatilsa, tijorat ham mumkin)
    Manba: https://sketchfab.com/3d-models/england-tea-cup-54d1cfdc6ae541729754b6f9be0496f7

  Modellar sayt tezroq yuklanishi uchun siqilgan (tekstura WebP, geometriya meshopt) va stolning kigiz tekstura
  soyalari olib tashlangan; mualliflarning asl fayllari ularning sahifalarida.

  "NAFIS" brendi, narxlar, telefon va e-pochta — xayoliy (demo). Shriftlar: Cormorant Garamond va Inter (SIL OFL).
  Three.js (MIT).

// ─────────────────────────────────────────────────────────────
//  NAFIS — sozlamalar. Brend nomi, narxlar va kamera burchaklari shu yerda.
// ─────────────────────────────────────────────────────────────

// Yangi piyola stol ustida qo‘nadigan joy (stol modeli koordinatalari, santimetr).
export const LAND = {x: 10.5, y: 78.03, z: 1.4};

export const CUP = {
  scale: 0.17,                       // piyola kattaligi (model birligi → sm)
  yaw: -76,                          // qo‘nganda tutqich qaysi tomonga qaraydi (gradus)
  fill: 9.5,                         // choy sathi: hoshiyadan qancha pastda (model birligi)
};

// Kirish animatsiyasi vaqt chizig‘i (soniya)
export const SEQ = {
  fadeIn: 1.4,                       // qorong‘idan chiqish
  teapot: {at: 1.0, lid: 1.25, body: 1.7},   // 1-animatsiya: choynak va qopqog‘i olib tashlanadi
  cups:   {at: 2.35, dur: 1.55, gap: 0.32},  // 2-animatsiya: ikkita piyola olib tashlanadi
  drop:   {at: 3.8, dur: 3.6, from: 74},     // yangi piyola tepadan (sm) tushadi
  camEnd: 7.5,                       // kamera "hero" nuqtaga yetib keladi
  heroText: 6.2,                     // sarlavha paydo bo‘ladi
  end: 8.3,
};
SEQ.land = SEQ.drop.at + SEQ.drop.dur;

// Kamera holatlari: t=nishon (sm), d=masofa (sm), az/el=burchak (°), fov, sx/sy=kadrdagi siljish (ekran ulushi)
export const PRESETS = {
  intro:      {t: [15, 84, -1],  d: 132, az: 42,  el: 31, fov: 30, sx: .13, sy: 0},
  hero:       {t: [14, 83, -1],  d: 80,  az: 23,  el: 24, fov: 30, sx: .17, sy: 0},
  ritual:     {t: [11, 87, 0],   d: 52,  az: -27, el: 17, fov: 30, sx: -.23, sy: 0},
  collection: {t: [10.5, 79, 1.4], d: 90, az: 52, el: 31, fov: 30, sx: .29, sy: 0},
  cup:        {t: [10.5, 83.5, 1.4], d: 47, az: 36, el: 19, fov: 28, sx: -.25, sy: 0},
  end:        {t: [15, 80, -2],  d: 150, az: 12,  el: 38, fov: 30, sx: 0,   sy: 0},
};
// Telefon (tik ekran) uchun: matn tepada, 3D pastda
export const PRESETS_M = {
  intro:      {t: [15, 84, -1],  d: 150, az: 40, el: 32, fov: 34, sx: 0, sy: -.2},
  hero:       {t: [13, 83, -1],  d: 100, az: 23, el: 26, fov: 34, sx: 0, sy: -.2},
  ritual:     {t: [11, 87, 0],   d: 62,  az: -27, el: 19, fov: 34, sx: 0, sy: -.22},
  collection: {t: [17, 80, -3],  d: 112, az: 58, el: 34, fov: 34, sx: 0, sy: -.24},
  cup:        {t: [10.5, 82, 1.4], d: 50, az: 34, el: 20, fov: 34, sx: 0, sy: .2},
  end:        {t: [15, 80, -2],  d: 170, az: 12, el: 38, fov: 34, sx: 0, sy: 0},
};
export const ORDER = ['hero', 'ritual', 'collection', 'cup', 'end'];

// ─────────────────────────────────────────────────────────────
//  NAFIS — sahifa mantiqi: yuklash, kirish animatsiyasi, skroll, buyurtma oynasi
// ─────────────────────────────────────────────────────────────
import {createScene} from './scene.js';
import {createAudio} from './audio.js';
import {SEQ} from './config.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const body = document.body, root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BASE = window.NAFIS_BASE || '';                         // Django static uchun: window.NAFIS_BASE = '/static/nafis/'
const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// Mahsulotlar (demo) — narxlarni shu yerdan oʻzgartiring
const PRODUCTS = {
  cup:       {name: 'England Tea Cup',          sub: 'Piyola + likopcha', price: 480000},
  imperator: {name: 'Imperator — qora choy',    sub: 'Assam · 100 g',     price: 185000},
  jade:      {name: 'Jade — koʻk choy',         sub: 'Oolong · 100 g',    price: 240000},
  shabnam:   {name: 'Shabnam — oq choy',        sub: 'Kumush uchlar · 100 g', price: 320000},
  bahor:     {name: 'Bahor bogʻi — gulli choy', sub: 'Yasmin · 100 g',    price: 210000},
};

const S = {scene: null, audio: createAudio(), started: false, introDone: false, skipped: false, userMuted: false,
  prevT: 0, secs: [], progress: 0, px: 0, py: 0, ready: false};

// animatsiya paytidagi ovoz voqealari
const EVENTS = [
  {t: SEQ.teapot.at + .05, f: 'shimmer', a: [.8]},
  {t: SEQ.cups.at + .05, f: 'shimmer', a: [.65]},
  {t: SEQ.cups.at + SEQ.cups.gap + .05, f: 'shimmer', a: [.5]},
  {t: SEQ.drop.at + .3, f: 'whoosh', a: []},
  {t: SEQ.land, f: 'clink', a: []},
];

// ── yuklanish koʻrsatkichi ──
let shown = 0, target = 0;
const ldBar = $('#ldBar'), ldPct = $('#ldPct');
function loaderTick() {
  shown += (target - shown) * .14; if (target - shown < .004) shown = target;
  ldBar.style.transform = `scaleX(${shown})`; ldPct.textContent = Math.round(shown * 100);
  if (shown < 1) requestAnimationFrame(loaderTick);
}

async function boot() {
  initUI(); loaderTick();
  try {
    S.scene = await createScene({canvas: $('#gl'), base: BASE, onProgress: p => { target = p; }});
  } catch (e) {
    console.error('3D ishga tushmadi:', e); return fallback();
  }
  target = 1; S.ready = true; measure();
  setTimeout(() => { $('#loader').classList.add('ready'); setTimeout(() => $('#enterBtn').focus({preventScroll: true}), 900); }, 450);
  requestAnimationFrame(tick);
}

// WebGL yoʻq boʻlsa — oddiy (3D siz) sahifa
function fallback() {
  body.classList.remove('is-loading'); body.classList.add('no-gl');
  $('#loader').classList.add('out');
  $$('.rv').forEach(el => el.classList.add('in'));
  $('#replay').hidden = true;
  requestAnimationFrame(tick);
}

function start(withSound) {
  if (S.started || !S.scene) return;
  S.started = true;
  if (withSound) S.audio.enable().then(syncSound).catch(() => {});
  body.classList.remove('is-loading'); body.classList.add('is-intro');
  $('#loader').classList.add('out');
  window.scrollTo({top: 0, left: 0, behavior: 'instant'});
  S.prevT = 0;
  if (reduced) { S.scene.setSeq(SEQ.end + 1); return; }
  S.scene.play(0);
}

function finishIntro() {
  S.introDone = true; body.classList.remove('is-intro'); body.classList.add('hero-in');
  $('#replay').disabled = false; measure();
}

// ── asosiy sikl: skroll → kamera, ovoz voqealari, menyu holati ──
let cx = -100, cy = -100, tx = -100, ty = -100;
function tick() {
  requestAnimationFrame(tick);
  const sc = S.scene, t = sc ? sc.seq : SEQ.end + 1;
  if ((S.started || body.classList.contains('no-gl')) && !S.replaying) {
    if (sc && !S.introDone && !S.skipped) {
      for (const e of EVENTS) if (S.prevT < e.t && t >= e.t && t - e.t < .6) S.audio[e.f](...e.a);
    }
    S.prevT = t;
    if (!body.classList.contains('hero-in') && t >= SEQ.heroText) body.classList.add('hero-in');
    if (!S.introDone && t >= SEQ.end) finishIntro();
  }
  S.progress = computeProgress();
  if (sc) {
    sc.setProgress(S.progress); sc.setPointer(S.px, S.py);
    const inCup = S.progress > 2.55 && S.progress < 3.6 && S.introDone;
    if (inCup !== S.inCup) { S.inCup = inCup; sc.spinAuto(inCup); }
  }
  body.classList.toggle('at-end', S.progress > 3.8);
  const idx = Math.round(S.progress);
  $$('#dots a').forEach(a => a.classList.toggle('on', +a.dataset.i === idx));
  $('#nav').classList.toggle('scrolled', scrollY > 40);
  cx += (tx - cx) * .22; cy += (ty - cy) * .22;
  $('#cursor').style.transform = `translate3d(${cx}px,${cy}px,0)`;
}

function measure() {
  S.secs = ['#hero', '#ritual', '#collection', '#cup', '#end'].map(s => {
    const r = $(s).getBoundingClientRect(); return {top: r.top + scrollY, h: Math.max(1, r.height)};
  });
}
function computeProgress() {
  if (!S.secs.length) return 0;
  const y = scrollY + innerHeight * .5, n = S.secs.length;
  for (let i = 0; i < n; i++) {
    const {top, h} = S.secs[i];
    if (y < top + h || i === n - 1) return i + clamp((y - top) / h);
  }
  return 0;
}

// ── ovoz tugmasi ──
function syncSound() {
  const b = $('#soundBtn'), on = S.audio.on;
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.setAttribute('aria-label', on ? 'Ovozni oʻchirish' : 'Ovozni yoqish');
}

// ── buyurtma oynasi ──
const M = {key: 'cup', qty: 1, last: null};
function renderModal() {
  const p = PRODUCTS[M.key];
  $('#mTitle').textContent = p.name;
  $('#mItem').textContent = `${p.sub} · ${fmt(p.price)} soʻm`;
  $('#qty').textContent = M.qty;
  $('#mTotal').textContent = `${fmt(p.price * M.qty)} soʻm`;
}
function openModal(key) {
  M.key = PRODUCTS[key] ? key : 'cup'; M.qty = 1; M.last = document.activeElement;
  $('#mForm').hidden = false; $('#mDone').hidden = true;
  $$('#orderForm .fld').forEach(f => f.classList.remove('bad'));
  renderModal();
  $('#modal').hidden = false; root.classList.add('lock');
  $('#menu').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false');
  setTimeout(() => $('#orderForm [name=name]').focus({preventScroll: true}), 120);
}
function closeModal() {
  $('#modal').hidden = true;
  if (!body.classList.contains('is-intro')) root.classList.remove('lock');
  if (M.last && M.last.focus) M.last.focus({preventScroll: true});
}
function fmtPhone(v) {
  let d = v.replace(/\D/g, '');
  if ((v.trim().startsWith('+') && d.startsWith('998')) || (d.length > 9 && d.startsWith('998'))) d = d.slice(3);
  d = d.slice(0, 9);
  if (!d) return '';
  let o = '+998 ' + d.slice(0, 2);
  if (d.length > 2) o += ' ' + d.slice(2, 5);
  if (d.length > 5) o += ' ' + d.slice(5, 7);
  if (d.length > 7) o += ' ' + d.slice(7, 9);
  return o;
}
function submitOrder(e) {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim(), phone = f.phone.value, digits = phone.replace(/\D/g, '').replace(/^998/, '');
  const badName = name.length < 2, badPhone = digits.length !== 9;
  f.name.closest('.fld').classList.toggle('bad', badName); f.phone.closest('.fld').classList.toggle('bad', badPhone);
  if (badName) return f.name.focus(); if (badPhone) return f.phone.focus();
  const p = PRODUCTS[M.key], id = 'NF-' + String(Math.floor(1000 + Math.random() * 9000));
  const order = {id, product: p.name, qty: M.qty, total: p.price * M.qty, name, phone, at: new Date().toISOString()};
  try { const all = JSON.parse(localStorage.getItem('nafis_orders') || '[]'); all.push(order); localStorage.setItem('nafis_orders', JSON.stringify(all)); } catch (err) { /* private rejim */ }
  $('#mName').textContent = name; $('#mId').textContent = '#' + id; $('#mPhone').textContent = phone;
  $('#mForm').hidden = true; $('#mDone').hidden = false; f.reset();
}

// ── interfeys ──
function initUI() {
  // ochilish (reveal)
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold: .16, rootMargin: '0px 0px -6% 0px'});
  $$('.rv').forEach(el => { if (!el.closest('.hero')) io.observe(el); });

  $('#enterBtn').addEventListener('click', () => start(true));
  $('#enterMute').addEventListener('click', () => start(false));
  $('#soundBtn').addEventListener('click', async () => {
    if (!S.audio.ready) { await S.audio.enable(); S.userMuted = false; } else { S.userMuted = S.audio.on; S.audio.setMuted(S.userMuted); }
    syncSound();
  });
  document.addEventListener('visibilitychange', () => { if (S.audio.ready) S.audio.setMuted(document.hidden || S.userMuted); });

  // oʻtkazib yuborish / qayta koʻrish
  const flash = fn => { const f = $('#flash'); f.classList.add('on'); setTimeout(() => { fn(); f.classList.remove('on'); }, 420); };
  $('#skip').addEventListener('click', () => {
    if (S.introDone || S.skipped) return; S.skipped = true; flash(() => S.scene.setSeq(SEQ.end - .02));
  });
  $('#replay').addEventListener('click', () => {
    if (!S.introDone || !S.scene) return;
    S.introDone = false; S.skipped = false; S.replaying = true; $('#replay').disabled = true;
    body.classList.add('is-intro'); body.classList.remove('hero-in');
    flash(() => { window.scrollTo({top: 0, left: 0, behavior: 'instant'}); S.scene.play(0); S.prevT = 0; S.replaying = false; });
  });

  // mobil menyu
  const burger = $('#burger'), menu = $('#menu');
  const setMenu = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-hidden', String(!open)); root.classList.toggle('lock', open); };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));

  // buyurtma
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-order]'); if (o) { e.preventDefault(); openModal(o.dataset.order); return; }
    if (e.target.closest('[data-close]')) closeModal();
    const q = e.target.closest('[data-q]'); if (q) { M.qty = clamp(M.qty + +q.dataset.q, 1, 20); renderModal(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
    if (e.key === 'Tab' && !$('#modal').hidden) {   // fokus oyna ichida qoladi
      const els = $$('#modal button, #modal input, #modal a').filter(x => !x.closest('[hidden]') && !x.disabled);
      if (!els.length) return; const a = els[0], z = els[els.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  $('#orderForm').addEventListener('submit', submitOrder);
  $('#orderForm [name=phone]').addEventListener('input', e => { e.target.value = fmtPhone(e.target.value); });
  $$('#orderForm input').forEach(i => i.addEventListener('input', () => i.closest('.fld').classList.remove('bad')));

  // sichqoncha: kamera parallaksi va kursor halqasi
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    S.px = (e.clientX / innerWidth - .5) * 2; S.py = (e.clientY / innerHeight - .5) * 2;
    tx = e.clientX; ty = e.clientY; $('#cursor').classList.add('on');
  }, {passive: true});
  document.addEventListener('pointerover', e => $('#cursor').classList.toggle('hot', !!e.target.closest('a,button,.card,.drag,input')));
  document.addEventListener('pointerleave', () => $('#cursor').classList.remove('on'));

  // piyolani sudrab aylantirish
  const drag = $('#drag'); let dr = null;
  drag.addEventListener('pointerdown', e => {
    if (!S.scene || !S.introDone) return;
    dr = {x: e.clientX, t: performance.now(), v: 0}; drag.setPointerCapture(e.pointerId); S.scene.spinHold(true);
  });
  drag.addEventListener('pointermove', e => {
    if (!dr) return;
    const now = performance.now(), dx = e.clientX - dr.x, dt = Math.max(8, now - dr.t); dr.x = e.clientX; dr.t = now;
    S.scene.spinBy(dx * .011); dr.v = dr.v * .6 + (dx * .011 / (dt / 1000)) * .4;
  });
  const endDrag = () => { if (!dr) return; S.scene.spinHold(false); S.scene.spinFling(clamp(dr.v, -7, 7)); dr = null; };
  drag.addEventListener('pointerup', endDrag); drag.addEventListener('pointercancel', endDrag);

  // oʻlchamlar
  addEventListener('resize', measure); addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(body);
}

// sinov va sozlash uchun tashqi API
window.__nafis = {
  S, start, measure, computeProgress,
  seek(t, p) { S.scene.seek(t, p === undefined ? computeProgress() : p); if (t >= SEQ.heroText) body.classList.add('hero-in'); else body.classList.remove('hero-in'); },
};

boot();

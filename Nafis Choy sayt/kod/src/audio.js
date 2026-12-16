// ─────────────────────────────────────────────────────────────
//  NAFIS — ovoz (WebAudio bilan sintez qilingan, tashqi fayl yo‘q)
//  chinni "tiq", yengil shamol va juda past, iliq fon ohangi.
// ─────────────────────────────────────────────────────────────
export function createAudio() {
  let ctx = null, master = null, dry = null, send = null, noiseBuf = null, padStarted = false;
  let enabled = false, muted = false;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .25;
    master.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(master);
    // yengil xona aks-sadosi (shovqindan yasalgan impuls)
    const conv = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    conv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .5;
    send = ctx.createGain(); send.connect(conv); conv.connect(wet); wet.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3.6, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  const out = (node, wetAmt = .3) => {            // quruq + aks-sado
    const g = ctx.createGain(); g.gain.value = wetAmt; node.connect(dry); node.connect(g); g.connect(send);
  };
  const env = (g, t, a, peak, d) => {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  };

  function startPad() {                            // juda past, sekin nafas oluvchi ohang
    if (padStarted) return; padStarted = true;
    const t = ctx.currentTime, g = ctx.createGain(); g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(.05, t + 7);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = .6;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 140; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t);
    [[55, 0], [82.4, 4], [110, -5], [164.8, 3]].forEach(([f, det], i) => {
      const o = ctx.createOscillator(); o.type = i === 3 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t);
    });
    lp.connect(g); g.connect(master); const s = ctx.createGain(); s.gain.value = .4; g.connect(s); s.connect(send);
  }

  return {
    get ready() { return !!ctx; },
    get on() { return enabled && !muted; },
    async enable() {
      ensure(); try { await ctx.resume(); } catch (e) { /* ba'zi brauzerlar */ }
      enabled = true; muted = false; master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(.9, ctx.currentTime, .15); startPad();
    },
    setMuted(m) {
      muted = m; if (!ctx) return;
      master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(m ? 0 : .9, ctx.currentTime, .12);
    },
    // chinni piyola likopchaga tegishi: "tiq" + ikkinchi, yumshoqroq "tiq"
    clink() {
      if (!this.on) return; const t = ctx.currentTime + .01;
      const tap = (t0, base, amp) => {
        [[1, 1, .55], [1.39, .62, .34], [2.4, .38, .2], [3.58, .2, .1]].forEach(([r, a, d]) => {
          const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
          o.frequency.value = base * r * (1 + (Math.random() - .5) * .004); env(g, t0, .002, amp * a * .5, d);
          o.connect(g); out(g, .35); o.start(t0); o.stop(t0 + d + .1);
        });
        const n = ctx.createBufferSource(); n.buffer = noiseBuf; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3800;
        const g = ctx.createGain(); env(g, t0, .001, amp * .35, .03); n.connect(hp); hp.connect(g); out(g, .2); n.start(t0, Math.random()); n.stop(t0 + .06);
      };
      tap(t, 2350, 1); tap(t + .115, 1930, .5);
    },
    // olib tashlanayotgan buyumlar: yengil, yuqoriga ko‘tariluvchi "jiringlash"
    shimmer(v = 1) {
      if (!this.on) return; const t = ctx.currentTime + .02;
      for (let i = 0; i < 9; i++) {
        const t0 = t + i * .1 + Math.random() * .05, f = 1500 + Math.random() * 3600;
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
        o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * 1.35, t0 + .6);
        env(g, t0, .01, .05 * v, .55); o.connect(g); out(g, .8); o.start(t0); o.stop(t0 + .8);
      }
    },
    // piyola tushayotganda: yumshoq havo oqimi
    whoosh() {
      if (!this.on) return; const t = ctx.currentTime + .02, dur = 3.3;
      const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .9;
      bp.frequency.setValueAtTime(380, t); bp.frequency.exponentialRampToValueAtTime(1200, t + dur * .45); bp.frequency.exponentialRampToValueAtTime(320, t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.075, t + dur * .4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      n.connect(bp); bp.connect(g); out(g, .5); n.start(t); n.stop(t + dur + .1);
    },
  };
}

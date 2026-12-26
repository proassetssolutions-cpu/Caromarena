// رسم اللوح الضخم الإقليمي: سطح رخامي أو خشبي أو سجادة، وإطار سميك، وخطوط كل نمط
import * as THREE from 'three';

export const tex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
export const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
export function wood(ctx, w, h, base, seed = 7, n = 130) {
  const r = seeded(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    ctx.strokeStyle = r() < 0.5 ? `rgba(60,25,5,${r() * 0.16})` : `rgba(255,225,170,${r() * 0.12})`;
    ctx.lineWidth = 0.5 + r() * 3; const y = r() * h;
    ctx.beginPath(); ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += w / 8) ctx.lineTo(x, y + Math.sin(x / 90 + i) * 5 * r());
    ctx.stroke();
  }
}
export function marble(ctx, w, h, base, vein, seed = 21) {
  const r = seeded(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  // عروق فاتحة على أخضر داكن كما في الصورة المرجعية: عروق رفيعة متفرعة ولمعات معدنية خفيفة
  for (let i = 0; i < 13; i++) {
    ctx.strokeStyle = i % 3 ? `${vein}${['0c', '12', '18'][i % 3]}` : 'rgba(226,240,230,.06)';
    ctx.lineWidth = 1 + r() * r() * r() * 14;
    let x = -20, y = r() * h;
    ctx.beginPath(); ctx.moveTo(x, y);
    const amp = 0.012 + r() * 0.018;
    for (; x <= w + 20; x += 40) { y = Math.max(0, Math.min(h, y + Math.sin(x * amp + i * 1.7) * 4 + (r() - 0.5) * 5)); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  const gr = ctx.createRadialGradient(w * 0.45, h * 0.4, Math.min(w, h) * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
  gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.14)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.05)'; ctx.fillRect(r() * w, r() * h, 1.5, 1.5); }
}
/* نقوش هندسية كالسجادة: أشرطة معيّنة على الحواف ومعيّنات متكررة */
function carpet(ctx, w, h, base, gold, red) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const m = Math.min(w, h);
  ctx.strokeStyle = gold; ctx.lineWidth = m * 0.012; ctx.strokeRect(m * 0.045, m * 0.045, w - m * 0.09, h - m * 0.09);
  ctx.lineWidth = m * 0.004; ctx.strokeRect(m * 0.075, m * 0.075, w - m * 0.15, h - m * 0.15);
  const n = Math.round(w / (m * 0.09));
  for (let i = 0; i < n; i++) {
    const x = m * 0.075 + ((i + 0.5) * (w - m * 0.15)) / n;
    for (const y of [m * 0.06, h - m * 0.06]) {
      ctx.fillStyle = i % 2 ? gold : red; ctx.beginPath(); ctx.moveTo(x, y - m * 0.014); ctx.lineTo(x + m * 0.014, y); ctx.lineTo(x, y + m * 0.014); ctx.lineTo(x - m * 0.014, y); ctx.fill();
    }
  }
  const r = seeded(9);
  for (let i = 0; i < 14000; i++) { ctx.fillStyle = r() < 0.5 ? 'rgba(255,230,190,.05)' : 'rgba(0,0,0,.08)'; ctx.fillRect(r() * w, r() * h, 2, 1); }
}
export const std = (o) => new THREE.MeshStandardMaterial(o);
export const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export function slab(shape, depth, mat, y, bevel = 0.8) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20 });
  geo.rotateX(Math.PI / 2); geo.translate(0, y - bevel, 0);
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}
export const roundRect = (path, w, h, r) => {
  path.moveTo(-w / 2 + r, -h / 2); path.lineTo(w / 2 - r, -h / 2); path.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); path.lineTo(w / 2, h / 2 - r); path.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  path.lineTo(-w / 2 + r, h / 2); path.quadraticCurveTo(-w / 2, h / 2, -w / 2 + r, h / 2 - r); path.lineTo(-w / 2, -h / 2 + r); path.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return path;
};

/* وجه اللوح: يُرسم بمقاس اللوح الحقيقي (العرض W والطول H) وتكون وحدة اللعب R معروفة */
export function faceTexture(T, look, style) {
  const px = Math.min(2048, Math.round((1600 * T.W) / Math.max(T.W, T.H))), w = Math.round((px * T.W) / Math.max(T.W, T.H)), h = Math.round((px * T.H) / Math.max(T.W, T.H)), k = px / Math.max(T.W, T.H), R = T.R;
  return tex(w, h, (g) => {
    const X = (v) => (v + T.W / 2) * k, Y = (v) => (v + T.H / 2) * k;
    if (style === 'marble') marble(g, w, h, look.face, look.vein);
    else if (style === 'wood') wood(g, w, h, look.face, 17, 260);
    else if (style === 'ceramic') {
      // سيراميك أخضر مصقول (قرار المالك — ليس رخاماً): بلاطات 4×3، سحب زجاجية داخل البلاطة بلا عروق، وفواصل غائرة واضحة
      const rnd = seeded(31), tones = ['#1e5542', '#143d2e', '#236048', '#123527', '#1b4a38', '#174434', '#205740', '#153d2f'], clouds = ['#2a6a4e', '#0f2e22', '#22604a', '#2f7355'];
      g.fillStyle = '#173b2d'; g.fillRect(0, 0, w, h);
      const cw = w / 4, ch = h / 3;
      for (let ty2 = 0; ty2 < 3; ty2++) for (let tx2 = 0; tx2 < 4; tx2++) { g.fillStyle = tones[(tx2 * 3 + ty2 * 5 + ((tx2 + ty2) % 2)) % tones.length]; g.fillRect(tx2 * cw, ty2 * ch, cw + 1, ch + 1); }
      for (let i = 0; i < 340; i++) { const tx2 = Math.floor(rnd() * 4), ty2 = Math.floor(rnd() * 3); g.fillStyle = clouds[i % clouds.length]; g.globalAlpha = 0.07 + rnd() * 0.09; g.beginPath(); g.ellipse(tx2 * cw + rnd() * cw, ty2 * ch + rnd() * ch, 24 + rnd() * 120, 12 + rnd() * 60, rnd() * Math.PI, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (let i = 0; i < 2400; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(220,245,230,.05)' : 'rgba(3,12,8,.06)'; g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); }
      g.strokeStyle = 'rgba(3,14,9,.72)'; g.lineWidth = 4.2;
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * cw, 0); g.lineTo(i * cw, h); g.stroke(); }
      for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(0, i * ch); g.lineTo(w, i * ch); g.stroke(); }
      g.strokeStyle = 'rgba(205,255,225,.14)'; g.lineWidth = 1.1;
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * cw + 2.6, 0); g.lineTo(i * cw + 2.6, h); g.stroke(); }
      for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(0, i * ch + 2.6); g.lineTo(w, i * ch + 2.6); g.stroke(); }
      const sheen = g.createLinearGradient(0, h, w, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.42, 'rgba(255,255,255,.07)'); sheen.addColorStop(0.58, 'rgba(255,255,255,.07)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sheen; g.fillRect(0, 0, w, h);
    }
    else carpet(g, w, h, look.face, look.ink, '#f4ecd8');
    // ظل خفيف قرب الحواف
    const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = look.ink; g.fillStyle = look.ink; g.lineCap = 'round';
    const lw = Math.max(2, R * 0.13 * k);
    const rect = (x, y, ww, hh, lw2) => { g.lineWidth = lw2; g.strokeRect(X(x), Y(y), ww * k, hh * k); };
    if (T.ink === 'frame') {
      /* المرجع الباكستاني (صورة المستخدم): إطار مزدوج يحيط باللعب، دوائر صغيرة عند أركانه الأربعة،
         أربعة أقطار تنتهي بسهم إلى الداخل، ودائرة وسطى بداخلها نجمة ثمانية الاتجاهات */
      const ly = T.baseY - R * 1.05, bx = T.W / 2 - R * 1.15, by = T.H / 2 - R * 1.15, lx = T.baseX + R * 0.6;
      const sq = Math.min(bx, by), i2 = R * 0.5;
      g.lineWidth = lw; g.strokeRect(X(-sq), Y(-sq), sq * 2 * k, sq * 2 * k);
      g.lineWidth = lw * 0.45; g.strokeRect(X(-sq + i2), Y(-sq + i2), (sq - i2) * 2 * k, (sq - i2) * 2 * k);
      // دوائر صغيرة عند أركان الإطار المزدوج
      g.globalAlpha = 0.95;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        g.beginPath(); g.arc(X(sx * (sq - i2 * 1.6)), Y(sy * (sq - i2 * 1.6)), R * 0.34 * k, 0, 7); g.lineWidth = lw * 0.7; g.stroke();
      }
      // أربعة أقطار من الأركان إلى الداخل تنتهي بسهم
      const a0 = sq - i2 * 2.6, a1 = sq * 0.42;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x0 = X(sx * a0), y0 = Y(sy * a0), x1 = X(sx * a1), y1 = Y(sy * a1);
        g.lineWidth = lw * 0.7; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        // رأس السهم: ضلعان قصيران حول نهاية القطر في اتجاه المركز
        const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, al = R * 0.85 * k, aw = R * 0.42 * k;
        g.beginPath(); g.moveTo(x1 - ux * al - uy * aw, y1 - uy * al + ux * aw); g.lineTo(x1, y1); g.lineTo(x1 - ux * al + uy * aw, y1 - uy * al - ux * aw); g.stroke();
      }
      // دائرة وسطى بداخلها نجمة ثمانية الاتجاهات (بوصلة)
      const cr = R * 2.5;
      g.lineWidth = lw * 0.8; g.beginPath(); g.arc(X(0), Y(0), cr * k, 0, 7); g.stroke();
      g.lineWidth = lw * 0.4; g.beginPath(); g.arc(X(0), Y(0), cr * 0.78 * k, 0, 7); g.stroke();
      g.lineWidth = lw * 0.55; g.beginPath();
      for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2 - Math.PI / 2, rr = (i % 2 ? cr * 0.3 : cr * 0.94) * k; const px2 = X(0) + Math.cos(an) * rr, py2 = Y(0) + Math.sin(an) * rr; i ? g.lineTo(px2, py2) : g.moveTo(px2, py2); }
      g.closePath(); g.stroke();
      // خطا الرمي قرب الحافتين
      for (const s2 of [0, 1]) {
        const y = s2 ? -T.baseY : T.baseY;
        g.lineWidth = lw * 0.7; g.beginPath(); g.moveTo(X(-lx), Y(y)); g.lineTo(X(lx), Y(y)); g.stroke();
        for (const e of [-1, 1]) { g.lineWidth = lw; g.beginPath(); g.moveTo(X(e * lx), Y(y - R * 0.45)); g.lineTo(X(e * lx), Y(y + R * 0.45)); g.stroke(); }
      }
      // نقاط صغيرة على الحافة قرب كل جيب مثل الصورة المرجعية
      g.globalAlpha = 0.8;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(X(sx * (T.W / 2 - R * (2.4 + i * 0.7))), Y(sy * (T.H / 2 - R * 0.62)), R * 0.1 * k, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      void rect; void ly;
    } else if (T.ink === 'diamond') {
      // إيراني: ماسة في الوسط وخط رمي مزدوج على الضلعين الطويلين
      /* ميدالية إيرانية نباتية وفق الصورة التصورية: بتلات حمراء حول نجمة، محاطة بحلقتين،
         وتتكرر زخارف صغيرة عند الأركان؛ تبقى مبدئية حتى يصل مرجع موثوق */
      const RED = '#a3221c', mr = R * 4.6;
      g.lineWidth = lw;
      const d = T.W / 2 - R * 1.6, dy = T.H / 2 - R * 1.6;
      g.beginPath(); g.moveTo(X(-d), Y(0)); g.lineTo(X(0), Y(-dy)); g.lineTo(X(d), Y(0)); g.lineTo(X(0), Y(dy)); g.closePath(); g.stroke();
      g.lineWidth = lw * 0.5; g.beginPath(); g.moveTo(X(-d + R * 0.7), Y(0)); g.lineTo(X(0), Y(-dy + R * 0.4)); g.lineTo(X(d - R * 0.7), Y(0)); g.lineTo(X(0), Y(dy - R * 0.4)); g.closePath(); g.stroke();
      // حلقتا الميدالية
      g.lineWidth = lw * 0.8; g.beginPath(); g.arc(X(0), Y(0), mr * k, 0, 7); g.stroke();
      g.lineWidth = lw * 0.45; g.beginPath(); g.arc(X(0), Y(0), mr * 0.8 * k, 0, 7); g.stroke();
      // ١٢ بتلة حمراء حول المركز
      g.fillStyle = RED; g.globalAlpha = 0.9;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.save(); g.translate(X(0), Y(0)); g.rotate(a);
        g.beginPath(); g.ellipse(mr * 0.52 * k, 0, mr * 0.3 * k, mr * 0.13 * k, 0, 0, 7); g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
      // نجمة ثمانية مركزية
      g.fillStyle = RED; g.beginPath();
      for (let i = 0; i <= 16; i++) { const a = (i / 8) * Math.PI - Math.PI / 2, rr = (i % 2 ? mr * 0.16 : mr * 0.3) * k; const px2 = X(0) + Math.cos(a) * rr, py2 = Y(0) + Math.sin(a) * rr; i ? g.lineTo(px2, py2) : g.moveTo(px2, py2); }
      g.closePath(); g.fill();
      g.fillStyle = look.ink; g.beginPath(); g.arc(X(0), Y(0), R * 0.22 * k, 0, 7); g.fill();
      // زخارف أركان صغيرة: وريدات حمراء
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cxp = X(sx * (T.W / 2 - R * 2.6)), cyp = Y(sy * (T.H / 2 - R * 2.6));
        g.fillStyle = RED; g.globalAlpha = 0.85;
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.save(); g.translate(cxp, cyp); g.rotate(a); g.beginPath(); g.ellipse(R * 0.42 * k, 0, R * 0.26 * k, R * 0.11 * k, 0, 0, 7); g.fill(); g.restore(); }
        g.globalAlpha = 1; g.fillStyle = look.ink; g.beginPath(); g.arc(cxp, cyp, R * 0.16 * k, 0, 7); g.fill();
      }
      for (const s of [0, 1]) {
        const y = s ? -T.baseY : T.baseY;
        for (const o of [-1, 1]) { g.lineWidth = lw; g.beginPath(); g.moveTo(X(-T.baseX), Y(y + o * R * 0.42)); g.lineTo(X(T.baseX), Y(y + o * R * 0.42)); g.stroke(); }
        for (const e of [-1, 1]) { g.beginPath(); g.arc(X(e * T.baseX), Y(y), R * 0.42 * k, 0, 7); g.fillStyle = '#a3221c'; g.fill(); g.strokeStyle = look.ink; g.lineWidth = lw * 0.5; g.stroke(); }
      }
      // إطار منقوش يمر خلف خطي الرمي
      const ix = T.W / 2 - R * 0.75, iy = T.H / 2 - R * 0.75; g.lineWidth = lw * 0.6; g.strokeRect(X(-ix), Y(-iy), ix * 2 * k, iy * 2 * k);
      const n = Math.floor((T.W / 2 - T.pocketScale * R * 2.2) / (R * 1.6));
      for (let i = -n; i <= n; i++) { g.beginPath(); g.moveTo(X(i * R * 1.6 - R * 0.4), Y(-iy + R * 0.75)); g.lineTo(X(i * R * 1.6), Y(-iy + R * 0.35)); g.lineTo(X(i * R * 1.6 + R * 0.4), Y(-iy + R * 0.75)); g.stroke(); g.beginPath(); g.moveTo(X(i * R * 1.6 - R * 0.4), Y(iy - R * 0.75)); g.lineTo(X(i * R * 1.6), Y(iy - R * 0.35)); g.lineTo(X(i * R * 1.6 + R * 0.4), Y(iy - R * 0.75)); g.stroke(); }
    } else if (T.ink === 'royal') {
      // خطوط رويال ماربل من الفيديو المرجعي: إطار مزدوج، أقطار بأسهم مفرغة إلى الداخل، دائرة مركزية مزدوجة، خطا لاعبين مزدوجان بشرطتين
      const inset1 = R * 1.05, inset2 = R * 1.85;
      g.lineWidth = lw; g.strokeRect(X(-T.W / 2 + inset1), Y(-T.H / 2 + inset1), (T.W - inset1 * 2) * k, (T.H - inset1 * 2) * k);
      g.lineWidth = lw * 0.5; g.strokeRect(X(-T.W / 2 + inset2), Y(-T.H / 2 + inset2), (T.W - inset2 * 2) * k, (T.H - inset2 * 2) * k);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x0 = -sx * (T.W / 2 - inset2), y0 = -sy * (T.H / 2 - inset2);
        g.lineWidth = lw * 0.8; g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(sx * R * 1.55), Y(sy * R * 1.55)); g.stroke();
        const ax = x0 * 0.38, ay = y0 * 0.38, dx = -x0, dy = -y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, al = R * 1.5 * k, aw = R * 0.85 * k;
        g.beginPath(); g.moveTo(X(ax) + ux * al, Y(ay) + uy * al); g.lineTo(X(ax) - uy * aw, Y(ay) + ux * aw); g.lineTo(X(ax) + uy * aw, Y(ay) - ux * aw); g.closePath(); g.stroke();
      }
      g.lineWidth = lw * 0.9; g.beginPath(); g.arc(X(0), Y(0), R * 3.1 * k, 0, 7); g.stroke();
      g.lineWidth = lw * 0.55; g.beginPath(); g.arc(X(0), Y(0), R * 1.55 * k, 0, 7); g.stroke();
      for (const s2 of [1, -1]) {
        for (const o of [-1, 1]) { g.lineWidth = lw * 0.8; g.beginPath(); g.moveTo(X(-T.baseX), Y(s2 * T.baseY + o * R * 0.38)); g.lineTo(X(T.baseX), Y(s2 * T.baseY + o * R * 0.38)); g.stroke(); }
        for (const e of [-1, 1]) { g.lineWidth = lw; g.beginPath(); g.moveTo(X(e * T.baseX), Y(s2 * T.baseY - R * 0.85)); g.lineTo(X(e * T.baseX), Y(s2 * T.baseY + R * 0.85)); g.stroke(); }
      }
    } else {
      /* كردي: تصميم مستقل — ميدالية مركزية مضلعة تحيط بدائرة الأقراص، زخارف أركان هندسية،
         وشريط محفور على طول الحافتين، وخطا رمي على الضلعين القصيرين */
      g.lineWidth = lw;
      const r0 = T.R * 5.6;
      g.beginPath(); g.arc(X(0), Y(0), r0 * k, 0, 7); g.stroke();
      // ميدالية: مضلعان متداخلان حول الدائرة
      const poly = (n, rad, rot, wid) => { g.lineWidth = wid; g.beginPath(); for (let i = 0; i < n; i++) { const a2 = rot + (i / n) * Math.PI * 2, px2 = X(Math.cos(a2) * rad), py2 = Y(Math.sin(a2) * rad); i ? g.lineTo(px2, py2) : g.moveTo(px2, py2); } g.closePath(); g.stroke(); };
      poly(8, r0 + R * 1.5, Math.PI / 8, lw * 0.6);
      poly(8, r0 + R * 1.5, 0, lw * 0.6);
      g.lineWidth = lw * 0.4; g.beginPath(); g.arc(X(0), Y(0), (r0 + R * 2.3) * k, 0, 7); g.stroke();
      // أشعة قصيرة بين الميدالية والدائرة
      g.lineWidth = lw * 0.5;
      for (let i = 0; i < 16; i++) { const a2 = (i / 16) * Math.PI * 2; g.beginPath(); g.moveTo(X(Math.cos(a2) * (r0 + R * 0.35)), Y(Math.sin(a2) * (r0 + R * 0.35))); g.lineTo(X(Math.cos(a2) * (r0 + R * 0.95)), Y(Math.sin(a2) * (r0 + R * 0.95))); g.stroke(); }
      // زخارف الأركان: معيّنات متدرجة داخل كل ركن
      const cx = T.W / 2 - R * 1.2, cy = T.H / 2 - R * 1.2;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        for (let j = 0; j < 3; j++) {
          const rr = R * (1.5 - j * 0.42), ox = cx - R * 1.6 - j * R * 0.5, oy = cy - R * 1.6 - j * R * 0.5;
          g.lineWidth = lw * 0.45; g.beginPath();
          g.moveTo(X(sx * ox), Y(sy * (oy - rr))); g.lineTo(X(sx * (ox + rr)), Y(sy * oy)); g.lineTo(X(sx * ox), Y(sy * (oy + rr))); g.lineTo(X(sx * (ox - rr)), Y(sy * oy)); g.closePath(); g.stroke();
        }
      }
      // شريط محفور على طول الحافتين الطويلتين: مثلثات متعاكسة
      const nTri = Math.max(4, Math.floor((T.H - R * 8) / (R * 1.6)));
      g.lineWidth = lw * 0.4;
      for (const sx of [-1, 1]) for (let i = 0; i < nTri; i++) {
        const yy = -T.H / 2 + R * 4 + i * ((T.H - R * 8) / (nTri - 1));
        g.beginPath(); g.moveTo(X(sx * (T.W / 2 - R * 1.5)), Y(yy - R * 0.5)); g.lineTo(X(sx * (T.W / 2 - R * 2.3)), Y(yy)); g.lineTo(X(sx * (T.W / 2 - R * 1.5)), Y(yy + R * 0.5)); g.stroke();
      }
      // خطا الرمي على الضلعين القصيرين مع علامات نحاسية عند الطرفين
      for (const s2 of [2, 3]) {
        const x = s2 === 2 ? -T.baseY : T.baseY;
        for (const o of [-1, 1]) { g.lineWidth = lw; g.beginPath(); g.moveTo(X(x + o * R * 0.42), Y(-T.baseX)); g.lineTo(X(x + o * R * 0.42), Y(T.baseX)); g.stroke(); }
        for (const e of [-1, 1]) { g.fillStyle = '#c99a46'; g.beginPath(); g.arc(X(x), Y(e * T.baseX), R * 0.45 * k, 0, 7); g.fill(); g.strokeStyle = look.ink; g.lineWidth = lw * 0.5; g.stroke(); }
      }
    }
    void rect;
  });
}

/* يبني اللوح كله داخل المشهد: يعيد [نصف العرض، نصف الطول، ارتفاع الإطار] */
export function buildGiantBoard(view, T, look, style, pocketsOn = true) {
  const scene = view.scene, W = T.W, H = T.H, R = T.R, rail = T.rail * R, th = T.depth * R, f = Math.min(1, 4 / R) * 0.9;
  const faceMat = style === 'ceramic'
    ? new THREE.MeshPhysicalMaterial({ map: faceTexture(T, look, style), roughness: 0.27, clearcoat: 0.9, clearcoatRoughness: 0.2, envMapIntensity: 1.05 })
    : std({ map: faceTexture(T, look, style), roughness: style === 'marble' ? 0.2 : style === 'wood' ? 0.42 : 0.92, metalness: 0, envMapIntensity: style === 'marble' ? 0.9 : 0.4 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), faceMat);
  face.rotation.x = -Math.PI / 2; face.receiveShadow = true; scene.add(face);
  // إطار سميك من أربع قطع، تترك فتحات الجيوب عند الزوايا
  const fm = std({ map: tex(2048, 256, (g, w, h) => wood(g, w, h, look.frame, 5, 280)), roughness: 0.28, metalness: 0.04 });
  const rimM = std({ color: look.rim, roughness: style === 'marble' ? 0.35 : 0.5, metalness: 0.05 });
  const bw = Math.max(0.25, R * 0.22);
  const capM = std({ color: '#6e3a1c', roughness: 0.3, metalness: 0.03, envMapIntensity: 0.6 });
  const block = (len, x, z, rot) => {
    const m = box(len, th, rail, fm, x, th / 2 - bw, z); m.rotation.y = rot; scene.add(m);
    const cer = style === 'ceramic', ox = cer && rot ? Math.sign(x) * rail * 0.2 : 0, oz = cer && !rot ? Math.sign(z) * rail * 0.2 : 0;
    const c = box(len, bw * 0.9, cer ? rail * 0.34 : rail * 0.45, cer ? capM : rimM, x + ox, th - bw * 1.45, z + oz); c.rotation.y = rot; scene.add(c);
  };
  const cut = pocketsOn ? (T.pocketScale + 0.62) * R * 1.2 : 0; // دون جيوب: إطارات كاملة متصلة بلا فتحات زوايا
  block(W - cut * 2, 0, -(H / 2 + rail * 0.34), 0); block(W - cut * 2, 0, H / 2 + rail * 0.34, 0);
  block(H - cut * 2, -(W / 2 + rail * 0.34), 0, Math.PI / 2); block(H - cut * 2, W / 2 + rail * 0.34, 0, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cs = style === 'ceramic' ? rail * 0.85 : rail * 0.7;
    const c = box(cs, th * 1.04, cs, fm, sx * (W / 2 + rail * 0.3), th / 2 - bw * 1.1, sz * (H / 2 + rail * 0.3)); scene.add(c);
    if (style === 'ceramic') scene.add(box(cs * 0.8, bw * 0.7, cs * 0.8, capM, sx * (W / 2 + rail * 0.3), th - bw * 0.8, sz * (H / 2 + rail * 0.3)));
  }
  // برشامات معدنية على الإطارات الطويلة (كما في الفيديو المرجعي)
  if (style === 'ceramic') {
    const rivetM = std({ color: '#4c463f', metalness: 0.85, roughness: 0.35 });
    for (const zSide of [-1, 1]) for (const fx of [-0.42, -0.14, 0.14, 0.42]) {
      const rv = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.14, R * 0.17, R * 0.12, 16), rivetM);
      rv.position.set(fx * W, th - bw + R * 0.04, zSide * (H / 2 + rail * 0.34)); rv.castShadow = true; scene.add(rv);
    }
  }
  // زوايا معدنية ببراغي على الإطار الخشبي (كما في الصورة المرجعية)
  if (style === 'marble' || style === 'ceramic') {
    const plate = std({ color: style === 'ceramic' ? '#8a7a5c' : '#8d8b83', metalness: 0.85, roughness: 0.35 }), screw = std({ color: '#3b3a36', metalness: 0.9, roughness: 0.3 });
    const pw = rail * (style === 'ceramic' ? 0.8 : 0.92), pt = R * 0.07, py = th - bw * 1.0 + pt;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px2 = sx * (W / 2 + rail * 0.18), pz2 = sz * (H / 2 + rail * 0.18);
      scene.add(box(pw, pt, pw, plate, px2, py, pz2));
      for (const ox of [-1, 1]) for (const oz of [-1, 1]) {
        const sc = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.075, R * 0.075, pt * 1.6, 10), screw);
        sc.position.set(px2 + ox * pw * 0.3, py + pt * 0.4, pz2 + oz * pw * 0.3); scene.add(sc);
      }
    }
  }
  // الجيوب: فتحة داكنة داخل السطح وطوق مزخرف عند الحافة الخارجية
  const black = std({ color: '#050403', roughness: 1 }), ring = std({ color: style === 'marble' || style === 'ceramic' ? '#b08d57' : look.rim, roughness: style === 'marble' ? 0.28 : style === 'ceramic' ? 0.3 : 0.5, metalness: style === 'marble' || style === 'ceramic' ? 0.85 : 0.15 });
  for (const p of pocketsOn ? T.pockets : []) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(p.r * 1.02, 36), black); hole.rotation.x = -Math.PI / 2; hole.position.set(p.x, style === 'ceramic' ? -th * 0.3 : 0.05, p.y); scene.add(hole);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(p.r * 1.04, style === 'ceramic' ? R * 0.16 : R * 0.09, 10, 44), ring); rim.rotation.x = Math.PI / 2; rim.position.set(p.x, 0.12, p.y); rim.castShadow = true; scene.add(rim);
    if (style === 'marble') for (let i = 0; i < 20; i++) { const an = (i / 20) * Math.PI * 2, d2 = p.r * 1.42; const dot = new THREE.Mesh(new THREE.CircleGeometry(R * 0.075, 8), ring); dot.rotation.x = -Math.PI / 2; dot.position.set(p.x + Math.cos(an) * d2, 0.11, p.y + Math.sin(an) * d2); scene.add(dot); }
    // جيب جلدي خارج الإطار
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.98, p.r * 0.78, style === 'ceramic' ? th * 1.0 : th * 0.8, 28, 1, true), std({ color: '#0b0806', roughness: 0.7, side: THREE.BackSide }));
    cup.position.set(p.x, style === 'ceramic' ? -th * 0.35 : -th * 0.1, p.y); scene.add(cup);
  }
  // جسم اللوح والأرجل أو المنضدة
  scene.add(box(W + rail * 1.7, R * 0.5, H + rail * 1.7, fm, 0, -R * 0.3, 0));
  if (style === 'carpet') {
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, H * 1.9), std({ map: tex(512, 512, (g, w, h) => carpet(g, w, h, '#2a1a14', look.ink, '#4a2a20')), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.y = -R * 0.6; rug.receiveShadow = true; scene.add(rug);
  } else if (style === 'ceramic') {
    const legM = std({ color: '#4a2412', roughness: 0.5 }), legH = H * 0.5 - R * 0.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) scene.add(box(R * 3.4, legH, R * 3.4, legM, sx * (W / 2 - R * 1.9), -R * 0.55 - legH / 2, sz * (H / 2 - R * 1.9)));
  } else {
    const stand = std({ map: tex(256, 256, (g, w, h) => (style === 'marble' ? marble(g, w, h, '#cfc8ba', '#9a917f', 4) : wood(g, w, h, '#3a2414', 3, 60))), roughness: 0.6 });
    scene.add(box(W + rail * 1.2, H * 0.5, H + rail * 1.2, stand, 0, -H * 0.25 - R * 0.5, 0));
  }
  return [W / 2 + rail * 0.7, H / 2 + rail * 0.7, th - bw * 1.4, f];
}

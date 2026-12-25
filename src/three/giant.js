// رسم اللوح الضخم الإقليمي: سطح رخامي أو خشبي أو سجادة، وإطار سميك، وخطوط كل نمط
import * as THREE from 'three';

export const tex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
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
  // عروق رخام هادئة: منحنيات ناعمة متداخلة بشفافية منخفضة
  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = i % 3 ? `${vein}${['10', '16', '1e'][i % 3]}` : 'rgba(235,245,238,.07)';
    ctx.lineWidth = 2 + r() * r() * r() * 30;
    let x = -20, y = r() * h;
    ctx.beginPath(); ctx.moveTo(x, y);
    const amp = 0.02 + r() * 0.035;
    for (; x <= w + 20; x += 24) { y = Math.max(0, Math.min(h, y + Math.sin(x * amp + i * 1.7) * 9 + Math.sin(x * amp * 0.37 + i) * 14)); ctx.lineTo(x, y); }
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
  const px = Math.min(1536, Math.round((1024 * T.W) / Math.max(T.W, T.H))), w = Math.round((px * T.W) / Math.max(T.W, T.H)), h = Math.round((px * T.H) / Math.max(T.W, T.H)), k = px / Math.max(T.W, T.H), R = T.R;
  return tex(w, h, (g) => {
    const X = (v) => (v + T.W / 2) * k, Y = (v) => (v + T.H / 2) * k;
    if (style === 'marble') marble(g, w, h, look.face, look.vein);
    else if (style === 'wood') wood(g, w, h, look.face, 17, 260);
    else carpet(g, w, h, look.face, look.ink, '#f4ecd8');
    // ظل خفيف قرب الحواف
    const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = look.ink; g.fillStyle = look.ink; g.lineCap = 'round';
    const lw = Math.max(2, R * 0.13 * k);
    const rect = (x, y, ww, hh, lw2) => { g.lineWidth = lw2; g.strokeRect(X(x), Y(y), ww * k, hh * k); };
    if (T.ink === 'frame') {
      // مرجع باكستاني: خط مزدوج يحيط باللعب ودوائر صغيرة عند أطرافه، وشكل هندسي في إحدى الزوايا
      const bx = T.W / 2 - R * 1.1, by = T.H / 2 - R * 1.1, ly = T.baseY - R * 1.05, lx = T.baseX + R * 0.6; // الإطار حول الوسط لا يقطع خطي الرمي
      rect(-bx, -ly, bx * 2, ly * 2, lw); rect(-bx + R * 0.45, -ly + R * 0.45, (bx - R * 0.45) * 2, (ly - R * 0.45) * 2, lw * 0.4);
      g.globalAlpha = 0.9;
      // أربع نقط صغيرة على الحافة قرب كل جيب مثل الصورة المرجعية
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(X(sx * (bx - R * (1.9 + i * 0.62))), Y(sy * (T.H / 2 - R * 0.55)), R * 0.1 * k, 0, 7); g.fill(); }
      // مثلث ودائرة صغيرة قرب الزاوية العليا اليسرى مثل الصورة المرجعية
      g.beginPath(); g.moveTo(X(-bx + R * 0.9), Y(-ly + R * 0.9)); g.lineTo(X(-bx + R * 2.5), Y(-ly + R * 0.9)); g.lineTo(X(-bx + R * 0.9), Y(-ly + R * 2.5)); g.closePath(); g.lineWidth = lw; g.stroke();
      g.beginPath(); g.arc(X(-bx + R * 3.3), Y(-ly + R * 1.4), R * 0.5 * k, 0, 7); g.stroke();
      // هلال خفيف
      g.globalAlpha = 0.14; g.beginPath(); g.arc(X(bx - R * 2.6), Y(-R * 0.4), R * 1.3 * k, 0.6, 5.4); g.lineWidth = R * 0.22 * k; g.stroke(); g.globalAlpha = 1;
      // خط الرمي قريب من الحافة: خط متصل بين علامتين قصيرتين عند الطرفين
      for (const s of [0, 1]) {
        const y = s ? -T.baseY : T.baseY;
        g.lineWidth = lw * 0.7; g.beginPath(); g.moveTo(X(-lx), Y(y)); g.lineTo(X(lx), Y(y)); g.stroke();
        for (const e of [-1, 1]) { g.lineWidth = lw; g.beginPath(); g.moveTo(X(e * lx), Y(y - R * 0.45)); g.lineTo(X(e * lx), Y(y + R * 0.45)); g.stroke(); }
      }
    } else if (T.ink === 'diamond') {
      // إيراني: ماسة في الوسط وخط رمي مزدوج على الضلعين الطويلين
      g.lineWidth = lw;
      const d = T.W / 2 - R * 1.6, dy = T.H / 2 - R * 1.6;
      g.beginPath(); g.moveTo(X(-d), Y(0)); g.lineTo(X(0), Y(-dy)); g.lineTo(X(d), Y(0)); g.lineTo(X(0), Y(dy)); g.closePath(); g.stroke();
      g.lineWidth = lw * 0.5; g.beginPath(); g.moveTo(X(-d + R * 0.7), Y(0)); g.lineTo(X(0), Y(-dy + R * 0.4)); g.lineTo(X(d - R * 0.7), Y(0)); g.lineTo(X(0), Y(dy - R * 0.4)); g.closePath(); g.stroke();
      for (const s of [0, 1]) {
        const y = s ? -T.baseY : T.baseY;
        for (const o of [-1, 1]) { g.lineWidth = lw; g.beginPath(); g.moveTo(X(-T.baseX), Y(y + o * R * 0.42)); g.lineTo(X(T.baseX), Y(y + o * R * 0.42)); g.stroke(); }
        for (const e of [-1, 1]) { g.beginPath(); g.arc(X(e * T.baseX), Y(y), R * 0.42 * k, 0, 7); g.fillStyle = '#a3221c'; g.fill(); g.strokeStyle = look.ink; g.lineWidth = lw * 0.5; g.stroke(); }
      }
      // إطار منقوش يمر خلف خطي الرمي
      const ix = T.W / 2 - R * 0.75, iy = T.H / 2 - R * 0.75; g.lineWidth = lw * 0.6; g.strokeRect(X(-ix), Y(-iy), ix * 2 * k, iy * 2 * k);
      const n = Math.floor((T.W / 2 - T.pocketScale * R * 2.2) / (R * 1.6));
      for (let i = -n; i <= n; i++) { g.beginPath(); g.moveTo(X(i * R * 1.6 - R * 0.4), Y(-iy + R * 0.75)); g.lineTo(X(i * R * 1.6), Y(-iy + R * 0.35)); g.lineTo(X(i * R * 1.6 + R * 0.4), Y(-iy + R * 0.75)); g.stroke(); g.beginPath(); g.moveTo(X(i * R * 1.6 - R * 0.4), Y(iy - R * 0.75)); g.lineTo(X(i * R * 1.6), Y(iy - R * 0.35)); g.lineTo(X(i * R * 1.6 + R * 0.4), Y(iy - R * 0.75)); g.stroke(); }
    } else {
      // كردي: خط رمي على الضلعين القصيرين (يسار ويمين) ونجمة وسطى تحيط بدائرة الأقراص
      g.lineWidth = lw;
      const r0 = T.R * 5.6;
      g.beginPath(); g.arc(X(0), Y(0), r0 * k, 0, 7); g.stroke();
      g.lineWidth = lw * 0.6;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.moveTo(X(Math.cos(a) * (r0 + R * 0.5)), Y(Math.sin(a) * (r0 + R * 0.5))); g.lineTo(X(Math.cos(a) * (r0 + R * 1.3)), Y(Math.sin(a) * (r0 + R * 1.3))); g.stroke(); }
      for (const s of [2, 3]) {
        const x = s === 2 ? -T.baseY : T.baseY;
        for (const o of [-1, 1]) { g.lineWidth = lw; g.beginPath(); g.moveTo(X(x + o * R * 0.42), Y(-T.baseX)); g.lineTo(X(x + o * R * 0.42), Y(T.baseX)); g.stroke(); }
        for (const e of [-1, 1]) { g.fillStyle = '#1f8a4c'; g.beginPath(); g.arc(X(x), Y(e * T.baseX), R * 0.45 * k, 0, 7); g.fill(); g.strokeStyle = look.ink; g.lineWidth = lw * 0.5; g.stroke(); }
      }
    }
    void rect;
  });
}

/* يبني اللوح كله داخل المشهد: يعيد [نصف العرض، نصف الطول، ارتفاع الإطار] */
export function buildGiantBoard(view, T, look, style) {
  const scene = view.scene, W = T.W, H = T.H, R = T.R, rail = T.rail * R, th = T.depth * R, f = Math.min(1, 4 / R) * 0.9;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), std({ map: faceTexture(T, look, style), roughness: style === 'marble' ? 0.2 : style === 'wood' ? 0.42 : 0.92, metalness: 0, envMapIntensity: style === 'marble' ? 0.9 : 0.4 }));
  face.rotation.x = -Math.PI / 2; face.receiveShadow = true; scene.add(face);
  // إطار سميك من أربع قطع، تترك فتحات الجيوب عند الزوايا
  const fm = std({ map: tex(1024, 128, (g, w, h) => wood(g, w, h, look.frame, 5, 200)), roughness: 0.28, metalness: 0.04 });
  const rimM = std({ color: look.rim, roughness: style === 'marble' ? 0.35 : 0.5, metalness: 0.05 });
  const bw = Math.max(0.25, R * 0.22);
  const block = (len, x, z, rot) => { const m = box(len, th, rail, fm, x, th / 2 - bw, z); m.rotation.y = rot; scene.add(m); const c = box(len, bw * 0.9, rail * 0.45, rimM, x, th - bw * 1.45, z); c.rotation.y = rot; scene.add(c); };
  const cut = (T.pocketScale + 0.62) * R * 1.2;
  block(W - cut * 2, 0, -(H / 2 + rail * 0.34), 0); block(W - cut * 2, 0, H / 2 + rail * 0.34, 0);
  block(H - cut * 2, -(W / 2 + rail * 0.34), 0, Math.PI / 2); block(H - cut * 2, W / 2 + rail * 0.34, 0, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = box(rail * 0.7, th * 1.04, rail * 0.7, fm, sx * (W / 2 + rail * 0.3), th / 2 - bw * 1.1, sz * (H / 2 + rail * 0.3)); scene.add(c);
  }
  // الجيوب: فتحة داكنة داخل السطح وطوق عند الحافة الخارجية
  const black = std({ color: '#050403', roughness: 1 }), ring = std({ color: style === 'marble' ? '#151a18' : look.rim, roughness: 0.5, metalness: 0.15 });
  for (const p of T.pockets) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(p.r * 1.02, 36), black); hole.rotation.x = -Math.PI / 2; hole.position.set(p.x, 0.05, p.y); scene.add(hole);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(p.r * 1.04, R * 0.07, 8, 40), ring); rim.rotation.x = Math.PI / 2; rim.position.set(p.x, 0.1, p.y); scene.add(rim);
    // جيب جلدي خارج الإطار
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.95, p.r * 0.75, th * 0.8, 28, 1, true), std({ color: '#0b0806', roughness: 0.7, side: THREE.BackSide }));
    cup.position.set(p.x, -th * 0.1, p.y); scene.add(cup);
  }
  // جسم اللوح والأرجل أو المنضدة
  scene.add(box(W + rail * 1.7, R * 0.5, H + rail * 1.7, fm, 0, -R * 0.3, 0));
  if (style === 'carpet') {
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, H * 1.9), std({ map: tex(512, 512, (g, w, h) => carpet(g, w, h, look.face, look.ink, '#f4ecd8')), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.y = -R * 0.6; rug.receiveShadow = true; scene.add(rug);
  } else {
    const stand = std({ map: tex(256, 256, (g, w, h) => (style === 'marble' ? marble(g, w, h, '#cfc8ba', '#9a917f', 4) : wood(g, w, h, '#3a2414', 3, 60))), roughness: 0.6 });
    scene.add(box(W + rail * 1.2, H * 0.5, H + rail * 1.2, stand, 0, -H * 0.25 - R * 0.5, 0));
  }
  return [W / 2 + rail * 0.7, H / 2 + rail * 0.7, th - bw * 1.4, f];
}

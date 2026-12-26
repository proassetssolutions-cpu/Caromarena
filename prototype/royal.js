// النسخة النهائية المستقلة من ROYAL MARBLE CARROM (تطبيق منفصل يُبنى كملف واحد — انظر build-standalone.mjs).
// المقاسات النهائية المعتمدة من المالك بوحدة نصف قطر القطعة وتُضرب في R=2.2 سم للعرض. الفيزياء الحلقية مفعّلة افتراضياً.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { tex, wood, seeded, std, box } from '../src/three/giant.js';
import { giant, step, contain, DT, ball } from '../src/engine/physics.js';

/* معالم النموذج الأولي (مبدئية — انظر docs/ROYAL-MARBLE-PHASE-A.md) */
const T = giant({ id: 'royalproto', R: 2.2, W: 52, H: 36, striker: 2.6, mass: 1, strikerM: 3.4, pocket: 1.5, corner: 1.15, base: 13.5, baseX: 16, rail: 4.5, depth: 1.9, seat: 'h', ink: 'royal', roll: 26, ballE: 0.9, railE: 0.68, max: 150 });
const R = T.R, W2 = T.W / 2, H2 = T.H / 2;

const canvas = document.getElementById('c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (err) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#ffe9b0;background:#140c05;font-family:system-ui,sans-serif;font-size:18px;text-align:center;padding:24px;z-index:99';
  d.textContent = 'المتصفح لا يدعم WebGL اللازم لعرض النموذج الأولي. جرّب متصفحاً أحدث.';
  (document.body || document.documentElement).appendChild(d);
  throw err;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#14100c');
scene.fog = new THREE.Fog('#14100c', 420, 900);
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(38, 1, 1, 2000);

scene.add(new THREE.HemisphereLight('#fff1da', '#2a1a10', 0.55));
const key = new THREE.DirectionalLight('#ffe7c4', 1.9);
key.position.set(-70, 130, 45); key.castShadow = true;
Object.assign(key.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 20, far: 380 });
key.shadow.camera.updateProjectionMatrix();
key.shadow.mapSize.setScalar(2048); key.shadow.radius = 2; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.15;
scene.add(key);
for (const [x, c] of [[-80, '#ffd9a0'], [80, '#bcd4ff']]) { const p = new THREE.PointLight(c, 3200, 0, 2); p.position.set(x, 70, -55); scene.add(p); }

/* ---------- وجه السيراميك الأخضر المصقول مع خطوط الفيديو ---------- */
function faceTexture() {
  const k = 2048 / T.W, w = 2048, h = Math.round(T.H * k);
  return tex(w, h, (g) => {
    const rnd = seeded(31);
    const X = (v) => (v + W2) * k, Y = (v) => (v + H2) * k;
    // سيراميك أخضر مصقول (قرار المالك — ليس رخاماً): بلاطات كبيرة 4×3 بدرجات هادئة لكل بلاطة،
    // سحب زجاجية خفيفة داخل البلاطة بلا عروق رخامية، وفواصل غائرة واضحة لكن أنيقة. السطح الفيزيائي يبقى مستوياً.
    g.fillStyle = '#173b2d'; g.fillRect(0, 0, w, h);
    const tileTones = ['#1b4a38', '#174434', '#1d5040', '#153d2f', '#1a4735', '#194234', '#1c4c39', '#164034'];
    const tCols = 4, tRows = 3, cw = w / tCols, ch = h / tRows;
    for (let ty2 = 0; ty2 < tRows; ty2++) for (let tx2 = 0; tx2 < tCols; tx2++) {
      g.fillStyle = tileTones[(tx2 * 3 + ty2 * 5 + ((tx2 + ty2) % 2)) % tileTones.length];
      g.fillRect(tx2 * cw, ty2 * ch, cw + 1, ch + 1);
    }
    // سحب لونية زجاجية ناعمة داخل حدود كل بلاطة
    const cloudTones = ['#2a6a4e', '#0f2e22', '#22604a', '#2f7355'];
    for (let i = 0; i < 340; i++) {
      const tx2 = Math.floor(rnd() * tCols), ty2 = Math.floor(rnd() * tRows);
      g.fillStyle = cloudTones[i % cloudTones.length]; g.globalAlpha = 0.05 + rnd() * 0.07;
      g.beginPath();
      g.ellipse(tx2 * cw + rnd() * cw, ty2 * ch + rnd() * ch, 24 + rnd() * 120, 12 + rnd() * 60, rnd() * Math.PI, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    // رذاذ معدني خفيف جداً داخل التزجيج
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(220,245,230,.05)' : 'rgba(3,12,8,.06)';
      g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6);
    }
    // فواصل البلاطات: غائر داكن + لمسة ضوء رفيعة على حافته (واضحة وأنيقة، قابلة للتعديل)
    g.strokeStyle = 'rgba(3,14,9,.60)'; g.lineWidth = 3.4;
    for (let i = 1; i < tCols; i++) { g.beginPath(); g.moveTo(i * cw, 0); g.lineTo(i * cw, h); g.stroke(); }
    for (let i = 1; i < tRows; i++) { g.beginPath(); g.moveTo(0, i * ch); g.lineTo(w, i * ch); g.stroke(); }
    g.strokeStyle = 'rgba(205,255,225,.14)'; g.lineWidth = 1.1;
    for (let i = 1; i < tCols; i++) { g.beginPath(); g.moveTo(i * cw + 2.6, 0); g.lineTo(i * cw + 2.6, h); g.stroke(); }
    for (let i = 1; i < tRows; i++) { g.beginPath(); g.moveTo(0, i * ch + 2.6); g.lineTo(w, i * ch + 2.6); g.stroke(); }
    // لمعة مصقولة قطرية خفيفة
    const gr = g.createLinearGradient(0, h, w, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.42, 'rgba(255,255,255,.055)'); gr.addColorStop(0.58, 'rgba(255,255,255,.055)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);

    /* الخطوط البيضاء كما في الفيديو: إطار مزدوج، قطران بأسهم إلى الداخل، دائرة مركزية، خطا لاعبين مزدوجان */
    g.strokeStyle = '#f0ead8'; g.fillStyle = '#f0ead8'; g.lineCap = 'round';
    const lw = Math.max(2.4, R * 0.16 * k);
    const inset1 = R * 1.05, inset2 = R * 1.85;
    g.lineWidth = lw; g.strokeRect(X(-W2 + inset1), Y(-H2 + inset1), (T.W - inset1 * 2) * k, (T.H - inset1 * 2) * k);
    g.lineWidth = lw * 0.5; g.strokeRect(X(-W2 + inset2), Y(-H2 + inset2), (T.W - inset2 * 2) * k, (T.H - inset2 * 2) * k);
    // القطران
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x0 = -sx * (W2 - inset2), y0 = -sy * (H2 - inset2);
      g.lineWidth = lw * 0.8; g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(sx * R * 1.55), Y(sy * R * 1.55)); g.stroke();
      // رأس سهم مفرغ عند ٦٢٪ من القطر يشير إلى المركز
      const ax = x0 * 0.38, ay = y0 * 0.38, dx = -x0, dy = -y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const al = R * 1.5 * k, aw = R * 0.85 * k;
      g.beginPath();
      g.moveTo(X(ax) + ux * al, Y(ay) + uy * al);
      g.lineTo(X(ax) - uy * aw, Y(ay) + ux * aw);
      g.lineTo(X(ax) + uy * aw, Y(ay) - ux * aw);
      g.closePath(); g.stroke();
    }
    // الدائرة المركزية المزدوجة الصغيرة
    g.lineWidth = lw * 0.9; g.beginPath(); g.arc(X(0), Y(0), R * 3.1 * k, 0, 7); g.stroke();
    g.lineWidth = lw * 0.55; g.beginPath(); g.arc(X(0), Y(0), R * 1.55 * k, 0, 7); g.stroke();
    // خطا اللاعبين المزدوجان على الضلعين الطويلين مع شرطتين عند الطرفين
    for (const s of [1, -1]) {
      for (const o of [-1, 1]) {
        g.lineWidth = lw * 0.8; g.beginPath();
        g.moveTo(X(-T.baseX), Y(s * T.baseY + o * R * 0.38)); g.lineTo(X(T.baseX), Y(s * T.baseY + o * R * 0.38)); g.stroke();
      }
      for (const e of [-1, 1]) {
        g.lineWidth = lw; g.beginPath();
        g.moveTo(X(e * T.baseX), Y(s * T.baseY - R * 0.85)); g.lineTo(X(e * T.baseX), Y(s * T.baseY + R * 0.85)); g.stroke();
      }
    }
  });
}

/* ---------- الطاولة: سيراميك + إطار خشبي عريض + جيوب + برشامات ---------- */
const face = new THREE.Mesh(new THREE.PlaneGeometry(T.W, T.H),
  new THREE.MeshPhysicalMaterial({ map: faceTexture(), roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.22, envMapIntensity: 0.9 }));
face.rotation.x = -Math.PI / 2; face.position.y = 0.04; face.receiveShadow = true; scene.add(face);

const fw = T.rail * R, fh = 4.4; // عرض الإطار وارتفاعه فوق السطح (سم)
const woodMat = std({ map: tex(2048, 320, (g, w, h) => wood(g, w, h, '#7c3b1f', 5, 320)), roughness: 0.34, metalness: 0.03, envMapIntensity: 0.5 });
const woodTop = std({ color: '#8a4826', roughness: 0.3, metalness: 0.03, envMapIntensity: 0.6 });
const brass = std({ color: '#b08d57', metalness: 0.85, roughness: 0.34 });
const darkMetal = std({ color: '#55504a', metalness: 0.9, roughness: 0.32 });
const cut = (T.pocketScale + 0.62) * R * 1.2;
const railBox = (len, x, z, rot) => {
  const grp = new THREE.Group();
  const m = box(len, fh, fw, woodMat, 0, fh / 2 - 0.7, 0); grp.add(m);
  const cap = box(len, 0.7, fw * 0.42, woodTop, 0, fh - 0.7, -fw * 0.24); grp.add(cap);
  grp.position.set(x, 0, z); grp.rotation.y = rot; scene.add(grp);
};
railBox(T.W - cut * 2, 0, -(H2 + fw * 0.34), 0);
railBox(T.W - cut * 2, 0, H2 + fw * 0.34, 0);
railBox(T.H - cut * 2, -(W2 + fw * 0.34), 0, Math.PI / 2);
railBox(T.H - cut * 2, W2 + fw * 0.34, 0, Math.PI / 2);
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  scene.add(box(fw * 0.78, fh * 1.02, fw * 0.78, woodMat, sx * (W2 + fw * 0.3), fh / 2 - 0.75, sz * (H2 + fw * 0.3)));
  // غطاء زاوية معدني رقيق مستوٍ مع سطح كتلة الزاوية (مبدئي — الشريط الفاتح في الفيديو عند زاوية بعيدة واحدة)
  scene.add(box(fw * 0.6, 0.35, fw * 0.6, woodTop, sx * (W2 + fw * 0.3), fh - 0.54, sz * (H2 + fw * 0.3)));
}
// برشامات معدنية على سطح الإطار
for (const zSide of [-1, 1]) for (const fx of [-0.42, -0.14, 0.14, 0.42]) {
  const rv = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 0.35, 16), darkMetal);
  rv.position.set(fx * T.W, fh - 0.68, zSide * (H2 + fw * 0.34)); rv.castShadow = true; scene.add(rv);
}
// الجيوب (مبدئية — وجودها يحتاج تأكيد المالك) في مجموعة قابلة للإخفاء للمقارنة دون جيوب
const pocketGroup = new THREE.Group(); scene.add(pocketGroup);
const blackMat = std({ color: '#050403', roughness: 1 });
for (const p of T.pockets) {
  const hole = new THREE.Mesh(new THREE.CircleGeometry(p.r * 1.04, 36), blackMat);
  hole.rotation.x = -Math.PI / 2; hole.position.set(p.x, 0.07, p.y); pocketGroup.add(hole);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.98, p.r * 0.8, 3.4, 28, 1, true), std({ color: '#0a0806', roughness: 0.85, side: THREE.BackSide }));
  wall.position.set(p.x, -1.6, p.y); pocketGroup.add(wall);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(p.r * 1.06, 0.42, 10, 44), brass);
  rim.rotation.x = Math.PI / 2; rim.position.set(p.x, 0.16, p.y); rim.castShadow = true; pocketGroup.add(rim);
}
/* نسخة دون جيوب (للمقارنة البصرية فقط — ليست تصميماً نهائياً):
   حشوات زوايا خشبية تغلق فجوة الجيب بين نهايتي الإطار وكتلة الزاوية، بلا فتحات ولا أطواق */
const noPocketGroup = new THREE.Group(); noPocketGroup.visible = false; scene.add(noPocketGroup);
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const xRailEnd = W2 - cut, xOuter = W2 + fw * 0.69, zRailEnd = H2 - cut, zOuter = H2 + fw * 0.69;
  const lenX = xOuter - xRailEnd, lenZ = zOuter - zRailEnd;
  const depH = fw * 0.84, depV = fw * 0.84;
  const fh1 = fh - 0.12, fh2 = fh - 0.24;
  const hFill = box(lenX, fh1, depH, woodMat, sx * (xRailEnd + lenX / 2), fh1 / 2 - 0.7, sz * (H2 + depH / 2));
  noPocketGroup.add(hFill);
  const hCap = box(lenX, 0.62, fw * 0.42, woodTop, sx * (xRailEnd + lenX / 2), fh1 - 0.7 + 0.31, sz * (H2 + depH / 2));
  noPocketGroup.add(hCap);
  const vFill = box(depV, fh2, lenZ, woodMat, sx * (W2 + depV / 2), fh2 / 2 - 0.7, sz * (zRailEnd + lenZ / 2));
  noPocketGroup.add(vFill);
  const vCap = box(fw * 0.42, 0.62, lenZ, woodTop, sx * (W2 + depV / 2), fh2 - 0.7 + 0.31, sz * (zRailEnd + lenZ / 2));
  noPocketGroup.add(vCap);
}
const TNoPockets = { ...T, pockets: [] };
let pocketsOn = true;
function setPockets(on) {
  pocketsOn = !!on;
  pocketGroup.visible = pocketsOn;
  noPocketGroup.visible = !pocketsOn;
  updState();
}
function updState(flickSpeed) {
  const el = document.getElementById('stateLine');
  if (!el) return;
  if (flickSpeed !== undefined) updState.last = flickSpeed;
  el.textContent = `فيزياء حلقية: ${annulusOn ? 'تعمل' : 'إيقاف'} · الوضع: ${pocketsOn ? 'مع جيوب' : 'دون جيوب'} · سرعة آخر إفلات: ${updState.last ?? '—'}`;
}
// جسم الطاولة والأرجل والأرضية
scene.add(box(T.W + fw * 1.7, 6.5, T.H + fw * 1.7, std({ color: '#331a0d', roughness: 0.62 }), 0, -3.4, 0));
const legMat = std({ color: '#4a2412', roughness: 0.5 });
for (const sx of [-1, 1]) for (const sz of [-1, 1]) scene.add(box(8, 44, 8, legMat, sx * (W2 - 4), -28, sz * (H2 - 4)));
const floor = new THREE.Mesh(new THREE.CircleGeometry(420, 48), std({ color: '#191410', roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -50; floor.receiveShadow = true; scene.add(floor);
const rug = new THREE.Mesh(new THREE.PlaneGeometry(T.W * 2.1, T.H * 2.5), std({ color: '#33231a', roughness: 1 }));
rug.rotation.x = -Math.PI / 2; rug.position.y = -49.8; rug.receiveShadow = true; scene.add(rug);

/* ---------- القطع والحلقة ---------- */
function coinTexture(kind) {
  const col = kind === 'w' ? '#e9e0bc' : kind === 'q' ? '#c81f2c' : '#17181a';
  const ring = kind === 'b' ? '#c9a45c' : kind === 'q' ? '#f2d38a' : '#a4834e';
  return tex(256, 256, (g) => {
    g.fillStyle = col; g.fillRect(0, 0, 256, 256);
    const gr = g.createRadialGradient(100, 92, 8, 128, 128, 130);
    gr.addColorStop(0, 'rgba(255,255,255,.20)'); gr.addColorStop(1, 'rgba(0,0,0,.18)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = ring; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 72, 0, 7); g.stroke();
    g.fillStyle = ring; g.beginPath(); g.arc(128, 128, kind === 'q' ? 26 : 15, 0, 7); g.fill();
    if (kind === 'q') { g.fillStyle = col; g.beginPath(); g.arc(128, 128, 11, 0, 7); g.fill(); }
  });
}
const coinMats = {};
for (const k of ['w', 'b', 'q']) {
  coinMats[k] = {
    top: new THREE.MeshPhysicalMaterial({ map: coinTexture(k), roughness: 0.32, clearcoat: 0.65, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }),
    side: new THREE.MeshPhysicalMaterial({ color: k === 'w' ? '#d8cc9e' : k === 'q' ? '#a81a26' : '#232427', roughness: 0.4, clearcoat: 0.4, envMapIntensity: 0.6 }),
  };
}
const coinGeo = new THREE.CylinderGeometry(R, R * 0.97, 0.95, 44);
const ringGeo = new THREE.TorusGeometry(T.strikerR - 0.85, 0.85, 22, 72);
const ringMat = new THREE.MeshPhysicalMaterial({ color: '#a51fb8', roughness: 0.27, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.18, envMapIntensity: 1.15 });
const ringInner = new THREE.MeshPhysicalMaterial({ color: '#7c148e', roughness: 0.38, metalness: 0.1, clearcoat: 0.7, envMapIntensity: 0.9 });

let balls = [], meshes = new Map(), dropT = new Map();
const ringOf = (n, gapUnits, offA) => { const rad = (gapUnits / (2 * Math.sin(Math.PI / n))) * R; return Array.from({ length: n }, (_, i) => { const a = offA + (i / n) * Math.PI * 2; return { x: Math.cos(a) * rad, y: Math.sin(a) * rad }; }); };
function reset() {
  balls = [];
  let id = 1;
  const add = (kind, x, y) => balls.push(ball(id++, kind, x, y, kind === 's' ? T.strikerR : R, kind === 's' ? T.strikerM : T.coinM));
  add('q', 0, 0);
  ringOf(6, 2.05, Math.PI / 6).forEach((c, i) => add(i % 2 ? 'b' : 'w', c.x, c.y));
  ringOf(12, 2.05, Math.PI / 12).forEach((c, i) => add(i % 2 ? 'w' : 'b', c.x, c.y)); // تدوير 15°: تشابك منتظم بلا تداخل (نفس تشكيلة الإصدار النهائي)
  add('s', -8, T.baseY);
  for (const m of meshes.values()) scene.remove(m);
  meshes.clear(); dropT.clear();
  for (const b of balls) {
    let m;
    if (b.kind === 's') {
      m = new THREE.Group();
      const tor = new THREE.Mesh(ringGeo, ringMat); tor.rotation.x = Math.PI / 2; tor.scale.set(1, 1, 0.58); tor.castShadow = tor.receiveShadow = true; m.add(tor);
      const groove = new THREE.Mesh(new THREE.TorusGeometry(T.strikerR - 0.85, 0.86, 12, 72), ringInner);
      groove.rotation.x = Math.PI / 2; groove.scale.set(0.965, 0.965, 0.3); groove.position.y = 0.34; m.add(groove);
      m.userData.h = 0.52;
    } else {
      m = new THREE.Mesh(coinGeo, [coinMats[b.kind].side, coinMats[b.kind].top, coinMats[b.kind].side]);
      m.castShadow = m.receiveShadow = true; m.userData.h = 0.5;
    }
    meshes.set(b.id, m); scene.add(m);
  }
  syncMeshes(0);
}
function syncMeshes(dt) {
  for (const b of balls) {
    const m = meshes.get(b.id); if (!m) continue;
    if (!b.on) {
      const t = (dropT.get(b.id) || 0) + dt;
      dropT.set(b.id, t);
      m.position.y = m.userData.h - t * 9;
      m.scale.setScalar(Math.max(0.55, 1 - t * 1.4));
      if (t > 0.42) m.visible = false;
      continue;
    }
    m.visible = true; m.scale.setScalar(1);
    m.position.set(b.x, m.userData.h, b.y);
  }
}

/* ---------- الكاميرا ---------- */
let camPos = new THREE.Vector3(0, 150, 0.01), camLook = new THREE.Vector3(0, 0, 0), clipOrbit = false, az = 0;
function setCam(name) {
  clipOrbit = false;
  const P = (x, y, z, lx = 0, ly = 0, lz = 0) => { camPos.set(x, y, z); camLook.set(lx, ly, lz); };
  if (name === 'top') P(0, 158, 0.01);
  else if (name === 'seated') P(0, 70, 66, 0, 0, 5); // جلوس قريب مع ظهور الجيوب الأربعة كاملة (أُخضع للمعاينة 2025-12-25)
  else if (name === 'side') P(122, 20, 0, 0, 2, 0);
  else if (name.startsWith('cornerClose')) {
    // لقطة عمودية قريبة من جيب زاوية واحدة لإثبات الفتحة الفعلية في التصميم الحالي
    const pk = T.pockets[Number(name.slice(11)) || 0];
    P(pk.x * 1.32, 33, pk.y * 1.5, pk.x * 0.9, 0, pk.y * 0.9);
  }
  else if (name.startsWith('corner')) {
    const a = Math.PI / 4 + Number(name.slice(6)) * Math.PI / 2, d = 162, el = 0.68;
    P(Math.cos(a) * d * Math.cos(el), d * Math.sin(el), Math.sin(a) * d * Math.cos(el));
  }
  else if (name === 'ringTop') P(-8, 36, 29.72, -8, 0, 29.7);
  else if (name === 'ringSide') P(12, 17, 52, -8, 0.9, 29.7);
  else if (name === 'ringSideProfile') P(-32, 4.2, 29.7, -8, 0.9, 29.7);
  else if (name === 'closeWood') P(W2 + 30, 52, H2 + 52, W2 - 6, 0, H2 - 6);
  else if (name === 'closeCoins') P(-24, 60, 80, -3, 0, 13);
  applyCam();
}
function applyCam() { camera.position.copy(camPos); camera.lookAt(camLook); }
function orbitCam(dt) {
  az += dt * 0.16;
  const d = 132, el = 0.62;
  camPos.set(Math.sin(az) * d * Math.cos(el), d * Math.sin(el), Math.cos(az) * d * Math.cos(el));
  camLook.set(0, 0, 0); applyCam();
}

/* ---------- الضربة والتشغيل ---------- */
function shoot() {
  const s = balls.find((b) => b.kind === 's');
  if (!s || !s.on) return;
  const tx = 3, ty = -3, dx = tx - s.x, dy = ty - s.y, L = Math.hypot(dx, dy), sp = 310;
  s.vx = (dx / L) * sp; s.vy = (dy / L) * sp;
  clipOrbit = true; az = 0;
}
const ev = [];
let acc = 0, last = performance.now(), moving = true, frozen = false, renderOn = true;
/* === اختبار حلقي تجريبي داخل النموذج المستقل فقط (غير مدمج في محرك اللعبة) ===
   الحلقة: خارج Ro (نصف قطر المضرب الحالي) وفتحة داخلية Ri=Ro-1.7 (قيم عرضية مؤقتة من مجسّم النموذج).
   القرص حر داخل الفتحة ما دام d < Ri-r، ويصطدم بالشريط عند الحافة الخارجية أو الداخلية. */
let annulusOn = true;
const RING_RO = T.strikerR, RING_RI = T.strikerR - 1.7, RING_RM = (RING_RO + RING_RI) / 2;
function physStep() {
  return annulusOn ? stepAnnulus(balls, pocketsOn ? T : TNoPockets, ev)
                    : step(balls, pocketsOn ? T : TNoPockets, ev);
}
function stepAnnulus(bs, t, evl) {
  for (const b of bs) {
    if (!b.on || (!b.vx && !b.vy)) continue;
    const v = Math.hypot(b.vx, b.vy), n = v - t.roll * DT;
    if (n <= 0.35) { b.vx = b.vy = b.sx = b.sy = b.z = 0; continue; }
    const k = n / v; b.vx *= k; b.vy *= k; b.sx = b.vx; b.sy = b.vy;
    b.x += b.vx * DT; b.y += b.vy * DT;
    for (const p of t.pockets) {
      const dx = b.x - p.x, dy = b.y - p.y;
      if (dx * dx + dy * dy < p.r * p.r) { b.on = false; b.vx = b.vy = b.sx = b.sy = b.z = 0; b.x = p.x; b.y = p.y; evl.push({ t: 'pot', a: b.id }); break; }
    }
    if (!b.on) continue;
    const mx = t.W / 2 - b.r, my = t.H / 2 - b.r;
    if (b.x > mx) { if (b.vx > 0) { if (b.vx > 6) evl.push({ t: 'rail', a: b.id }); b.vx = -b.vx * t.railE; } b.x = mx; }
    else if (b.x < -mx) { if (b.vx < 0) { if (-b.vx > 6) evl.push({ t: 'rail', a: b.id }); b.vx = -b.vx * t.railE; } b.x = -mx; }
    if (b.y > my) { if (b.vy > 0) { if (b.vy > 6) evl.push({ t: 'rail', a: b.id }); b.vy = -b.vy * t.railE; } b.y = my; }
    else if (b.y < -my) { if (b.vy < 0) { if (-b.vy > 6) evl.push({ t: 'rail', a: b.id }); b.vy = -b.vy * t.railE; } b.y = -my; }
  }
  for (let i = 0; i < bs.length; i++) {
    const a = bs[i]; if (!a.on || a.kind === 's') continue;
    for (let j = i + 1; j < bs.length; j++) {
      const b = bs[j]; if (!b.on || b.kind === 's') continue;
      const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d;
      const push = (min - d) / (a.m + b.m);
      a.x -= nx * push * b.m; a.y -= ny * push * b.m; b.x += nx * push * a.m; b.y += ny * push * a.m;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const J = ((1 + t.ballE) * rel) / (1 / a.m + 1 / b.m);
      a.vx -= (J / a.m) * nx; a.vy -= (J / a.m) * ny; b.vx += (J / b.m) * nx; b.vy += (J / b.m) * ny;
      a.sx = a.vx; a.sy = a.vy; b.sx = b.vx; b.sy = b.vy;
      evl.push({ t: 'hit', a: a.id, b: b.id, v: rel });
    }
  }
  const s = bs.find((b) => b.kind === 's');
  if (s && s.on) {
    for (const c of bs) {
      if (c === s || !c.on) continue;
      const dx = c.x - s.x, dy = c.y - s.y, d = Math.hypot(dx, dy);
      if (d < 1e-9 || d < RING_RI - c.r || d > RING_RO + c.r) continue;
      const nx = dx / d, ny = dy / d, outer = d >= RING_RM;
      const target = outer ? RING_RO + c.r : RING_RI - c.r;
      c.x = s.x + nx * target; c.y = s.y + ny * target;
      const u = (c.vx - s.vx) * nx + (c.vy - s.vy) * ny;
      const closing = outer ? -u : u;
      if (closing <= 0) continue;
      const J = (1 + t.ballE) * closing / (1 / c.m + 1 / s.m);
      const cx = outer ? nx : -nx, cy = outer ? ny : -ny;
      c.vx += (J / c.m) * cx; c.vy += (J / c.m) * cy;
      s.vx -= (J / s.m) * cx; s.vy -= (J / s.m) * cy;
      c.sx = c.vx; c.sy = c.vy; s.sx = s.vx; s.sy = s.vy;
      evl.push({ t: 'hit', a: s.id, b: c.id, ring: outer ? 'outer' : 'inner', v: closing });
    }
  }
  for (const b of bs) if (b.on) contain(b, t, evl);
  return bs.some((b) => b.on && (b.vx || b.vy));
}
function setAnnulus(v) {
  annulusOn = !!v;
  const btn = document.getElementById('annulusBtn');
  if (btn) btn.textContent = annulusOn ? 'فيزياء حلقية: تعمل' : 'فيزياء حلقية: إيقاف';
  updState();
}
let dragging = false, dragTarget = null, dragOffset = { x: 0, y: 0 }, dragSamples = [];
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit3 = new THREE.Vector3();
function pointerWorld(e) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
  raycaster.setFromCamera(ndc, camera);
  return raycaster.ray.intersectPlane(groundPlane, hit3) ? { x: hit3.x, y: hit3.z } : null;
}
canvas.addEventListener('pointerdown', (e) => {
  const s = balls.find((b) => b.kind === 's');
  if (!s || !s.on) return;
  const w = pointerWorld(e);
  if (!w || Math.hypot(w.x - s.x, w.y - s.y) > T.strikerR * 1.35) return;
  dragging = true;
  dragOffset = { x: s.x - w.x, y: s.y - w.y };
  dragTarget = { x: s.x, y: s.y };
  dragSamples = [{ x: s.x, y: s.y, t: performance.now() }];
  s.vx = s.vy = 0; clipOrbit = false;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* تجاهل */ }
  e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const s = balls.find((b) => b.kind === 's');
  if (!s) return;
  const limX = T.W / 2 - s.r, limY = T.H / 2 - s.r;
  const evs = (typeof e.getCoalescedEvents === 'function' && e.getCoalescedEvents().length) ? e.getCoalescedEvents() : [e];
  for (const ce of evs) {
    const w = pointerWorld(ce);
    if (!w) continue;
    const tx = Math.max(-limX, Math.min(limX, w.x + dragOffset.x));
    const ty = Math.max(-limY, Math.min(limY, w.y + dragOffset.y));
    dragTarget = { x: tx, y: ty };
    dragSamples.push({ x: tx, y: ty, t: ce.timeStamp });
    if (dragSamples.length > 64) dragSamples.shift();
  }
});
function endDrag() {
  if (!dragging) return;
  dragging = false;
  const s = balls.find((b) => b.kind === 's');
  if (s && s.on) {
    const now = performance.now();
    let rec = dragSamples.filter((p) => now - p.t <= 320);
    if (rec.length < 2 && dragSamples.length >= 2) {
      const tail = dragSamples.slice(-2);
      const dtAll = (tail[1].t - tail[0].t) / 1000;
      if (dtAll >= 0.03 && dtAll <= 0.5 && now - tail[1].t <= 350) rec = tail;
    }
    if (rec.length >= 2) {
      const L = rec[rec.length - 1];
      let m = rec.length - 1;
      while (m > 0 && Math.hypot(rec[m].x - L.x, rec[m].y - L.y) < 1e-6) m--;
      if (m > 0 && now - rec[m].t <= 220) {
        const M = rec[m];
        let a = M;
        for (let i = m - 1; i >= 0; i--) {
          const dx = M.x - rec[i].x, dy = M.y - rec[i].y;
          const px = rec[i + 1].x - rec[i].x, py = rec[i + 1].y - rec[i].y;
          if (dx * px + dy * py <= 0) break;
          a = rec[i];
        }
        const dt = (M.t - a.t) / 1000;
        if (dt >= 0.02 && (M.x !== a.x || M.y !== a.y)) {
          let vx = (M.x - a.x) / dt, vy = (M.y - a.y) / dt;
          const sp = Math.hypot(vx, vy);
          if (sp > T.max) { vx *= T.max / sp; vy *= T.max / sp; }
          s.vx = vx; s.vy = vy; s.sx = vx; s.sy = vy;
          updState(Math.round(Math.hypot(vx, vy)) + ' cm/s');
        }
      }
    }
  }
  dragTarget = null;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (dragging && dragTarget) {
    const ds = balls.find((b) => b.kind === 's');
    if (ds && ds.on) {
      const mvx = dragTarget.x - ds.x, mvy = dragTarget.y - ds.y, md = Math.hypot(mvx, mvy);
      if (md > 0) { const k = Math.min(1 - Math.exp(-dt * 30), Math.min(140 * dt, 2.8) / md); ds.x += mvx * k; ds.y += mvy * k; }
      ds.vx = ds.vy = 0;
      for (const c of balls) {
        if (c === ds || !c.on) continue;
        const dx = c.x - ds.x, dy = c.y - ds.y, d = Math.hypot(dx, dy);
        if (d < 1e-9 || d < RING_RI - c.r || d > RING_RO + c.r) continue;
        const target = (annulusOn && d < RING_RM) ? RING_RI - c.r : RING_RO + c.r;
        c.x = ds.x + (dx / d) * target; c.y = ds.y + (dy / d) * target;
      }
    }
  }
  if (!frozen && !dragging) {
    acc += dt;
    ev.length = 0;
    let guard = 0;
    while (acc >= DT && guard++ < 40) { moving = physStep(); acc -= DT; }
    if (guard >= 40) acc = 0;
  }
  syncMeshes(dt);
  if (clipOrbit) { orbitCam(dt); if (!moving) clipOrbit = false; }
  else applyCam();
  if (renderOn) renderer.render(scene, camera);
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect >= 1.45 ? 45 : Math.min(78, 2 * Math.atan(0.6014 / camera.aspect) * 180 / Math.PI);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => setCam(b.dataset.cam)));
document.getElementById('shoot').addEventListener('click', shoot);
document.getElementById('reset').addEventListener('click', reset);
document.getElementById('pocketsOnBtn')?.addEventListener('click', () => setPockets(true));
document.getElementById('pocketsOffBtn')?.addEventListener('click', () => setPockets(false));
document.getElementById('annulusBtn')?.addEventListener('click', () => setAnnulus(!annulusOn));

resize(); reset(); setCam('seated'); setAnnulus(true);
requestAnimationFrame(loop);
window.__royal = {
  ready: true, T, TNoPockets, setCam, shoot, reset, setPockets, setAnnulus, camera,
  get pocketsOn() { return pocketsOn; },
  get annulusOn() { return annulusOn; },
  get dragging() { return dragging; },
  get dragSamples() { return dragSamples.map((p) => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), t: Math.round(p.t) })); },
  get balls() { return balls; },
  stopAll() { for (const b of balls) b.vx = b.vy = 0; clipOrbit = false; },
  freeze(v) { frozen = !!v; },
  setRender(v) { renderOn = !!v; },
  setCamPos(x, y, z, lx = 0, ly = 0, lz = 0) { camPos.set(x, y, z); camLook.set(lx, ly, lz); clipOrbit = false; },
  get renderOn() { return renderOn; },
  stepN(n) { ev.length = 0; let m = false; for (let i = 0; i < n; i++) m = physStep() || m; syncMeshes(0); return m; },
};

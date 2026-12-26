// المشهد ثلاثي الأبعاد: الطاولة أو لوح الكيرم، الكرات، العصا، خطوط التصويب، الكاميرا
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TABLES } from '../engine/physics.js';
import { setupGiant, addRoom, applyRig, giantDiscTexture, CameraRig } from './giantview.js';
import { qOf } from './quality.js';
import { lightingById } from '../meta/world.js';

let MAX_ANISO = 8;
const tex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO; return t;
};
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function wood(ctx, w, h, base, seed = 7, n = 130) {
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
const BALL_COLORS = ['#f6f1e4', '#f2b611', '#1554b8', '#d42222', '#5b2a86', '#ef6a10', '#10813f', '#8a1c22', '#141214'];
const tint = (c, mode) => {
  if (!mode) return c;
  const col = new THREE.Color(c), h = {}; col.getHSL(h);
  if (mode === 'pastel') col.setHSL(h.h, h.s * 0.6, Math.min(0.78, h.l * 1.35 + 0.1));
  if (mode === 'neon') col.setHSL(h.h, 1, Math.max(0.5, h.l));
  if (mode === 'metal') col.setHSL(h.h, h.s * 0.75, h.l * 0.85);
  return '#' + col.getHexString();
};
export function ballTexture(n, mode) {
  return tex(512, 256, (g) => {
    const color = n === 0 ? BALL_COLORS[0] : tint(BALL_COLORS[n > 8 ? n - 8 : n], n === 8 ? null : mode);
    g.fillStyle = n > 8 ? '#f6f1e4' : color; g.fillRect(0, 0, 256, 128);
    if (n > 8) { g.fillStyle = color; g.fillRect(0, 30, 256, 68); }
    if (n === 0) { g.fillStyle = '#c4202c'; for (const x of [32, 160]) { g.beginPath(); g.arc(x, 64, 6, 0, 7); g.fill(); } return; }
    for (const x of [64, 192]) {
      g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(x, 64, 21, 0, 7); g.fill();
      g.fillStyle = '#111'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, 66);
    }
  });
}
function discTexture(color, ring, points = 0) {
  return tex(512, 512, (g) => {
    const n = 512, c = n / 2;
    g.fillStyle = color; g.fillRect(0, 0, n, n);
    const gr = g.createRadialGradient(c * 0.78, c * 0.72, 10, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,.20)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(0.85, 'rgba(0,0,0,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
    g.strokeStyle = 'rgba(58,32,8,.55)'; g.lineWidth = 9; g.beginPath(); g.arc(c, c, n * 0.475, 0, 7); g.stroke();
    g.strokeStyle = ring; g.lineWidth = 13; g.beginPath(); g.arc(c, c, n * 0.415, 0, 7); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(c, c, n * 0.335, 0, 7); g.stroke();
    if (points) {
      g.fillStyle = ring; g.strokeStyle = 'rgba(40,20,4,.5)'; g.lineWidth = 3; g.beginPath();
      for (let i = 0; i <= points * 2; i++) { const a = (i / points) * Math.PI, r = i % 2 ? n * 0.10 : n * 0.24; g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * r, c + Math.sin(a) * r); }
      g.fill(); g.stroke();
      g.fillStyle = 'rgba(30,16,4,.55)'; g.beginPath(); g.arc(c, c, n * 0.05, 0, 7); g.fill();
    } else {
      g.lineWidth = 5; g.beginPath(); g.arc(c, c, n * 0.13, 0, 7); g.stroke();
      g.fillStyle = ring; g.beginPath(); g.arc(c, c, n * 0.055, 0, 7); g.fill();
    }
  });
}
const std = (o) => new THREE.MeshStandardMaterial(o);
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
function slab(shape, depth, mat, y, bevel = 0.8) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20 });
  geo.rotateX(Math.PI / 2); geo.translate(0, y - bevel, 0);
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}
const roundRect = (path, w, h, r) => {
  path.moveTo(-w / 2 + r, -h / 2); path.lineTo(w / 2 - r, -h / 2); path.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); path.lineTo(w / 2, h / 2 - r); path.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  path.lineTo(-w / 2 + r, h / 2); path.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); path.lineTo(-w / 2, -h / 2 + r); path.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return path;
};

export class View {
  constructor(canvas, { game, look, quality = 'high', lighting = 'warm', giant = null, room = null, opponent = null, pocketsOn = true }) {
    this.q = qOf(quality); this.lamp = lightingById(lighting);
    this.game = game; this.giant = giant; this.carrom = game === 'carrom' || !!giant; this.T = TABLES[giant ? giant.id : this.carrom ? 'carrom' : 'pool']; this.look = look; this.quality = quality;
    this.pocketsOn = pocketsOn; this.rig = new CameraRig(); this.roomCfg = room; this.opponent = opponent; this.intro = giant ? 0.7 : room ? 1 : 0; this.introLen = this.intro; // افتتاح سينمائي قصير
    const R = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.q.aa, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!import.meta.env.VITE_E2E }));
    MAX_ANISO = Math.min(16, R.capabilities.getMaxAnisotropy() || 8);
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = this.lamp.exposure;
    R.shadowMap.enabled = this.q.shadow > 0; R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(R);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.scene.environmentIntensity = 0.32 * this.lamp.env * (this.q.env / 0.65);
    this.camera = new THREE.PerspectiveCamera(giant?.id === 'royalmarble' ? 46 : giant ? 40 : this.carrom ? 42 : 38, 1, 1, 3000); // مجال أوسع في الضخم = منظور أقرب وعمق حقيقي لا تسطيح تليفوتو
    this.unit = this.carrom ? 1 : 3; // مقياس الإضاءة والكاميرا
    const u = this.unit;
    const light = new THREE.DirectionalLight(this.lamp.dir, this.lamp.dirI * 1.12);
    light.position.set(-38 * u, 62 * u, 30 * u); light.castShadow = this.q.shadow > 0;
    const sh = light.shadow; sh.mapSize.setScalar(Math.max(256, this.q.shadow)); sh.radius = this.q.radius; sh.bias = -0.0003; sh.normalBias = 0.05 * u;
    Object.assign(sh.camera, { left: -55 * u, right: 55 * u, top: 50 * u, bottom: -50 * u, near: 10, far: 220 * u });
    sh.camera.updateProjectionMatrix();
    if (!setupGiant(this, giant)) {
      this.scene.add(light, new THREE.HemisphereLight(this.lamp.hemiSky, look.arena.a, this.lamp.hemiI * 0.55));
      const fill = new THREE.DirectionalLight(this.lamp.accB, 0.3); fill.position.set(35 * u, 38 * u, -25 * u); this.scene.add(fill);
      for (const [x, c] of [[-40, this.lamp.accA], [40, this.lamp.accB]]) { const p = new THREE.PointLight(c, 630 * u * u * this.lamp.accI, 0, 2); p.position.set(x * u, 40 * u, -30 * u); this.scene.add(p); }
      this.carrom ? this.buildBoard() : this.buildTable();
    }
    this.meshes = new Map(); this.drops = []; this.sparks = []; this.trail = [];
    this.buildCue(); this.buildGuide();
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.T.R * (this.carrom ? 0.4 : 1));
    this.plane.constant = -this.T.R * 0.4; // الكيرم يُمسك من وجه القرص العلوي
    this.mode = 'angle'; this.yaw = 0; this.focus = new THREE.Vector3(); this.want = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    this.first = true;
    if (room || giant) addRoom(this, room, 0, opponent);
    // الكاميرا تبدأ من منظور الجلوس في اللوح الضخم، ومن المنظور المائل في الكلاسيكي
    this.rig.preset(giant || room ? 'seated' : 'angle');
  }

  buildTable() {
    const { W, H } = this.T, L = this.look.table;
    const feltTex = tex(2048, 1024, (g, w, h) => {
      g.fillStyle = L.felt; g.fillRect(0, 0, w, h);
      const r = seeded(3); for (let i = 0; i < 16000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.06)'; g.fillRect(r() * w, r() * h, 2, 2); }
      const gr = g.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.6); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(w / 4, 0); g.lineTo(w / 4, h); g.stroke(); g.beginPath(); g.arc(w / 4, h / 2, 70, Math.PI / 2, Math.PI * 1.5); g.stroke();
    });
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(W + 14, H + 14), std({ map: feltTex, roughness: 0.95, envMapIntensity: 0.25 }));
    felt.rotation.x = -Math.PI / 2; felt.receiveShadow = true; this.scene.add(felt);
    const cushion = std({ color: new THREE.Color(L.felt).multiplyScalar(0.72), roughness: 0.85 });
    const wm = std({ map: tex(512, 128, (g, w, h) => wood(g, w, h, L.wood)), roughness: L.gold ? 0.25 : 0.34, metalness: L.gold ? 0.55 : 0.05 });
    const gold = std({ color: '#e7b850', metalness: 1, roughness: 0.25 });
    // حواف مطاطية بست قطع تترك فتحات الجيوب
    const cw = 4.6, h = 4.2;
    const rail = (len, x, z, rot) => {
      const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2 - cw, cw); s.lineTo(-len / 2 + cw, cw); s.closePath();
      const m = slab(s, h, cushion, h, 0.4); m.rotation.y = rot; m.position.set(x, 0, z); this.scene.add(m);
    };
    const lx = W / 2 - 5.8 - 6; // طول الحافة الطويلة بين جيبين
    for (const sx of [-1, 1]) {
      const cx = sx * (5.8 + lx / 2);
      rail(lx, cx, -H / 2 - cw, 0); rail(lx, cx, H / 2 + cw, Math.PI);
      rail(H - 14, sx * (W / 2 + cw), 0, sx < 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    const outer = roundRect(new THREE.Shape(), W + 34, H + 34, 12);
    outer.holes.push(roundRect(new THREE.Path(), W + 2 * cw, H + 2 * cw, 7));
    this.scene.add(slab(outer, 7, wm, h + 1.2, 1.4));
    const black = std({ color: '#050404', roughness: 0.9 }), leather = std({ color: '#17100d', roughness: 0.55 });
    for (const p of this.T.pockets) {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(p.r * 1.12, 32), black); hole.rotation.x = -Math.PI / 2; hole.position.set(p.x, 0.08, p.y); this.scene.add(hole);
      // بطانة جلدية على الجهة الخارجية من الجيب بحافة ذهبية
      const out = Math.atan2(Math.sign(p.y), Math.abs(p.x) < 1 ? 0 : Math.sign(p.x)), arc = Math.abs(p.x) < 1 ? Math.PI : Math.PI * 1.25;
      for (const [r, tube, y, mat] of [[p.r * 1.16, 1.25, h + 0.7, leather], [p.r * 1.16 + 1.45, 0.4, h + 1.15, gold]]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 40, arc), mat); rim.rotation.set(Math.PI / 2, 0, out - arc / 2); rim.position.set(p.x, y, p.y); rim.castShadow = true; this.scene.add(rim);
      }
    }
    const dot = new THREE.CircleGeometry(0.9, 4), dm = std({ color: '#fff3d0', metalness: 0.6, roughness: 0.3 });
    const diamond = (x, z) => { const d = new THREE.Mesh(dot, dm); d.rotation.x = -Math.PI / 2; d.position.set(x, h + 1.25, z); this.scene.add(d); };
    for (let i = 1; i < 8; i++) if (i !== 4) for (const s of [-1, 1]) diamond(-W / 2 + (i * W) / 8, s * (H / 2 + 11));
    for (let i = 1; i < 4; i++) for (const s of [-1, 1]) diamond(s * (W / 2 + 11), -H / 2 + (i * H) / 4);
    this.scene.add(box(W + 22, 16, H + 22, wm, 0, -9, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.scene.add(box(14, 60, 14, wm, sx * (W / 2 - 4), -46, sz * (H / 2 - 4)));
    this.floor(-76);
    this.outer = [W / 2 + 17, H / 2 + 17, h + 1.2];
  }

  buildBoard() {
    const { W, baseY, baseX, pockets } = this.T, L = this.look.board;
    const S = 2048, k = S / W, P = (v) => (v + W / 2) * k;
    const shade = (hex, f) => { const c = new THREE.Color(hex).multiplyScalar(f); return `rgb(${Math.min(255, Math.round(c.r * 255))},${Math.min(255, Math.round(c.g * 255))},${Math.min(255, Math.round(c.b * 255))})`; };
    const face = tex(S, S, (g) => {
      const r = seeded(11);
      const grad = g.createLinearGradient(0, 0, S, S * 0.7);
      grad.addColorStop(0, shade(L.face, 1.08)); grad.addColorStop(0.5, shade(L.face, 0.97)); grad.addColorStop(1, shade(L.face, 1.04));
      g.fillStyle = grad; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 150; i++) {
        g.fillStyle = r() < 0.5 ? `rgba(120,70,25,${0.03 + r() * 0.05})` : `rgba(255,240,200,${0.03 + r() * 0.06})`;
        g.beginPath(); g.ellipse(r() * S, r() * S, 90 + r() * 340, 60 + r() * 160, (r() - 0.5) * 0.25, 0, 7); g.fill();
      }
      g.lineCap = 'round';
      for (let i = 0; i < 120; i++) {
        const y0 = r() * S, ph = r() * 9, fr = 0.004 + r() * 0.004, amp = 2 + r() * 7;
        g.strokeStyle = r() < 0.62 ? `rgba(110,62,20,${0.05 + r() * 0.13})` : `rgba(255,238,196,${0.05 + r() * 0.11})`;
        g.lineWidth = 0.8 + r() * 3.2; g.beginPath();
        for (let x = -10; x <= S + 10; x += S / 14) { const yy = y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * 0.02 + ph * 2) * 1.5; x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy); }
        g.stroke();
      }
      for (let i = 0; i < 5; i++) { const cx = r() * S, cy = r() * S; for (let j = 0; j < 5; j++) { g.strokeStyle = `rgba(110,62,20,${0.08 - j * 0.012})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(cx, cy, 30 + j * 22, 12 + j * 9, 0, 0, 7); g.stroke(); } }
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,50,15,.05)' : 'rgba(255,246,220,.05)'; g.fillRect(r() * S, r() * S, 1.6, 1.6); }
      for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S, a = r() * 7, l = 20 + r() * 70; g.strokeStyle = r() < 0.5 ? 'rgba(255,244,214,.07)' : 'rgba(80,45,12,.06)'; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      const ink = 'rgba(74,34,6,.94)', red = '#b3242a';
      const circle = (x, y, rad, fill, wdt = 3) => { g.beginPath(); g.arc(P(x), P(y), rad * k, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } g.lineWidth = wdt; g.strokeStyle = ink; g.stroke(); };
      for (let side = 0; side < 4; side++) {
        g.save(); g.translate(S / 2, S / 2); g.rotate((side * Math.PI) / 2); g.translate(-S / 2, -S / 2);
        g.lineWidth = 9; g.strokeStyle = ink; g.beginPath(); g.moveTo(P(-baseX), P(baseY + 1.6)); g.lineTo(P(baseX), P(baseY + 1.6)); g.stroke();
        g.lineWidth = 4.5; g.beginPath(); g.moveTo(P(-baseX), P(baseY - 1.6)); g.lineTo(P(baseX), P(baseY - 1.6)); g.stroke();
        circle(-baseX, baseY, 1.6, red, 4); circle(baseX, baseY, 1.6, red, 4);
        g.lineWidth = 6; g.strokeStyle = ink; g.beginPath(); g.moveTo(P(13), P(13)); g.lineTo(P(30), P(30)); g.stroke();
        g.beginPath(); g.arc(P(16), P(16), 4.5 * k, -0.75 * Math.PI, 1.25 * Math.PI, true); g.stroke();
        g.restore();
      }
      circle(0, 0, 11.5, null, 9); circle(0, 0, 10.75, null, 3.5); circle(0, 0, 1.7, red, 3);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2; g.fillStyle = i % 2 ? red : '#4a2410'; g.beginPath(); g.moveTo(P(Math.cos(a) * 9.6), P(Math.sin(a) * 9.6));
        g.lineTo(P(Math.cos(a + 0.35) * 2.6), P(Math.sin(a + 0.35) * 2.6)); g.lineTo(P(Math.cos(a - 0.35) * 2.6), P(Math.sin(a - 0.35) * 2.6)); g.closePath(); g.fill();
        g.lineWidth = 3; g.strokeStyle = ink; g.stroke();
      }
      g.save(); g.shadowColor = 'rgba(58,28,2,.4)'; g.shadowBlur = 34; g.strokeStyle = 'rgba(58,28,2,.35)'; g.lineWidth = 3; g.strokeRect(14, 14, S - 28, S - 28); g.restore();
    });
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2, -W / 2); shape.lineTo(W / 2, -W / 2); shape.lineTo(W / 2, W / 2); shape.lineTo(-W / 2, W / 2); shape.closePath();
    const holeR = (p) => Math.min(p.r * 0.96, W / 2 - Math.abs(p.x) - 0.05, W / 2 - Math.abs(p.y) - 0.05); // الثقب داخل اللوح كلياً وإلا انهار التثليث
    for (const p of pockets) { const hole = new THREE.Path(); hole.absarc(p.x, p.y, holeR(p), 0, Math.PI * 2, true); shape.holes.push(hole); }
    const faceGeo = new THREE.ShapeGeometry(shape, 24);
    { const pos = faceGeo.attributes.position, uv = faceGeo.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + W / 2) / W, (pos.getY(i) + W / 2) / W); uv.needsUpdate = true; }
    const m = new THREE.Mesh(faceGeo, new THREE.MeshPhysicalMaterial({ map: face, bumpMap: face, bumpScale: 0.18, roughness: 0.46, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.5, envMapIntensity: 0.35 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; this.scene.add(m);
    const frameWood = (vertical, seed) => {
      const t = tex(vertical ? 256 : 1024, vertical ? 1024 : 256, (g, w, h) => {
        if (vertical) { g.translate(w / 2, h / 2); g.rotate(Math.PI / 2); g.translate(-h / 2, -w / 2); wood(g, h, w, L.frame, seed, 110); }
        else wood(g, w, h, L.frame, seed, 110);
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t;
    };
    const fmH = new THREE.MeshPhysicalMaterial({ map: frameWood(false, 5), roughness: 0.36, metalness: L.gold ? 0.35 : 0.04, clearcoat: 0.55, clearcoatRoughness: 0.34, envMapIntensity: 0.55 });
    const fmV = fmH.clone(); fmV.map = frameWood(true, 9);
    const cornerM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(L.frame).multiplyScalar(0.72), roughness: 0.42, metalness: L.gold ? 0.35 : 0.04, clearcoat: 0.4, clearcoatRoughness: 0.4, envMapIntensity: 0.45 });
    const gold = std({ color: '#d9a84e', metalness: 1, roughness: 0.28 });
    const fw = 6.5, fh = 4.2, fy = 0.9;
    const rail = (len, dep, x, z, mat) => { const mm = new THREE.Mesh(new THREE.BoxGeometry(len, fh, dep), mat); mm.position.set(x, fy, z); mm.castShadow = mm.receiveShadow = true; this.scene.add(mm); return mm; };
    rail(W + 13, fw, 0, -(W / 2 + fw / 2), fmH); rail(W + 13, fw, 0, W / 2 + fw / 2, fmH);
    rail(fw, W, -(W / 2 + fw / 2), 0, fmV); rail(fw, W, W / 2 + fw / 2, 0, fmV);
    const trim = roundRect(new THREE.Shape(), W + 1.1, W + 1.1, 2.8); trim.holes.push(roundRect(new THREE.Path(), W, W, 2.4));
    this.scene.add(slab(trim, 0.5, gold, 3.15, 0.1));
    const screwM = std({ color: '#6b4d1f', metalness: 1, roughness: 0.35 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = sx * (W / 2 + fw / 2), cz = sz * (W / 2 + fw / 2);
      const blk = new THREE.Mesh(new THREE.BoxGeometry(fw, 4.5, fw), cornerM); blk.position.set(cx, 0.95, cz); blk.castShadow = blk.receiveShadow = true; this.scene.add(blk);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.24, 5.4), gold); plate.position.set(cx, 3.32, cz); plate.castShadow = plate.receiveShadow = true; this.scene.add(plate);
      for (const ox of [-2.0, 2.0]) for (const oz of [-2.0, 2.0]) { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 16), screwM); sc.position.set(cx + ox, 3.5, cz + oz); sc.castShadow = true; this.scene.add(sc); }
    }
    const cupM = std({ color: '#0a0605', roughness: 0.95, side: THREE.DoubleSide });
    const lipM = std({ color: '#241105', roughness: 0.7 });
    for (const p of pockets) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(holeR(p), p.r * 0.66, 1.5, 36, 1, true), cupM); cup.position.set(p.x, -0.72, p.y); this.scene.add(cup);
      const bot = new THREE.Mesh(new THREE.CircleGeometry(p.r * 0.68, 36), cupM); bot.rotation.x = -Math.PI / 2; bot.position.set(p.x, -1.46, p.y); this.scene.add(bot);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.9, 0.16, 8, 36), lipM); lip.rotation.x = Math.PI / 2; lip.position.set(p.x, -0.12, p.y); this.scene.add(lip);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(p.r, 0.24, 10, 40), gold); rim.rotation.x = Math.PI / 2; rim.position.set(p.x, 0.1, p.y); rim.castShadow = true; this.scene.add(rim);
    }
    const skirt = (len, dep, x, z) => { const mm = new THREE.Mesh(new THREE.BoxGeometry(len, 2.4, dep), fmH); mm.position.set(x, -2.3, z); mm.castShadow = mm.receiveShadow = true; this.scene.add(mm); };
    skirt(W + 13, fw, 0, -(W / 2 + fw / 2)); skirt(W + 13, fw, 0, W / 2 + fw / 2); skirt(fw, W, -(W / 2 + fw / 2), 0); skirt(fw, W, W / 2 + fw / 2, 0);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(W + 6, 0.8, W + 6), fmH); panel.position.set(0, -1.95, 0); panel.receiveShadow = true; this.scene.add(panel);
    this.floor(-9);
    this.outer = [W / 2 + 6.5, W / 2 + 6.5, 3];
  }

  floor(y) {
    if (this.roomCfg) return; // الأرضية ترسمها الغرفة
    const t = tex(512, 512, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w / 2); gr.addColorStop(0, this.look.arena.a); gr.addColorStop(0.6, this.look.arena.b); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(260 * this.unit, 220 * this.unit), std({ map: t, roughness: 0.8, transparent: true, envMapIntensity: 0.1 }));
    f.rotation.x = -Math.PI / 2; f.position.y = y; f.receiveShadow = true; this.scene.add(f);
  }

  blobTexture() {
    if (this._blob) return this._blob;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(20,8,0,.62)'); gr.addColorStop(0.55, 'rgba(20,8,0,.34)'); gr.addColorStop(1, 'rgba(20,8,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return (this._blob = new THREE.CanvasTexture(c));
  }

  coinGroup(b, color, ring, s, h) {
    const r = b.r, seg = Math.max(56, this.q.seg), bevel = Math.min(r * 0.18, h * 0.22);
    const base = new THREE.Color(color);
    const sideCol = '#' + base.clone().multiplyScalar(0.78).getHexString();
    const bevCol = '#' + base.clone().lerp(new THREE.Color('#ffffff'), 0.1).getHexString();
    const topM = new THREE.MeshPhysicalMaterial({ map: discTexture(color, ring, s ? this.look.striker.points : 0), roughness: s ? 0.28 : 0.34, metalness: s ? 0.3 : 0.04, clearcoat: 0.75, clearcoatRoughness: 0.28, envMapIntensity: 0.85 });
    const sideM = new THREE.MeshPhysicalMaterial({ color: sideCol, roughness: s ? 0.3 : 0.38, metalness: s ? 0.35 : 0.04, clearcoat: 0.6, clearcoatRoughness: 0.32, envMapIntensity: 0.75 });
    const bevM = new THREE.MeshPhysicalMaterial({ color: bevCol, roughness: 0.22, metalness: s ? 0.3 : 0.04, clearcoat: 0.9, clearcoatRoughness: 0.18, envMapIntensity: 1.0 });
    const g = new THREE.Group();
    const add = (geo, mat, y = 0, rx = 0) => { const mm = new THREE.Mesh(geo, mat); mm.position.y = y; mm.rotation.x = rx; mm.castShadow = mm.receiveShadow = true; g.add(mm); return mm; };
    add(new THREE.CylinderGeometry(r, r, h - 2 * bevel, seg, 1, true), sideM, 0);
    add(new THREE.TorusGeometry(r - bevel, bevel, 10, seg), bevM, h / 2 - bevel, Math.PI / 2);
    add(new THREE.TorusGeometry(r - bevel, bevel, 10, seg), bevM, -(h / 2 - bevel), Math.PI / 2);
    add(new THREE.CircleGeometry(r - bevel, seg), topM, h / 2 - 0.002, -Math.PI / 2);
    add(new THREE.CircleGeometry(r - bevel * 0.9, seg), sideM, -h / 2 + 0.002, Math.PI / 2);
    if (s) {
      const inlay = add(new THREE.TorusGeometry(r * 0.54, r * 0.045, 8, 64), new THREE.MeshPhysicalMaterial({ color: ring, metalness: 0.85, roughness: 0.3, clearcoat: 0.4, envMapIntensity: 1.1 }), h / 2 - r * 0.02, Math.PI / 2);
      inlay.castShadow = false;
    }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.9, r * 2.9), new THREE.MeshBasicMaterial({ map: this.blobTexture(), transparent: true, opacity: 0.5, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.set(r * 0.3, -h / 2 + 0.035, -r * 0.2); blob.scale.set(1.18, 1, 1); blob.renderOrder = 1; g.add(blob);
    g.userData.h = h / 2 + 0.06;
    return g;
  }

  mesh(b) {
    let m = this.meshes.get(b.id);
    if (m && m.userData.kind === b.kind) return m;
    if (m) this.scene.remove(m);
    const L = this.look;
    if (this.carrom) {
      const s = b.kind === 's', h = this.giant ? b.r * (s ? 0.42 : 0.44) : s ? 1.15 : 0.85;
      const color = s ? L.striker.main : L.coins[b.kind], ring = s ? L.striker.ring : b.kind === 'w' ? '#b58b58' : '#e2c07a';
      let top, side;
      if (this.giant) {
        const gl = this.giant.look, st = this.giant.style, col = s ? gl.stri : gl[b.kind];
        const phys = st === 'marble' ? { roughness: s ? 0.22 : 0.28, clearcoat: 0.85, clearcoatRoughness: 0.22, envMapIntensity: s ? 1.25 : 1.0 }
          : st === 'wood' ? { roughness: s ? 0.38 : 0.46, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.65 }
          : { roughness: s ? 0.3 : 0.55, clearcoat: s ? 0.5 : 0.15, clearcoatRoughness: 0.35, envMapIntensity: s ? 1.1 : 0.7 };
        top = new THREE.MeshPhysicalMaterial({ map: giantDiscTexture(b, gl, st), ...phys, metalness: s ? 0.3 : 0.02 });
        side = new THREE.MeshPhysicalMaterial({ color: col, ...phys, metalness: s ? 0.3 : 0.02 });
        m = new THREE.Mesh(new THREE.CylinderGeometry(b.r, b.r, h, this.q.seg + 16), [side, top, side]);
        m.userData.h = h / 2 + 0.06;
      } else {
        m = this.coinGroup(b, color, ring, s, h);
      }
      if (s && this.giant?.id === 'royalmarble') {
        // مضرب رويال ماربل: حلقة بنفسجية مفتوحة حقيقية (Torus) بأبعاد الفيزياء الحلقية نفسها: خارجي Ro وداخلي Ri
        const tube = this.T.ring ? (this.T.ring.ro - this.T.ring.ri) / 2 : b.r * 0.15;
        const grp = new THREE.Group();
        const tor = new THREE.Mesh(new THREE.TorusGeometry(b.r - tube, tube, 22, 72),
          new THREE.MeshPhysicalMaterial({ color: '#a51fb8', roughness: 0.27, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.18, envMapIntensity: 1.15 }));
        tor.rotation.x = Math.PI / 2; tor.scale.set(1, 1, 0.58); tor.castShadow = tor.receiveShadow = true; grp.add(tor);
        const groove = new THREE.Mesh(new THREE.TorusGeometry(b.r - tube, tube * 1.01, 12, 72),
          new THREE.MeshPhysicalMaterial({ color: '#7c148e', roughness: 0.38, metalness: 0.1, clearcoat: 0.7, envMapIntensity: 0.9 }));
        groove.rotation.x = Math.PI / 2; groove.scale.set(0.965, 0.965, 0.3); groove.position.y = tube * 0.4; groove.castShadow = groove.receiveShadow = true; grp.add(groove);
        m = grp; m.userData.h = tube * 0.68;
      }
    } else {
      const mode = L.balls.tint;
      m = new THREE.Mesh(new THREE.SphereGeometry(b.r, this.q.seg, Math.max(10, Math.round(this.q.seg * 0.7))), new THREE.MeshPhysicalMaterial({ map: ballTexture(b.id, mode), roughness: mode === 'metal' ? 0.18 : 0.12, metalness: mode === 'metal' ? 0.65 : 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1, emissive: mode === 'neon' ? '#222222' : '#000000' }));
      m.rotation.set(0.4 * (b.id % 5), b.id, 0.3 * (b.id % 3));
      m.userData.h = b.r;
    }
    m.castShadow = m.receiveShadow = true; m.userData.kind = b.kind; m.userData.last = [b.x, b.y];
    this.meshes.set(b.id, m); this.scene.add(m);
    return m;
  }

  sync(balls, dt) {
    const seen = new Set();
    for (const b of balls) {
      const m = this.mesh(b); seen.add(b.id);
      const falling = this.drops.find((d) => d.m === m);
      if (falling) { if (b.on) this.drops.splice(this.drops.indexOf(falling), 1); else continue; }
      m.visible = b.on;
      if (!b.on) { m.userData.last = [b.x, b.y]; continue; }
      const [lx, ly] = m.userData.last, dx = b.x - lx, dy = b.y - ly, d = Math.hypot(dx, dy);
      if (!this.giant && (!this.carrom) && d > 0.001 && d < 8) { const ax = m.userData.axis ||= new THREE.Vector3(); m.rotateOnWorldAxis(ax.set(dy / d, 0, -dx / d), Math.min(0.3, d / b.r)); }
      m.position.set(b.x, m.userData.h, b.y); m.userData.last = [b.x, b.y];
    }
    for (const [id, m] of this.meshes) if (!seen.has(id)) m.visible = false;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.t += dt;
      d.m.position.y -= dt * this.unit * (this.carrom ? 9 : 24); d.m.position.x += (d.x - d.m.position.x) * Math.min(1, dt * 12); d.m.position.z += (d.y - d.m.position.z) * Math.min(1, dt * 12);
      d.m.scale.setScalar(Math.max(0.4, 1 - d.t * 1.6));
      if (d.t > 0.4) { d.m.visible = false; d.m.scale.setScalar(1); this.drops.splice(i, 1); }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]; s.life -= dt;
      s.v.y -= dt * 30 * this.unit; s.m.position.addScaledVector(s.v, dt); s.m.material.opacity = Math.max(0, s.life);
      if (s.life <= 0) { this.scene.remove(s.m); s.m.material.dispose(); this.sparks.splice(i, 1); }
    }
  }
  pot(id, x, y) {
    const m = this.meshes.get(id);
    if (m) { m.visible = true; this.drops.push({ m, x, y, t: 0 }); }
    this.burst(x, y, '#ffd66b', this.quality === 'low' ? 8 : 26);
  }
  burst(x, y, color, n) {
    const geo = (this.sparkGeo ||= new THREE.OctahedronGeometry(0.45 * this.unit));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true }));
      m.position.set(x, 2 * this.unit, y);
      const a = Math.random() * 6.3, s = (6 + Math.random() * 16) * this.unit;
      this.scene.add(m); this.sparks.push({ m, v: new THREE.Vector3(Math.cos(a) * s * 0.6, s, Math.sin(a) * s * 0.6), life: 0.9 });
    }
  }
  /* أثر الضاربة أثناء حركتها */
  trace(b, color) {
    if (!color || !b?.on || this.quality === 'low') return;
    if (Math.hypot(b.vx, b.vy) < 40) return;
    const m = new THREE.Mesh((this.trailGeo ||= new THREE.SphereGeometry(1, 8, 6)), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
    m.scale.setScalar(b.r * 0.6); m.position.set(b.x, b.r * 0.6, b.y);
    this.scene.add(m); this.sparks.push({ m, v: new THREE.Vector3(0, 30 * this.unit * 0.033, 0), life: 0.45 });
  }

  buildCue() {
    this.cue = new THREE.Group();
    if (this.carrom) return;
    const s = this.look.cue;
    const part = (r1, r2, len, at, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 20), mat); m.rotation.z = -Math.PI / 2; m.position.x = -at - len / 2; m.castShadow = true; this.cue.add(m); };
    part(0.75, 0.75, 1, 0, std({ color: '#3a7bd5', roughness: 0.8 }));
    part(0.76, 0.78, 3, 1, std({ color: '#fbf7ec', roughness: 0.3 }));
    part(0.78, 1.2, 70, 4, std({ color: s.shaft, roughness: 0.25 }));
    part(1.2, 1.3, 2.5, 74, std({ color: s.ring, metalness: 0.9, roughness: 0.2 }));
    part(1.3, 1.6, 40, 76.5, std({ color: s.wrap, roughness: 0.45, metalness: 0.2 }));
    part(1.62, 1.62, 2.5, 116.5, std({ color: s.ring, metalness: 0.9, roughness: 0.2 }));
    part(1.6, 1.8, 14, 119, std({ color: '#1a1210', roughness: 0.3 }));
    this.scene.add(this.cue); this.cue.visible = false;
  }
  buildGuide() {
    const line = (color, opacity) => { const l = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 1), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); l.renderOrder = 2; this.scene.add(l); return l; };
    this.lines = [line('#ffffff', 0.85), line('#ffd55a', 0.95), line('#8fd8ff', 0.8), line('#ff7a3c', 0.9)];
    const r = this.carrom ? this.T.strikerR : this.T.R;
    this.ghost = new THREE.Mesh(new THREE.RingGeometry(this.T.ring ? this.T.ring.ri : r * 0.8, r, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false })); // لرويال: شبح التلامس حلقة بفتحة حقيقية كالمضرب نفسه
    this.ghost.rotation.x = -Math.PI / 2; this.scene.add(this.ghost);
    this.hide();
  }
  segment(l, x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    l.visible = d > 0.3 && Number.isFinite(d) && Number.isFinite(x1) && Number.isFinite(y1) && Number.isFinite(x2) && Number.isFinite(y2);
    const u = this.unit;
    l.scale.set(d, 1, u * (this.carrom ? 0.3 : 0.7));
    l.position.set((x1 + x2) / 2, this.carrom ? (this.giant ? this.T.R * 0.4 + 0.05 : 0.7) : this.T.R, (y1 + y2) / 2);
    l.rotation.y = -Math.atan2(y2 - y1, x2 - x1);
  }
  hide() { for (const l of this.lines) l.visible = false; this.ghost.visible = false; this.cue.visible = false; }
  /* خطوط التصويب: حتى أول تلامس، ثم اتجاه الكرة المصابة وانحراف الضاربة */
  aim(balls, from, angle, pull, fx, power = 0) {
    const T = this.T, r = this.carrom ? T.strikerR : T.R, dx = Math.cos(angle), dy = Math.sin(angle), u = this.unit, gh = this.giant ? this.T.R * 0.4 + 0.06 : 0.72;
    let best = 1e9, hit = null;
    for (const b of balls) {
      if (!b.on || b.kind === 'cue' || b.kind === 's') continue;
      const ox = b.x - from[0], oy = b.y - from[1], t = ox * dx + oy * dy;
      if (t <= 0) continue;
      const p2 = ox * ox + oy * oy - t * t, m = (r + b.r) ** 2;
      if (T.ring && p2 < (T.ring.ri - b.r) ** 2) continue; // القرص سيمر عبر فتحة الحلقة: لا تلامس وهمياً في الدليل
      if (p2 >= m) continue;
      const at = t - Math.sqrt(m - p2);
      if (at < best && at > -1) { best = Math.max(0, at); hit = b; }
    }
    const wx = dx > 0 ? (T.W / 2 - r - from[0]) / dx : dx < 0 ? (-T.W / 2 + r - from[0]) / dx : 1e9;
    const wy = dy > 0 ? (T.H / 2 - r - from[1]) / dy : dy < 0 ? (-T.H / 2 + r - from[1]) / dy : 1e9;
    const wall = Math.max(0, Math.min(wx, wy));
    if (wall < best) { best = wall; hit = null; }
    if (this.giant) { const ex = from[0] + dx * best, ey = from[1] + dy * best, p = T.pockets.find((q) => (q.x - ex) ** 2 + (q.y - ey) ** 2 < q.r * q.r); if (p) best = Math.hypot(p.x - from[0], p.y - from[1]); }
    const max = fx.aim * (this.giant ? Math.max(T.W, T.H) / 34 : this.carrom ? 0.45 : 1), len = Math.min(best, max);
    this.segment(this.lines[0], from[0] + dx * r, from[1] + dy * r, from[0] + dx * Math.max(r, len), from[1] + dy * Math.max(r, len));
    const gx = from[0] + dx * best, gy = from[1] + dy * best;
    this.ghost.visible = best <= max; this.ghost.position.set(gx, this.carrom ? gh : T.R, gy);
    this.lines[1].visible = this.lines[2].visible = false;
    if (hit && best <= max) {
      const nx = (hit.x - gx) / (r + hit.r), ny = (hit.y - gy) / (r + hit.r), a = fx.accuracy * (this.carrom ? 0.55 : 1), c = fx.control * (this.carrom ? 0.55 : 1);
      this.segment(this.lines[1], hit.x + nx * hit.r, hit.y + ny * hit.r, hit.x + nx * (hit.r + a), hit.y + ny * (hit.r + a));
      const dot = dx * nx + dy * ny, tx = dx - dot * nx, ty = dy - dot * ny, tl = Math.hypot(tx, ty);
      if (tl > 0.05) this.segment(this.lines[2], gx, gy, gx + (tx / tl) * c, gy + (ty / tl) * c);
    }
    // مؤشر القوة: سهم خلف الضاربة
    this.lines[3].visible = false;
    if (this.carrom) { if (power > 0.02) this.segment(this.lines[3], from[0] - dx * r, from[1] - dy * r, from[0] - dx * (r + power * 17 * u), from[1] - dy * (r + power * 17 * u)); }
    else {
      this.cue.visible = true;
      this.cue.position.set(from[0] - dx * (r + 1 + pull * 22), T.R, from[1] - dy * (r + 1 + pull * 22));
      this.cue.rotation.set(0, -angle, 0); this.cue.rotateZ(-0.085);
    }
  }

  resize(w, h) {
    // الواجهة كلها مكبّرة أو مصغّرة، فنضبط دقة الرسم على الحجم الفعلي على الشاشة
    const scale = this.renderer.domElement.parentElement.getBoundingClientRect().width / w || 1, q = this.quality;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.dpr) * scale);
    this.w = w; this.h = h; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.first = true; }
  /* يضبط بعد الكاميرا حتى تظهر الطاولة كاملة في المساحة بين أشرطة الواجهة */
  frame(pitch, yaw) {
    const [hx, hz, hy] = this.outer, cam = this.camera, dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const look = new THREE.Vector3(0, 0, 0), v = new THREE.Vector3();
    const top = 1 - (2 * 74) / 720, bottom = -1 + (2 * 52) / 720, side = 1 - (2 * 92) / Math.max(720, (720 * this.w) / this.h);
    let lo = 10, hi = 2000, mid = 0;
    for (let pass = 0; pass < 3; pass++) {
      lo = 10; hi = 2000;
      let ys = [0, 0];
      for (let i = 0; i < 22; i++) {
        mid = (lo + hi) / 2;
        cam.position.copy(look).addScaledVector(dir, mid); cam.lookAt(look); cam.updateMatrixWorld();
        let ok = true; ys = [9, -9];
        for (const x of [-hx, hx]) for (const z of [-hz, hz]) { v.set(x, hy, z).project(cam); ys = [Math.min(ys[0], v.y), Math.max(ys[1], v.y)]; if (Math.abs(v.x) > side || v.y > top || v.y < bottom) ok = false; }
        ok ? (hi = mid) : (lo = mid);
      }
      // توسيط الطاولة رأسياً
      const off = (ys[0] + ys[1]) / 2 - (top + bottom) / 2, shift = off * mid * Math.tan((cam.fov * Math.PI) / 360);
      look.addScaledVector(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), shift / Math.sin(pitch));
    }
    return { pos: look.clone().addScaledVector(dir, hi), look: look.clone() };
  }
  setCamera(mode, yaw = 0) { if (mode !== this.mode || yaw !== this.yaw) { this.mode = mode; this.yaw = yaw; this.cached = null; } }
  /* تدوير الكاميرا الحرة: لا يمس الضربة. يعيد true إن كانت الكاميرا حُرّكت */
  orbit(dx, dy) { this.rig.rotate(dx, dy); this.cached = null; return true; }
  zoomBy(k) { this.rig.dolly(k); this.cached = null; }
  panBy(dx, dy) { const k = (this.camera.position.y - this.plane.constant) * 0.0011; this.rig.panBy(dx, dy, k); this.cached = null; }
  setView(v) { this.rig.preset(v); this.rig.pitchOffset = 0; this.cached = null; }
  resetView() { this.rig.pitchOffset = 0; this.rig.yaw = 0; this.rig.zoom = 1; this.rig.pan = [0, 0]; this.rig.reset(); this.cached = null; }
  setRoom(room, seatYaw, opponent) { this.roomCfg = room; addRoom(this, room, seatYaw, opponent); this.cached = null; }
  moveCamera(dt, follow, angle) {
    if (this.rig) {
      let yaw = this.yaw, introK = 1;
      if (this.intro > 0) { this.intro -= dt; const t = Math.max(0, this.intro) / (this.introLen || 1); yaw += (1 - t) * (1 - t) * 0.85; introK = 1 + t * t * 0.22; }
      const followOn = this.mode === 'follow' && follow;
      this.followFrame = followOn ? this.followWanted(follow, angle) : null;
      applyRig(this, this.rig, yaw, dt, followOn ? follow : null, angle);
      return;
    }
    let want;
    if (this.mode === 'follow' && follow) {
      const d = this.carrom ? 34 : 75, up = this.carrom ? 30 : 58;
      want = { pos: new THREE.Vector3(follow[0] - Math.cos(angle) * d, up, follow[1] - Math.sin(angle) * d), look: new THREE.Vector3(follow[0] + Math.cos(angle) * d * 0.55, 0, follow[1] + Math.sin(angle) * d * 0.55) };
    } else {
      const key = this.mode + this.yaw + this.w + 'x' + this.h;
      if (this.cached?.key !== key) this.cached = { key, ...this.frame(this.mode === 'top' ? 1.555 : this.carrom ? 1.05 : 0.98, this.yaw) };
      want = this.cached;
    }
    const k = this.first ? 1 : 1 - Math.exp(-dt * 6);
    this.first = false;
    this.want.pos.lerp(want.pos, k); this.want.look.lerp(want.look, k);
    this.camera.position.copy(this.want.pos); this.camera.lookAt(this.want.look);
  }
  followWanted(follow, angle) {
    // كاميرا «خلف الضربة» بلوح ضخم: العين فوق خط الرمي إلى الخلف، والنظر إلى حيث ستسير الضربة لا إلى قلب اللوح
    if (this.giant) { const [hx, hz] = this.outer, ext = Math.max(hx, hz), d = ext * 0.72, back = ext * 0.95, look = Math.min(ext * 0.55, ext * 0.2 + Math.hypot(follow[0], follow[1]) * 0.4); return { pos: new THREE.Vector3(follow[0] - Math.cos(angle) * back, ext * 1.05, follow[1] - Math.sin(angle) * back), look: new THREE.Vector3(follow[0] + Math.cos(angle) * look, 0, follow[1] + Math.sin(angle) * look) }; }
    const T = this.T, base = this.carrom ? 1 : 3, d = base * (this.carrom ? 21 : 25), up = base * (this.carrom ? 19 : 19);
    return { pos: new THREE.Vector3(follow[0] - Math.cos(angle) * d, up, follow[1] - Math.sin(angle) * d), look: new THREE.Vector3(follow[0] + Math.cos(angle) * d * 0.55, 0, follow[1] + Math.sin(angle) * d * 0.55) };
  }
  point(clientX, clientY) {
    const r = this.renderer.domElement.getBoundingClientRect(), p = new THREE.Vector3();
    this.ray.setFromCamera({ x: ((clientX - r.left) / r.width) * 2 - 1, y: -((clientY - r.top) / r.height) * 2 + 1 }, this.camera);
    return this.ray.ray.intersectPlane(this.plane, p) ? [p.x, p.z] : null;
  }
  screen(x, y) {
    const r = this.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(x, -this.plane.constant, y).project(this.camera);
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  }
  render() { this.renderer.render(this.scene, this.camera); }
  dispose() {
    this.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } });
    this.scene.environment?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss();
  }
}

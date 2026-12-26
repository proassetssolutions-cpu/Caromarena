// مشهد اللوح الضخم الإقليمي والمواد الجديدة للقطع: يُركَّب فوق View دون المساس بمشهد الكلاسيكي
import * as THREE from 'three';
import { buildGiantBoard, tex } from './giant.js';
import { buildRoom } from './room.js';
import { CameraRig, clamp } from './camera.js';
import { TABLES } from '../engine/physics.js';
import { qOf } from './quality.js';

/* لون القُرص في كل نمط ومادته: لكل نمط ملمسه */
export function giantDiscTexture(b, L, style) {
  const color = b.kind === 's' ? L.stri : L[b.kind], ring = b.kind === 's' ? L.striRing : b.kind === 'w' ? (style === 'wood' ? '#9a6a3c' : '#b9a27a') : (b.kind === 'q' ? L.qRing : '#d8c08a');
  const n = 256;
  return tex(n, n, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, n, n);
    if (style === 'wood') {
      for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(90,50,20,${0.06 + (i % 5) * 0.03})`; g.lineWidth = 1 + (i % 3); g.beginPath(); g.arc(n / 2, n / 2, 8 + i * 3.6 + (b.id % 3), 0, 7); g.stroke(); }
    } else {
      const gr = g.createRadialGradient(n * 0.4, n * 0.38, 6, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(0,0,0,.16)'); g.fillStyle = gr; g.fillRect(0, 0, n, n);
    }
    g.strokeStyle = ring;
    if (style === 'marble' && b.kind !== 's') { // كالمرجع: قرص بحافة داكنة ومركز أفتح
      g.lineWidth = 10; g.beginPath(); g.arc(n / 2, n / 2, n * 0.4, 0, 7); g.stroke();
    } else if (b.kind === 'b') { // القرص الداكن: سطح فحمي لامع وحافة ذهبية رفيعة كي يظهر لونه من بعيد
      g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.arc(n * 0.42, n * 0.4, n * 0.2, 0, 7); g.fill();
      g.lineWidth = 9; g.beginPath(); g.arc(n / 2, n / 2, n * 0.42, 0, 7); g.stroke();
      g.lineWidth = 2.5; g.beginPath(); g.arc(n / 2, n / 2, n * 0.3, 0, 7); g.stroke();
    } else if (b.kind === 's') {
      g.lineWidth = 7; g.beginPath(); g.arc(n / 2, n / 2, n * 0.42, 0, 7); g.stroke();
      g.lineWidth = 3.5; g.beginPath(); g.arc(n / 2, n / 2, n * 0.27, 0, 7); g.stroke();
      const pts = style === 'carpet' ? 8 : 6; g.fillStyle = ring; g.beginPath();
      for (let i = 0; i <= pts * 2; i++) { const a = (i / pts) * Math.PI, r = i % 2 ? n * 0.07 : n * 0.2; g[i ? 'lineTo' : 'moveTo'](n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); }
      g.fill();
    } else if (style === 'wood') {
      g.lineWidth = 4; g.beginPath(); g.arc(n / 2, n / 2, n * 0.38, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(n / 2, n / 2, n * 0.24, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(n * 0.5, n * 0.38); g.lineTo(n * 0.62, n * 0.5); g.lineTo(n * 0.5, n * 0.62); g.lineTo(n * 0.38, n * 0.5); g.closePath(); g.stroke();
    } else if (style === 'ceramic' && b.kind !== 's') {
      // وجوه رويال المصقولة: تدرج شعاعي، حلقة خارجية سميكة وحلقة داخلية رفيعة ونقطة مركزية (كالنموذج المعتمد)
      const gr = g.createRadialGradient(n * 0.42, n * 0.4, 6, n / 2, n / 2, n / 2);
      gr.addColorStop(0, 'rgba(255,255,255,.30)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.18)');
      g.fillStyle = gr; g.fillRect(0, 0, n, n);
      g.strokeStyle = ring; g.lineWidth = 10; g.beginPath(); g.arc(n / 2, n / 2, n * 0.42, 0, 7); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.arc(n / 2, n / 2, n * 0.30, 0, 7); g.stroke();
      g.fillStyle = ring; g.beginPath(); g.arc(n / 2, n / 2, n * (b.kind === 'q' ? 0.11 : 0.07), 0, 7); g.fill();
      if (b.kind === 'q') { g.fillStyle = color; g.beginPath(); g.arc(n / 2, n / 2, n * 0.055, 0, 7); g.fill(); }
    } else {
      g.lineWidth = 6; g.beginPath(); g.arc(n / 2, n / 2, n * 0.4, 0, 7); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.arc(n / 2, n / 2, n * 0.26, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.arc(n / 2 + Math.cos(a) * n * 0.33, n / 2 + Math.sin(a) * n * 0.33, n * 0.025, 0, 7); g.fillStyle = ring; g.fill(); }
    }
  });
}

/* يُستدعى في بداية بناء View: إن كانت اللعبة نمطاً إقليمياً يُبنى اللوح الضخم ويعاد true */
export function setupGiant(view, giant) {
  if (!giant) return false;
  view.giant = giant;
  const T = (view.T = TABLES[giant.id]);
  view.unit = T.R * 0.9;
  const lamp = view.lamp || { dir: view.look.arena.light, dirI: 1.7, hemiSky: '#fff3df', hemiI: 0.5, accA: '#ffd9a0', accB: '#b9a0ff', accI: 1 }, qq = qOf(view.quality), u = view.unit;
  const light = new THREE.DirectionalLight(lamp.dir, lamp.dirI);
  light.position.set(-10 * u, 40 * u, 9 * u); light.castShadow = qq.shadow > 0;
  const sh = light.shadow, m = Math.max(T.W, T.H) * 0.72; sh.mapSize.setScalar(Math.max(256, qq.shadow)); sh.radius = qq.radius; sh.bias = -0.0005; sh.normalBias = 0.05 * u;
  Object.assign(sh.camera, { left: -m, right: m, top: m, bottom: -m, near: 1, far: 200 * u });
  sh.camera.updateProjectionMatrix();
  view.scene.add(light, new THREE.HemisphereLight(lamp.hemiSky, view.look.arena.a, lamp.hemiI)); view.keyLight = light;
  for (const [x, c] of [[-12, lamp.accA], [12, lamp.accB]]) { const p = new THREE.PointLight(c, 120 * u * u * lamp.accI, 0, 2); p.position.set(x * u, 18 * u, -9 * u); view.scene.add(p); }
  const [hx, hz, top] = buildGiantBoard(view, T, giant.look, giant.style, giant.id === 'royalmarble' ? view.pocketsOn !== false : true);
  if (giant.id === 'royalmarble') view.scene.environmentIntensity = (view.scene.environmentIntensity || 0.5) * 1.35; // انعكاسات السيراميك المصقول تحتاج بيئة أغنى
  view.outer = [hx, hz, top];
  return true;
}

/* الغرفة: تُبنى فوق الأرضية الافتراضية. اتجاه المقعد: 0 أسفل، 1 أعلى، 2 يسار، 3 يمين */
export function addRoom(view, room, seat, opponent) {
  if (!room || !view.outer) return;
  if (view.room) { view.scene.remove(view.room.group); }
  const [hx, hz, top] = view.outer, T = view.T, giant = !!view.giant;
  const floorY = giant ? (view.giant.style === 'carpet' ? -T.R * 0.62 : -T.H * 0.5 - T.R * 0.52) : view.carrom ? -9 : -76;
  const type = opponent ? (opponent === 'face' ? 'face' : opponent === 'right' ? 'right' : 'left') : null;
  const r = buildRoom(room, hx, hz, floorY, top, view.unit, type, giant);
  r.light.intensity = 260 * view.unit * view.unit * 0.25; r.light.position.set(0, r.lampY - view.unit * 1.5, 0);
  view.scene.add(r.group); view.room = r; view.scene.background = new THREE.Color(room.b);
  void seat; void clamp;
}

/* منظور الجلوس: كأنك جالس إلى الطاولة. الكاميرا خلف خط الرمي، على ارتفاع عين فوق سطح اللعب
   ترتفع بما يكفي ليظهر اللوح كله بين أشرطة الواجهة. yaw اتجاه النظر بعد التدوير الحر، وyawSeat اتجاه المقعد: تبقى العين خلف خط صاحب الدور وداخل الغرفة */
export function seatedFrame(view, yaw, yawSeat = yaw) {
  const [hx, hz, hy] = view.outer, giant = !!view.giant, ext = Math.max(hx, hz);
  /* ارتفاع العين وزاوية النظر: لوح ضخم مربع، أو لوح طويل من طرفه، أو طاولة بلياردو من جانبها */
  const longTable = giant ? view.giant.rules.seat === 'h' : hz > hx * 1.02;
  const pitch = clamp((giant ? (view.giant.id === 'royalmarble' ? 0.46 : longTable ? 0.5 : 0.42) : view.carrom ? 0.56 : longTable ? 0.36 : 0.5) + (view.rig.pitchOffset || 0) * 0.7, 0.2, 1.25);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  /* المساحة التي يجب أن تظهر الطاولة كاملة داخلها بين أشرطة الواجهة (إحداثيات الشاشة من −1 إلى 1) */
  const top = 1 - (2 * 78) / 720, bottom = -1 + (2 * 50) / 720, side = 1 - (2 * 84) / Math.max(720, (720 * view.w) / view.h);
  const cam = view.camera, proj = new THREE.Vector3(), pos = new THREE.Vector3(), look = new THREE.Vector3();
  const u = view.T?.R || view.unit, rm = view.room;
  /* اتجاه أفقي من الجالس إلى داخل الطاولة */
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const insideRoom = (p) => {
    if (!rm?.half) return true;
    return p.y <= rm.floorY + rm.height - u && p.y >= view.outer[2] + u * 0.8 && Math.abs(p.x) <= rm.half[0] - u && Math.abs(p.z) <= rm.half[1] - u;
  };
  /* الكاميرا على امتداد dir من مركز اللوح بمسافة d. نقطة النظر look تُحرّك اتجاه الكاميرا فقط ولا تحرّك موضعها */
  const setCam = (d, s) => {
    pos.copy(dir).multiplyScalar(d);
    look.set(fx * s, 0, fz * s);
    cam.position.copy(pos); cam.lookAt(look); cam.updateMatrixWorld();
    let mx = 0, y0 = 9, y1 = -9;
    for (const x of [-hx, hx]) for (const z of [-hz, hz]) { proj.set(x, hy, z).project(cam); mx = Math.max(mx, Math.abs(proj.x)); y0 = Math.min(y0, proj.y); y1 = Math.max(y1, proj.y); }
    return { mx, y0, y1 };
  };
  const fits = (m) => m.mx <= side && m.y1 <= top + 0.01 && m.y0 >= bottom - 0.01;
  /* ١) أصغر مسافة تظهر عندها الطاولة كاملة، والكاميرا تنظر إلى مركز اللوح */
  const fitDist = (s) => {
    let lo = ext * 0.2, hi = ext * 26;
    for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; setCam(mid, s); (fits(setCam(mid, s)) && insideRoom(pos)) ? (hi = mid) : (lo = mid); }
    return hi;
  };
  let s = 0, d = fitDist(0);
  /* ٢) توسيط رأسي: ندير الكاميرا نحو نقطة أبعد أو أقرب على الأرض حتى يتساوى ما فوق الطاولة وما تحتها في الصورة */
  const centre = (d) => {
    let m = setCam(d, 0), e0 = (m.y0 + m.y1) / 2 - (top + bottom) / 2;
    if (Math.abs(e0) < 0.01) return 0;
    let a = -ext * 3, c = ext * 3;
    for (let i = 0; i < 20; i++) { const mid = (a + c) / 2, mm = setCam(d, mid), e = (mm.y0 + mm.y1) / 2 - (top + bottom) / 2; (e > 0) === (e0 > 0) ? (a = mid) : (c = mid); }
    const best = (a + c) / 2, mm = setCam(d, best);
    // إن لم يتحسن التوسيط نبقى على المركز
    return Math.abs((mm.y0 + mm.y1) / 2 - (top + bottom) / 2) <= Math.abs(e0) ? best : 0;
  };
  for (let pass = 0; pass < 3; pass++) { s = centre(d); d = fitDist(s); }
  s = centre(d);
  const m = setCam(d, s);
  void yawSeat;
  return { pos: pos.clone(), look: look.clone(), ok: fits(m) && insideRoom(pos) };
}

/* أبعد العين pos عن نقطة النظر look بالمقدار الذي يظهر عنده اللوح كله بين أشرطة الواجهة، مع توسيطه رأسياً. يعدّل الاثنين في مكانهما */
function giantFit(view, posIn, lookIn) {
  // نسخة خاصة: قد يكون posIn و lookIn هما نفس المتجهين المخزنين في إطار المنظر، فلا يجوز تعديلهما
  const pos = posIn.clone(), look = lookIn.clone();
  const cam = view.camera, [hx, hz, hy] = view.outer;
  const top = 1 - (2 * 78) / 720, bottom = -1 + (2 * 50) / 720, side = 1 - (2 * 84) / Math.max(720, (720 * view.w) / view.h);
  let dx = pos.x - look.x, dy = pos.y - look.y, dz = pos.z - look.z, len = Math.hypot(dx, dy, dz);
  if (!(len > 0.001)) return;
  if (len < Math.max(hx, hz) * 0.3) { const sc = (Math.max(hx, hz) * 0.3) / len; dx *= sc; dy *= sc; dz *= sc; len = Math.hypot(dx, dy, dz); }
  const o = cam.position.clone(), q = cam.quaternion.clone(), v = new cam.position.constructor();
  const at = (k, off) => {
    // نقطة النظر مزاحة بمقدار off على الأرض في اتجاه نظر الكاميرا إلى الأمام؛ العين تحافظ على اتجاه النظر ومسافتها
    const hl = Math.hypot(dx, dz), fx = hl > 1e-6 ? -dx / hl : 0, fz = hl > 1e-6 ? -dz / hl : -1;
    const lx = look.x + fx * off, lz = look.z + fz * off;
    cam.position.set(lx + dx * k, look.y + dy * k, lz + dz * k); cam.lookAt(lx, look.y, lz); cam.updateMatrixWorld();
    let mx = 0, y0 = 9, y1 = -9;
    for (const x of [-hx, hx]) for (const z of [-hz, hz]) { v.set(x, hy, z).project(cam); mx = Math.max(mx, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return { mx, y0, y1, lx, lz };
  };
  const solve = (k) => {
    // توسيط رأسي بطريقة التنصيف: off هي إزاحة نقطة النظر إلى الأمام حتى يتساوى ما فوق الطاولة في الصورة وما تحتها
    let lo2 = -Math.max(hx, hz) * 6, hi2 = Math.max(hx, hz) * 6, m = at(k, 0), e0 = (m.y0 + m.y1) / 2 - (top + bottom) / 2, off = 0;
    if (Math.abs(e0) > 0.008) {
      let a = lo2, c = hi2;
      for (let i = 0; i < 18; i++) { const mid = (a + c) / 2, mm = at(k, mid), e = (mm.y0 + mm.y1) / 2 - (top + bottom) / 2; (e > 0) === (e0 > 0) ? (a = mid) : (c = mid); }
      off = (a + c) / 2; m = at(k, off);
      // إن لم يتقارب التنصيف (الإزاحة خارج المدى) نرجع إلى عدم الإزاحة
      if (Math.abs((m.y0 + m.y1) / 2 - (top + bottom) / 2) > Math.abs(e0)) { off = 0; m = at(k, 0); }
    }
    return { ...m, off, ok: m.mx <= side && m.y1 <= top + 0.01 && m.y0 >= bottom - 0.01 };
  };
  let lo = 0.4, hi = 14;
  for (let i = 0; i < 18; i++) { const k = (lo + hi) / 2; solve(k).ok ? (hi = k) : (lo = k); }
  const r = solve(hi);
  lookIn.set(r.lx, look.y, r.lz); posIn.set(r.lx + dx * hi, look.y + dy * hi, r.lz + dz * hi);
  cam.position.copy(o); cam.quaternion.copy(q); cam.updateMatrixWorld();
}

/* إعادة حساب الكاميرا في كل إطار بحسب وضعها وموضعها الحر. yaw اتجاه المقعد الثابت */
export function applyRig(view, rig, yaw, dt, from, angle) {
  view.yawSeat = yaw;
  /* حد التقريب: لا يخرج اللوح الضخم من الشاشة دون قصد — في منظور الجلوس يكون التقريب لطيفاً */
  if (view.giant) rig.zoom = rig.view === 'seated' ? clamp(rig.zoom, 0.9, 1.8) : clamp(rig.zoom, 0.7, 1.8);
  let want;
  const key = `${rig.view}|${rig.yaw.toFixed(4)}|${rig.zoom.toFixed(3)}|${rig.pan[0].toFixed(3)}|${rig.pan[1].toFixed(3)}|${yaw.toFixed(4)}|${view.w}x${view.h}`;
  if (view.mode === 'follow' && from) {
    if (!view.followFrame) {
      const T = view.T, base = T?.R || view.unit, d = base * (view.carrom ? 21 : 25), up = base * (view.carrom ? 19 : 19);
      want = { pos: new THREE.Vector3(from[0] - Math.cos(angle) * d, up, from[1] - Math.sin(angle) * d), look: new THREE.Vector3(from[0] + Math.cos(angle) * d * 0.55, 0, from[1] + Math.cos(angle) * d * 0.55) };
    } else want = view.followFrame;
  } else {
    if (view.cached?.key !== key) {
      const a = yaw + rig.yaw;
      // التدوير الحر يخص منظور الجلوس؛ المنظر العلوي والمائل ينظران من فوق اللوح ولا يدوران معه
      if (rig.view !== 'seated' && rig.yaw !== 0) rig.yaw = 0;
      let f;
      if (rig.view === 'seated') { f = seatedFrame(view, a, yaw); view.dbg = { ok: f.ok, pos: f.pos.toArray().map((x) => +x.toFixed(1)), look: f.look.toArray().map((x) => +x.toFixed(1)), a: +a.toFixed(2) }; if (!f.ok) f = view.frame(view.carrom ? 1.05 : 0.98, a); }
      else if (rig.view === 'top') f = view.frame(view.giant ? 1.3 : 1.555, a);
      else if (rig.view === 'free') {
        // كاميرا حرة: دوران حول الطاولة على ارتفاع متوسط، إن كان اللوح كله يظهر وإلا تُرفع
        const ff = view.frame(clamp(0.82 + (rig.pitchOffset || 0) * 0.8, 0.2, 1.5), a);
        const mn = Math.max(view.outer[0], view.outer[1]) * 1.25;
        if (ff.pos.y < mn) { const dir = ff.pos.clone().sub(ff.look).normalize(); ff.pos.copy(ff.look).addScaledVector(dir, (mn - ff.look.y) / Math.max(0.12, dir.y)); }
        f = ff;
      }
      else f = view.frame(view.carrom ? 1.05 : 0.98, a);
      const look = f.look.clone(), pos = f.pos.clone();
      /* اللوح الضخم في المنظر العلوي أو المائل أو الحر: نبعد العين على امتداد النظر حتى يظهر اللوح كله بين أشرطة الواجهة */
      if (view.giant) giantFit(view, pos, look);
      if (rig.view === 'seated' && (rig.pitchOffset || 0) !== 0) { // رفع العين أو خفضها
        const lift = Math.sin(rig.pitchOffset) * pos.distanceTo(look) * 0.6; pos.y = Math.max(view.outer[2] + (view.T?.R || view.unit) * 1.2, pos.y + lift);
      }
      const dist = pos.distanceTo(look), vdir = pos.clone().sub(look).divideScalar(dist);
      // تقريب وإبعاد على امتداد النظر: zoom أصغر من 1 يقترب، وأكبر من 1 يبتعد
      let nd = rig.zoom !== 1 ? dist * rig.zoom : dist;
      /* حدود العين: داخل الجدران، بين الأرضية والسقف، وفوق سطح اللوح. نقيّد كل إحداثي من إحداثيات النظر */
      const rm = view.room, u = view.T?.R || view.unit;
      if (rm?.half) {
        const [hx2, hz2] = rm.half, yLo = view.outer[2] + u * 0.8, yHi = rm.floorY + rm.height - u;
        const clip = (l, d, a, b) => {
          if (d > 1e-6) return (b - l) / d;
          if (d < -1e-6) return (a - l) / d;
          return l >= a && l <= b ? 1e9 : -1; // النظر عمودي على المحور: العين إن كانت خارج الحدود أصلاً لا مسافة تصلح
        };
        nd = Math.min(nd, clip(look.x, vdir.x, -hx2 + u, hx2 - u), clip(look.z, vdir.z, -hz2 + u, hz2 - u), clip(look.y, vdir.y, yLo, yHi));
      }
      // إن كانت نقطة النظر نفسها خارج الغرفة فلا قيد يمكن تحقيقه: نكتفي بالحد الأدنى
      nd = Math.max(nd, dist * 0.12);
      pos.copy(look).addScaledVector(vdir, nd);
      view.cached = { key, pos, look };
    }
    want = view.cached;
  }
  // اللوح الضخم كبير فالكاميرا تقطع مسافات طويلة: تستقر أسرع
  const k = view.first ? 1 : 1 - Math.exp(-dt * (view.giant ? 16 : 7));
  view.first = false;
  view.want.pos.lerp(want.pos, k); view.want.look.lerp(want.look, k);
  // حد أخير: فوق سطح اللوح دائماً
  const u = view.T?.R || view.unit, p = view.want.pos;
  p.y = Math.max(p.y, view.outer[2] + u * 0.8);
  view.camera.position.copy(p); view.camera.lookAt(view.want.look);
}
export { CameraRig };

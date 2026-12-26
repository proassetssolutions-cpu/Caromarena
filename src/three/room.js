// الغرفة المحيطة بالطاولة: جدران وأرضية وإضاءة بحسب نوع القاعة، تُبنى داخل اللعبة بلا صور خارجية
import * as THREE from 'three';
import { tex, wood, marble, seeded, std } from './giant.js';

const woodLines = (ctx, w, h, base) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const r = seeded(4), n = Math.round(h / 26);
  for (let i = 0; i < n; i++) { ctx.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,220,170'},${0.05 + r() * 0.1})`; ctx.fillRect(0, (i * h) / n, w, h / n - 1.5); }
};
const tiles = (ctx, w, h, a, b) => {
  ctx.fillStyle = a; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = b; ctx.lineWidth = 2;
  const s = w / 8;
  for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(w, i * s); ctx.stroke(); }
};
const carpetRug = (ctx, w, h, base, gold) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = gold;
  for (const [m, lw] of [[0.04, 6], [0.07, 2], [0.1, 4]]) { ctx.lineWidth = lw; ctx.strokeRect(w * m, h * m, w * (1 - 2 * m), h * (1 - 2 * m)); }
  ctx.translate(w / 2, h / 2);
  for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.fillStyle = i % 2 ? gold : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(0, -h * 0.3); ctx.lineTo(w * 0.06, 0); ctx.lineTo(0, h * 0.3); ctx.lineTo(-w * 0.06, 0); ctx.closePath(); ctx.fill(); }
};

/* room: أحد ROOMS. floorY: ارتفاع الأرضية. يعيد {group, half, top, light} */
export function buildRoom(room, hx, hz, floorY, topY, unit, withOpponent, giant = false) {
  // اتساع الغرفة وارتفاعها: اللوح الضخم يحتاج غرفة يسع فيها الجالس والكاميرا خلفه
  const g = new THREE.Group(), fx = giant ? 7.4 : 3.7, fz = giant ? 9.2 : 3.7, W = hx * fx, D = hz * fz, H = giant ? Math.max(hx, hz) * 4.4 : Math.max(hx, hz) * 1.7, cy = floorY + H / 2;
  const wallTex = (w, h) => tex(w, h, (ctx, tw, th) => {
    if (room.kind === 'wood') woodLines(ctx, tw, th, room.wall);
    else if (room.kind === 'tile') tiles(ctx, tw, th, room.wall, 'rgba(233,196,106,.55)');
    else if (room.kind === 'marble') marble(ctx, tw, th, room.wall, '#8f98a2', 5);
    else if (room.kind === 'neon') { ctx.fillStyle = room.wall; ctx.fillRect(0, 0, tw, th); ctx.strokeStyle = '#7a3cff'; ctx.lineWidth = 2; for (let i = 0; i <= 12; i++) { ctx.beginPath(); ctx.moveTo((i * tw) / 12, 0); ctx.lineTo((i * tw) / 12, th); ctx.stroke(); } for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(0, (i * th) / 8); ctx.lineTo(tw, (i * th) / 8); ctx.stroke(); } }
    else if (room.kind === 'carpet') { woodLines(ctx, tw, th, room.wall); ctx.fillStyle = room.rug[0]; ctx.fillRect(0, th * 0.16, tw, th * 0.2); ctx.strokeStyle = room.rug[1]; ctx.lineWidth = 5; for (let i = 0; i < 9; i++) { const x = ((i + 0.5) * tw) / 9, y = th * 0.26; ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x, y - 30); ctx.lineTo(x + 22, y); ctx.lineTo(x, y + 30); ctx.closePath(); ctx.stroke(); } }
    else { const gr = ctx.createLinearGradient(0, 0, 0, th); gr.addColorStop(0, room.a); gr.addColorStop(1, room.wall); ctx.fillStyle = gr; ctx.fillRect(0, 0, tw, th); ctx.strokeStyle = 'rgba(255,215,140,.35)'; ctx.lineWidth = 3; for (let i = 0; i < 7; i++) ctx.strokeRect((i * tw) / 7 + 14, th * 0.12, tw / 7 - 28, th * 0.62); }
  });
  const wm = std({ map: wallTex(1024, 512), roughness: 0.85, envMapIntensity: 0.15 });
  const wall = (w, d, x, z, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), wm); m.position.set(x, cy, z); m.rotation.y = rot; g.add(m); return m; };
  wall(W, H, 0, -D / 2, 0); wall(D, H, -W / 2, 0, Math.PI / 2); wall(D, H, W / 2, 0, -Math.PI / 2);
  // أرضية
  const floorTex = tex(1024, 1024, (ctx, w, h) => {
    if (room.kind === 'carpet') carpetRug(ctx, w, h, room.rug[0], room.rug[1]);
    else if (room.kind === 'marble') marble(ctx, w, h, room.floor, '#6f7882', 8);
    else if (room.kind === 'tile') tiles(ctx, w, h, room.floor, 'rgba(31,111,90,.9)');
    else wood(ctx, w, h, room.floor, 13, 160);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(room.kind === 'carpet' ? 1 : 3, room.kind === 'carpet' ? 1 : 3);
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(W, D), std({ map: floorTex, roughness: 0.75, envMapIntensity: 0.2 }));
  fm.rotation.x = -Math.PI / 2; fm.position.y = floorY; fm.receiveShadow = true; g.add(fm);
  // مصابيح معلّقة فوق الطاولة: مصدر الضوء الذي نسقط منه الظل
  const gold = std({ color: '#c99a46', metalness: 0.9, roughness: 0.3 }), lampY = topY + Math.max(hx, hz) * (giant ? 2.3 : 1.1) + (room.hang || 0); // مرتفعة فوق الطاولة نفسها فلا تقع أبداً بين الكاميرا الجالسة واللوح من أي جهة
  const bulb = new THREE.MeshBasicMaterial({ color: room.kind === 'neon' ? '#c79bff' : room.light });
  const n = room.kind === 'arena' ? 1 : 3, minD = Math.min(hx, hz);
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : (i - 1) * hx * (giant ? 1.7 : 0.55), zs = 0;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(unit * 0.12, unit * 0.12, H * 0.35, 6), gold); cord.position.set(x, lampY + H * 0.17, zs); g.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(Math.min(hx, hz) * 0.16, Math.min(hx, hz) * 0.12, 36, 1, true), std({ color: '#c99a46', metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide })); shade.position.set(x, lampY, zs); g.add(shade);
    const b = new THREE.Mesh(new THREE.SphereGeometry(Math.min(hx, hz) * 0.07, 20, 14), bulb); b.position.set(x, lampY - Math.min(hx, hz) * 0.05, zs); g.add(b);
  }
  // لوحات أو مشاعل على الجدار البعيد
  if (room.kind === 'hall' || room.kind === 'wood' || room.kind === 'carpet') {
    const frame = std({ color: '#c99a46', metalness: 0.8, roughness: 0.35 });
    for (const s of [-1, 1]) {
      const fw = hx * 0.42, fh = H * 0.3, px = s * hx * 0.72;
      const f = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, unit * 0.4), frame); f.position.set(px, cy + H * 0.08, -D / 2 + unit * 0.3); g.add(f);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(fw * 0.86, fh * 0.86), new THREE.MeshBasicMaterial({ map: tex(128, 128, (ctx, w, h) => { const gr = ctx.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, room.a); gr.addColorStop(1, room.b); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); ctx.fillStyle = room.light; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.42, w * 0.2, 0, 7); ctx.fill(); }) }));
      pic.position.set(px, cy + H * 0.08, -D / 2 + unit * 0.55); g.add(pic);
      const sconce = new THREE.Mesh(new THREE.BoxGeometry(hx * 0.03, H * 0.16, unit * 0.8), bulb); sconce.position.set(s * hx * 0.3, cy + H * 0.06, -D / 2 + unit * 0.5); g.add(sconce);
    }
  }
  if (room.kind === 'arena') {
    // جمهور: صفوف من المقاعد المضيئة
    const crowd = tex(512, 128, (ctx, w, h) => { const r = seeded(3); ctx.fillStyle = '#12030a'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 600; i++) { ctx.fillStyle = `hsl(${r() * 360} 60% ${30 + r() * 45}%)`; ctx.fillRect(r() * w, r() * h, 4, 5); } });
    crowd.wrapS = THREE.RepeatWrapping; crowd.repeat.x = 2;
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.96, H * 0.42), new THREE.MeshBasicMaterial({ map: crowd })); cm.position.set(0, cy + H * 0.12, -D / 2 + unit * 0.4); g.add(cm);
  }
  if (withOpponent) {
    // شخصية الخصم المبسطة الجالسة في المقعد المقابل (اختيارية)
    const body = std({ color: '#1d2a4a', roughness: 0.8 }), skin = std({ color: '#b98563', roughness: 0.7 }), seat = std({ color: '#5a1a22', roughness: 0.8 });
    /* face: المقعد المقابل (أعلى اللوح). right / left: إلى يمين اللوح أو يساره حين يجلس اللاعب على ضلع عمودي.
       على اللوح الضخم يجلس الخصم عند ضلع خط رميه: الجالس ينظر إلى الداخل (نحو −x على اليمين)، والواقف على طرف اللوح يوافقه على ارتفاع الرأس */
    const side = withOpponent === 'right' || withOpponent === 'left', sg = withOpponent === 'left' ? -1 : 1, ext = Math.max(hx, hz);
    const s = Math.min(hx, hz) * (giant ? 0.085 : 0.34);
    // face: جالس خلف الضلع البعيد. side على لوح ضخم: واقف عند منتصف الضلع المقابل ينظر إلى صاحب الدور. side على طاولة عادية: جالس إلى يمينها
    const standing = side && giant;
    const x = side ? sg * (standing ? hx * 0.8 : hx * 1.3) : 0, z = side ? 0 : -hz * (giant ? 1.02 : 1.3);
    const turn = standing ? -sg * Math.PI / 2 : side ? -sg * Math.PI / 2 : 0, y0 = standing ? topY - ext * 0.05 : floorY + s * 1.25;
    const man = new THREE.Group();
    const part = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; man.add(m); return m; };
    part(new THREE.BoxGeometry(s * 1.3, s * 1.9, s * 1.1), seat, 0, -s * 0.3, -s * 0.75);
    part(new THREE.CapsuleGeometry(s * 0.52, s * 1.1, 4, 12), body, 0, s * 0.75, 0);
    part(new THREE.SphereGeometry(s * 0.44, 20, 14), skin, 0, s * 2.05, 0.02);
    const hair = part(new THREE.SphereGeometry(s * 0.46, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), std({ color: '#17110e', roughness: 0.9 }), 0, s * 2.1, -0.03);
    void hair;
    for (const a of [-1, 1]) { const arm = part(new THREE.CapsuleGeometry(s * 0.17, s * 1.1, 4, 8), body, a * s * 0.72, s * 0.95, s * 0.42); arm.rotation.x = 1.05; }
    man.position.set(x, y0, z); man.rotation.y = turn; g.add(man);
  }
  const light = new THREE.PointLight(room.light, 0, 0, 2); light.position.set(0, lampY - unit * 4, 0);
  void unit;
  return { group: g, half: [W / 2 - unit * 6, D / 2 - unit * 6], lampY, light, floorY, height: H, extra: [W / 2 - hx, D / 2 - hz] };
}

// التحقق من الضربة: العميل يرسل نية الضربة فقط، ولا يرسل أبداً نتيجة أو مواضع
import { tableOf, strikerSpot, sideOf, spotFree } from '../src/engine/rules.js';

const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/* يعيد ضربة منقّاة أو سبب الرفض */
export function checkShot(m, s) {
  if (!s || typeof s !== 'object') return { error: 'bad_shot' };
  if (!num(s.angle, -1e4, 1e4) || !num(s.power, 0.04, 1)) return { error: 'bad_shot' };
  const shot = { angle: s.angle, power: s.power, spinX: 0, spinY: 0, t: 0 };
  const T = tableOf(m);
  if (m.game === 'carrom') {
    if (!num(s.t, -1, 1)) return { error: 'bad_shot' };
    shot.t = s.t;
    const [x, y] = strikerSpot(sideOf(m), shot.t);
    if (!spotFree(m, x, y, T.strikerR)) return { error: 'striker_blocked' };
  } else {
    const sx = s.spinX ?? 0, sy = s.spinY ?? 0;
    if (!num(sx, -1, 1) || !num(sy, -1, 1) || Math.hypot(sx, sy) > 1.001) return { error: 'bad_shot' };
    shot.spinX = sx; shot.spinY = sy;
    if (s.cue != null) {
      // وضع البيضاء مسموح فقط بعد خطأ الخصم، وفي مكان خالٍ داخل الطاولة
      if (!m.hand) return { error: 'no_ball_in_hand' };
      const [x, y] = Array.isArray(s.cue) ? s.cue : [];
      if (!num(x, -T.W / 2 + T.R, T.W / 2 - T.R) || !num(y, -T.H / 2 + T.R, T.H / 2 - T.R) || !spotFree(m, x, y, T.R) || T.pockets.some((p) => Math.hypot(p.x - x, p.y - y) <= p.r + 1)) return { error: 'bad_cue_spot' };
      shot.cue = [x, y];
    }
  }
  return { shot };
}

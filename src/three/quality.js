// مستويات الجودة: كل مستوى له دقة رسم وحجم خريطة ظل وتفاصيل هندسة واضحة
export const QUALITY = {
  low: { dpr: 1, shadow: 0, aniso: 2, seg: 20, aa: false, radius: 4, env: 0.35 },
  medium: { dpr: 1.25, shadow: 1024, aniso: 4, seg: 28, aa: true, radius: 4, env: 0.5 },
  high: { dpr: 2, shadow: 2048, aniso: 8, seg: 40, aa: true, radius: 3, env: 0.65 },
  ultra: { dpr: 2.5, shadow: 2048, aniso: 16, seg: 56, aa: true, radius: 1, env: 0.85 },
};
export const qOf = (q) => QUALITY[q] || QUALITY.high;

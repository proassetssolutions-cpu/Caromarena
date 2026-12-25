// أنماط الكيرم الإقليمية: لكل نمط طاولة بقياساتها وموادها وقطعها وقواعدها المستقلة
// مقياس موحّد: وحدة واحدة = قطر قرص اللاعب في ذلك النمط. الأرقام هنا نسب وليست قياسات مصنع،
// لأن الوثيقة لم تذكر أبعاداً ولا قواعد، فأُبقيت القواعد موسومة «مقترحة وقابلة للتعديل».
// هندسة اللوح محسوبة لا مخمَّنة: التشكيلة داخل اللوح، وخطا الرمي بعيدان عن الأقراص والجيوب والحواف
// (يتحقق منها tests/regional.test.mjs).
import { giant, registerTable } from './physics.js';

const T = (ar, en) => ({ ar, en });

/* خط الرمي لكل مقعد. h: اللاعبان متقابلان على الضلعين الأفقيين (أسفل/أعلى). v: على الضلعين العموديين (يسار/يمين)
   الأول على الجهة الموجبة والثاني على المقابلة، فيتجه المضرب نحو المركز من كلا المقعدين.
   تُرجع [موضع المضرب عند t، وحدة اتجاه الضربة نحو الداخل، ووحدة امتداد الخط] */
const seatFns = {
  h: (t, side, u) => (side === 2 ? [-t.baseY, -u] : side === 3 ? [t.baseY, u] : [side === 1 ? -u : u, side === 1 ? -t.baseY : t.baseY]),
  v: (t, side, u) => (side === 2 ? [-t.baseY, -u] : side === 3 ? [t.baseY, u] : [side === 1 ? -u : u, side === 1 ? -t.baseY : t.baseY]),
};
export const seatSpot = (t, seat, side, u) => seatFns[seat](t, side, u);
/* اتجاه النظر من كل مقعد: الكاميرا تجلس عند هذا الاتجاه من المركز (0 خلف اللاعب الأول في h: جهة +y) */
export const SEAT_YAW = { h: [0, Math.PI, -Math.PI / 2, Math.PI / 2], v: [Math.PI / 2, -Math.PI / 2, Math.PI, 0] };

/* تشكيلات البداية: الإحداثيات بوحدة نصف قطر القرص (نصف قطر القرص فيها 1)، مثل بقية مقاسات الطاولة */
const ring = (n, gap, off) => { const rad = gap / (2 * Math.sin(Math.PI / n)); return Array.from({ length: n }, (_, i) => { const a = off + (i / n) * Math.PI * 2; return { x: Math.cos(a) * rad, y: Math.sin(a) * rad }; }); };
const off = (list, x0, y0) => list.map((c) => ({ ...c, x: c.x + x0, y: c.y + y0 }));

export const REGIONS = {
  pakistani: {
    id: 'pakistani', hall: 0, style: 'marble', emblem: '#f4ead0',
    name: T('الكيرم الباكستاني الملكي', 'Pakistani Royal Carrom'), short: T('باكستاني', 'Pakistani'),
    about: T('لوح ضخم بسطح رخامي أخضر داكن فوق منضدة، وأقراص كبيرة وخطوط هندسية بيضاء، كما في صور المرجع.', 'A large dark green marble slab on a counter, large coins and white geometric lines, as in the reference photo.'),
    dimensions: T('لوح مربع فوق منضدة، عرضه نحو ١٨ قطر قرص وطوله نحو ٢١ قطراً (القياس الحقيقي بالسنتيمتر غير مؤكد بعد)، والقرص الكبير نحو ٧–٨ سم، والمضرب أكبر من قرص اللاعب، وجيب دائري في كل زاوية، وخط الرمي قريب من الحافة.', 'A square slab on a counter, about 18 coin diameters wide and 21 deep (the true size in centimetres is not yet confirmed), large coins of about 7–8 cm, a striker larger than the coins, a round pocket in each corner and a shot line close to the edge.'),
    /* كل المقاسات بوحدة نصف قطر القرص: W و H عرض سطح اللعب وطوله، base بعد خط الرمي عن المركز، baseX نصف مداه،
       striker نسبة نصف قطر المضرب، pocket نسبة نصف قطر الجيب، rail و depth سماكة الإطار وعمقه. كلها قابلة للضبط */
    table: { aspect: 1, R: 3.2, W: 21, H: 21, striker: 1.3, mass: 1, strikerM: 3.2, pocket: 1.45, corner: 1.2, base: 5.4, baseX: 7.2, rail: 2.6, depth: 1.05, seat: 'h', ink: 'frame', roll: 25, ballE: 0.88, railE: 0.66, max: 112 },
    look: { face: '#123528', vein: '#a8c6b3', ink: '#f2ecd8', frame: '#5d311c', rim: '#c8a45c', w: '#ece7da', b: '#0f1012', q: '#c81f2c', qRing: '#e9c46a', sw: '#f1ece0', sb: '#2a2c2f', stri: '#3a3d41', striRing: '#e8b85a' },
    pieces: T('ثلاثة أقراص بيضاء وثلاثة سوداء وملكة حمراء في الوسط، ومضرب تقليدي كبير.', 'Three white coins, three black and a red queen in the centre, and a large traditional striker.'),
    rules: { key: 'pakistani', queen: 'own', cover: 'next', foul: 'due', due: 1, breakShots: 1, seat: 'h', target: 3, coverAt: 1, ready: 1 },
    rulesText: [
      T('سبعة أقراص في الوسط: ملكة حمراء تحيط بها ستة (ثلاثة بيضاء وثلاثة سوداء)، واللاعبان متقابلان على ضلعين متقابلين.', 'Seven coins in the centre: a red queen with six around it (three white, three black); the players face each other across the board.'),
      T('رمية الافتتاح: ضربة واحدة لأي قرص. أول قرص من لون يُدخل يحدد لون صاحبه.', 'Opening shot: one strike at any coin. The first coloured coin pocketed decides whose colour is whose.'),
      T('الرمي من خطك فقط: لا يجوز المضرب فوق قرص.', 'Strike only from your own line; the striker may not overlap a coin.'),
      T('من يُدخل قرصاً من لونه يبقى دوره، وإلا انتقل الدور.', 'Pocket a coin of your colour and you keep your turn, otherwise the turn passes.'),
      T('الملكة تُدخل في أي وقت بعد تحديد اللونين، ثم تُغطّى بقرص من لونك في الضربة التالية؛ وإن لم تُغطَّ عادت للوسط.', 'The queen may be pocketed at any time once colours are known, then must be covered by one of your own coins on your next shot; if not covered it returns to the centre.'),
      T('خطأ: سقوط المضرب في الجيب. العقوبة: يرجع قرص من أقراصك (أو ما أدخلته منها) إلى الوسط وينتقل الدور.', 'Foul: the striker drops into a pocket. Penalty: one of your pocketed coins (or one pocketed with it) returns to the centre and the turn passes.'),
      T('الفوز لمن يُدخل أقراصه الثلاثة كلها بعد تغطية الملكة. النقاط: قرص من أقراص خصمك الباقية +١، والملكة +٣.', 'Win by pocketing all three of your coins after the queen is covered. Points: one per opponent coin left, plus 3 for the queen.'),
    ],
  },
  iranian: {
    id: 'iranian', hall: 1, style: 'wood', emblem: '#1f6f5a',
    name: T('الكيرم الإيراني التراثي', 'Iranian Heritage Carrom'), short: T('إيراني', 'Iranian'),
    about: T('لوح خشبي تراثي أطول من عرضه قليلاً، وقطعه خشبية: ٩ بيضاء و٩ سوداء مصطفّة في صفّين، بلا ملكة. لم تصلني صور مرجع له بعد.', 'A wooden heritage board, slightly longer than it is wide, with wooden pieces: 9 white and 9 black set in two rows, no queen. No reference photos have reached me for it yet.'),
    dimensions: T('اللوح نحو ٢٦ قطر قرص عرضاً و٣٢ قطراً طولاً (القياس الحقيقي غير مؤكد بعد)، والقرص والمضرب خشبيان، وخطا الرمي على الضلعين العريضين أبعد قليلاً من الحافة.', 'The board is about 26 coin diameters wide and 32 deep (the true size is not yet confirmed), wooden coins and striker, and shot lines on the two wide sides set a little further from the edge.'),
    table: { aspect: 26 / 32, R: 3.3, W: 26, H: 32, striker: 1.2, mass: 1, strikerM: 2.4, pocket: 1.3, corner: 1.2, base: 11.4, baseX: 9, rail: 2.1, depth: 0.8, seat: 'h', ink: 'diamond', roll: 32, ballE: 0.84, railE: 0.7, max: 124 },
    look: { face: '#e9cf9c', vein: '#c9a36a', ink: '#6b2a1a', frame: '#5a2c18', rim: '#7a4326', w: '#fbf4e2', b: '#1f120b', q: '#0f7a5c', qRing: '#e8c66a', sw: '#f3ead6', sb: '#4a3424', stri: '#7a2e22', striRing: '#e8c66a' },
    pieces: T('أقراص خشبية منقوشة بلون العاج والجوز، ومضرب خشبي بحلقة نحاسية.', 'Engraved wooden coins in ivory and walnut, and a wooden striker with a brass ring.'),
    rules: { key: 'iranian', queen: 'none', cover: 'none', foul: 'none', due: 0, breakShots: 3, seat: 'h', target: 9, coverAt: 0, ready: 0 },
    rulesText: [
      T('٩ أقراص بيضاء و٩ سوداء في صفّين متقابلين وسط اللوح، ولا ملكة.', '9 white and 9 black coins in two facing rows in the centre, no queen.'),
      T('رمية الافتتاح ثلاث ضربات: لكل لاعب ثلاث ضربات من خطه يُضرب فيها أي قرص، وأول قرص من لون يُدخل يحدد لون صاحبه.', 'The opening is three shots: each player has three shots from their line at any coin, and the first coloured coin pocketed decides whose colour is whose.'),
      T('الرمي من خطك فقط: لا يجوز المضرب فوق قرص.', 'Strike only from your own line; the striker may not overlap a coin.'),
      T('من يُدخل قرصاً من لونه يبقى دوره، وإلا انتقل الدور.', 'Pocket a coin of your colour and you keep your turn, otherwise the turn passes.'),
      T('سقوط المضرب في الجيب يُنهي دورك بلا عقوبة، ولا يُحتسب قرص دخل معه.', 'If the striker drops into a pocket your turn ends with no penalty, and any coin pocketed with it does not count.'),
      T('الفوز لمن يُدخل أقراصه التسعة كلها. النقاط: قرص من أقراص خصمك الباقية +١.', 'Win by pocketing all nine of your coins. Points: one per opponent coin left.'),
    ],
  },
  kurdish: {
    id: 'kurdish', hall: 2, style: 'carpet', emblem: '#c8102e',
    name: T('الكيرم الكردي التراثي', 'Kurdish Heritage Carrom'), short: T('كردي', 'Kurdish'),
    about: T('لوح تراثي على سجادة، أعرض من طوله، يُلعب من الضلعين القصيرين، وفيه قرص ذهبي واحد يُحتسب لكل من يُدخله. لم تصلني صور مرجع له بعد.', 'A heritage board laid on a carpet, wider than it is long, played from the two short ends, with a single golden coin that scores for whoever pockets it. No reference photos have reached me for it yet.'),
    dimensions: T('اللوح نحو ٢٨ قطر قرص طولاً بين اللاعبين و٢٤ عرضاً (القياس الحقيقي غير مؤكد بعد)، ولكل لاعب خط رمي على ضلع قصير.', 'The board is about 28 coin diameters from player to player and 24 across (the true size is not yet confirmed), with a shot line on each short end.'),
    table: { aspect: 24 / 28, R: 3.4, W: 28, H: 24, striker: 1.25, mass: 1, strikerM: 3, pocket: 1.45, corner: 1.2, base: 8, baseX: 10.2, rail: 2.9, depth: 0.9, seat: 'v', ink: 'carpet', roll: 28, ballE: 0.9, railE: 0.68, max: 116 },
    look: { face: '#5c1a22', vein: '#d9a441', ink: '#ecca7e', frame: '#2f1a12', rim: '#c99a46', w: '#f8f0dc', b: '#0d0b0c', q: '#f0a91c', qRing: '#fff0b8', sw: '#f4ecd8', sb: '#1d1a1a', stri: '#f1e6c8', striRing: '#1f8a4c' },
    pieces: T('أقراص كبيرة بلون العاج والأسود وقرص ذهبي في الوسط، ومضرب عاجي بحلقة خضراء.', 'Large ivory and black coins, one golden coin in the centre, and an ivory striker with a green ring.'),
    rules: { key: 'kurdish', queen: 'bonus', cover: 'none', foul: 'one', due: 1, breakShots: 1, seat: 'v', target: 7, coverAt: 0, ready: 0 },
    rulesText: [
      T('١٥ قرصاً (سبعة بيضاء وثمانية سوداء) في دائرة حول قرص ذهبي، ويُلعب من الضلعين القصيرين: اللاعب الأول يسار اللوح والثاني يمينه.', '15 coins (seven white, eight black) in a ring around a golden coin, played from the short ends: player one on the left of the board, player two on the right.'),
      T('رمية الافتتاح: ضربة واحدة لأي قرص. أول قرص من لون يُدخل يحدد لون صاحبه.', 'Opening shot: one strike at any coin. The first coloured coin pocketed decides whose colour is whose.'),
      T('من يُدخل قرصاً من لونه أو القرص الذهبي يبقى دوره، وإلا انتقل الدور.', 'Pocket a coin of your colour or the golden coin and you keep your turn, otherwise the turn passes.'),
      T('القرص الذهبي نقطتان إضافيتان لمن يُدخله، ولا يحتاج تغطية.', 'The golden coin is a bonus of two points for whoever pockets it and needs no cover.'),
      T('خطأ: سقوط المضرب في الجيب. العقوبة: يرجع قرص من أقراصك (أو القرص الذهبي إن دخل، وإلا قرص أدخلته) وينتقل الدور.', 'Foul: the striker drops into a pocket. Penalty: one of your coins returns (or the golden coin if it went in, otherwise one coin you pocketed) and the turn passes.'),
      T('الفوز لمن يُدخل أقراصه كلها. النقاط: قرص من أقراص خصمك الباقية +١، والقرص الذهبي +٢.', 'Win by pocketing all your coins. Points: one per opponent coin left, plus 2 for the golden coin.'),
    ],
  },
  royalmarble: {
    id: 'royalmarble', hall: 3, style: 'ceramic', emblem: '#a51fb8',
    name: T('رويال ماربل الملكي', 'ROYAL MARBLE Carrom'), short: T('رويال ماربل', 'Royal Marble'),
    about: T('طاولة مستطيلة بسطح سيراميك أخضر مصقول وإطار خشبي عريض بأركان مثبتة ببرشامات، وحلقة مضرب بنفسجية مفتوحة الوسط تُلعب بالسحب والإفلات كالرخام اليدوي في الفيديو المرجعي.', 'A rectangular table with a polished green ceramic surface and a wide wooden rail with riveted corners, and an open purple ring striker played by drag-and-flick like the hand marble in the reference video.'),
    dimensions: T('الأبعاد النهائية المعتمدة: سطح اللعب 52×36 بوحدة نصف قطر القطعة، أي 114.4×79.2 سم عند R=2.2 سم. القطعة بنصف قطر 2.2 سم، والحلقة المضرب بنصف قطر خارجي 5.72 سم وفتحة داخلية حقيقية عبرية 3.34 سم، وجيب دائري بكل زاوية بنصف قطر 3.3 سم عند تفعيل الجيوب.', 'Final approved dimensions: playing surface 52×36 in coin-radius units, i.e. 114.4×79.2 cm at R=2.2 cm. Coin radius 2.2 cm, ring striker outer radius 5.72 cm with a real 3.34 cm-radius opening, and a round pocket in each corner of radius 3.3 cm when pockets are enabled.'),
    table: { aspect: 52 / 36, R: 2.2, W: 52, H: 36, striker: 2.6, mass: 1, strikerM: 3.4, pocket: 1.5, corner: 1.15, base: 13.5, baseX: 16, rail: 4.5, depth: 1.9, seat: 'h', ink: 'royal', roll: 26, ballE: 0.9, railE: 0.68, max: 150, ringInset: 1.7 },
    look: { face: '#173b2d', vein: '#2a6a4e', ink: '#f0ead8', frame: '#743a1e', rim: '#9c7c4c', w: '#e9e0bc', b: '#17181a', q: '#c81f2c', qRing: '#f2d38a', sw: '#a51fb8', sb: '#7c148e', stri: '#a51fb8', striRing: '#d24be0' },
    pieces: T('19 قطعة: ملكة حمراء في الوسط حولها حلقتان من 6 و12 قطعة (9 بيضاء و9 سوداء)، وحلقة مضرب بنفسجية مفتوحة الوسط بحجم القطع الكبيرة — القرص حر داخل فتحتها فلا يصطدم بها من الداخل إلا عند جدارها الداخلي.', '19 pieces: a red queen in the centre wrapped by two rings of 6 and 12 coins (9 white, 9 black), and an open-centre purple ring striker — a coin inside its opening is free until it reaches the inner wall.'),
    rules: { key: 'royalmarble', queen: 'own', cover: 'next', foul: 'due', due: 1, breakShots: 1, seat: 'h', target: 9, coverAt: 1, ready: 1 },
    rulesText: [
      T('19 قطعة في الوسط: ملكة حمراء، وحلقة داخلية من ست قطع وحلقة خارجية من اثنتي عشرة (9 بيضاء و9 سوداء)، واللاعبان متقابلان على الضلعين الطويلين.', '19 coins in the centre: a red queen, an inner ring of six and an outer ring of twelve (9 white, 9 black); the players face each other across the long sides.'),
      T('المضرب حلقة بنفسجية مفتوحة الوسط بفيزياء حلقية حقيقية: تصطدم الأقراص بجدارها الخارجي وتستطيع القرص داخل فتحتها أن يعبر حراً حتى يلامس جدارها الداخلي. يمكن إيقاف الفيزياء الحلقية من شاشة الإعداد.', 'The striker is an open-centre purple ring with real annulus physics: coins collide with its outer wall, and a coin inside its opening travels freely until it touches the inner wall. Annulus physics can be switched off on the setup screen.'),
      T('رمية الافتتاح: ضربة واحدة لأي قرص. أول قرص من لون يُدخل يحدد لون صاحبه.', 'Opening shot: one strike at any coin. The first coloured coin pocketed decides whose colour is whose.'),
      T('الرمي من خطك فقط: لا يجوز المضرب فوق قرص.', 'Strike only from your own line; the striker may not overlap a coin.'),
      T('من يُدخل قرصاً من لونه يبقى دوره، وإلا انتقل الدور.', 'Pocket a coin of your colour and you keep your turn, otherwise the turn passes.'),
      T('الملكة تُدخل في أي وقت بعد تحديد اللونين، ثم تُغطّى بقرص من لونك في الضربة التالية؛ وإن لم تُغطّ عادت للوسط.', 'The queen may be pocketed at any time once colours are known, then must be covered by one of your own coins on your next shot; if not covered it returns to the centre.'),
      T('خطأ: سقوط المضرب الحلقة في الجيب. العقوبة: يرجع قرص من أقراصك إلى الوسط وينتقل الدور.', 'Foul: the ring striker drops into a pocket. Penalty: one of your coins returns to the centre and the turn passes.'),
      T('الفوز لمن يُدخل أقراصه التسعة كلها بعد تغطية الملكة. النقاط: قرص من أقراص خصمك الباقية +١، والملكة +٣. وضع «دون جيوب» متاح في التدريب الحر فقط كساحة رماية حرة بلا فوز.', 'Win by pocketing all nine of your coins after covering the queen. Points: one per opponent coin left, plus 3 for the queen. The no-pockets option is available in free practice only, as a free shooting sandbox with no win.'),
    ],
  },
};
export const REGION_IDS = Object.keys(REGIONS);
for (const id of REGION_IDS) { const r = REGIONS[id]; registerTable(id, giant({ id, seat: r.rules.seat, ...r.table })); }

/* قواعد النمط كلها قابلة للتعديل من مكان واحد؛ يُعاد بناء الطاولة إن تغيّر المقعد */
export const setRule = (id, patch) => { const r = REGIONS[id].rules; Object.assign(r, patch); registerTable(id, giant({ id, seat: r.seat, ...REGIONS[id].table })); return r; };

export const RULES = {
  pakistani: {
    /* ملكة في الوسط وحولها ستة أقراص */
    layout() {
      const out = [{ kind: 'q', x: 0, y: 0 }];
      return out.concat(ring(6, 2.03, Math.PI / 6).map((c, i) => ({ kind: i % 2 ? 'b' : 'w', ...c })));
    },
  },
  iranian: {
    /* صفّان متقابلان من تسعة على امتداد طول اللوح: المسافة بين مركزي قرصين متجاورين 2.04 من أنصاف الأقطار (أي أكثر من قطر بقليل) */
    layout() {
      const out = [], dx = 1.04, dy = 2.04;
      for (let i = 0; i < 9; i++) { const y = (i - 4) * dy; out.push({ kind: 'w', x: -dx, y }, { kind: 'b', x: dx, y }); }
      return out;
    },
  },
  kurdish: {
    /* دائرة من خمسة عشر قرصاً حول القرص الذهبي، والذهبي مزاح قليلاً عن المركز */
    layout(T) {
      const out = [{ kind: 'q', x: -T.R * 0.12, y: 0 }];
      return out.concat(off(ring(15, 2.03, -Math.PI / 2), 0, 0).map((c, i) => ({ kind: i % 2 ? 'b' : 'w', ...c })));
    },
  },
  royalmarble: {
    /* تشكيلة رويال ماربل المعتمدة: الملكة في الوسط، حلقة 6 بإزاحة 30°، وحلقة 12 مدوّرة 15° فتتشابك منتظماً بين أقراص الداخلية — 19 قطعة (9 بيضاء و9 سوداء وملكة).
       الفجوة بين مركزي قرصين متجاورين 2.05 من أنصاف الأقطار كما في النموذج الأولي المعتمد، والتدوير يمنع تداخل الأزواج المحاذية شعاعياً */
    layout() {
      const out = [{ kind: 'q', x: 0, y: 0 }];
      out.push(...ring(6, 2.05, Math.PI / 6).map((c, i) => ({ kind: i % 2 ? 'b' : 'w', ...c })));
      out.push(...ring(12, 2.05, Math.PI / 12).map((c, i) => ({ kind: i % 2 ? 'w' : 'b', ...c })));
      return out;
    },
  },
};

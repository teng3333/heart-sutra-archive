/* 曼荼羅背景(src/js/mandala/)の通し検査。画面なし。
   docs/mandala/verify/sim.js と同じ観点を、移植後のコードに対して確かめる:
   章の順番 / 数値の異常が0 / 完成後に止まらない / 色の急変がない。
   (場面転換がフレーズの頭に乗るか、は解析データが入る段階2で足す。いまは擬似の拍なので対象外)
   絵の見た目は検査しない(それはブラウザで見る)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '..', 'src', 'js', 'mandala');
const FILES = ['config.js', 'render.js', 'glyph.js', 'analysis.js', 'voice.js', 'cues.js', 'story.js'];

/* 画面の代わり。gl は渡された値を名前ごとに覚えるだけ。2D は何も描かない */
function makeWorld(cw = 800, ch = 600, opt = {}) {
  const w = { nan: 0, cap: {} };
  const chk = (n, a) => { w.cap[n] = Array.from(a); for (const v of a) if (!(v === v) || !isFinite(v)) w.nan++; };
  const gl = new Proxy({}, { get(t, k) {
    if (k === 'getProgramParameter') return () => true;
    if (k === 'getUniformLocation') return (p, n) => n;
    if (k === 'getAttribLocation') return () => 0;
    if (typeof k === 'string' && k.startsWith('uniform')) return (n, ...a) => chk(n, a.length === 1 && a[0].length ? a[0] : a);
    return typeof k === 'string' && k === k.toUpperCase() ? 1 : () => ({});
  } });
  const c2d = new Proxy({}, { get(t, k) {
    if (k === 'getImageData') return (a, b, ww, hh) => {
      const d = new Uint8ClampedArray(ww * hh * 4);
      for (let i = 0; i < d.length; i += 4) { d[i] = 200; d[i + 1] = 150; d[i + 2] = 90; d[i + 3] = (i / 4 % 7 === 0) ? 255 : 0; }
      return { data: d };
    };
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
    return typeof t[k] !== 'undefined' ? t[k] : () => {};
  }, set(t, k, v) { t[k] = v; return true; } });
  const canvas = (cw, ch) => ({ width: 0, height: 0, clientWidth: cw, clientHeight: ch, style: {}, getContext: () => c2d });
  const node = () => ({ textContent: '', on: false, classList: { toggle(c, v) { this.on = v; }, remove() { this.on = false; }, on: false } });
  const window = {};
  const ctx = vm.createContext({ window, document: { createElement: () => canvas(150, 150) }, setTimeout: (f) => f(), console });
  /* opt.seed を渡すと、曼荼羅の乱数(Math.random)を、その種から決まる並びにする。同じ種なら、毎回同じ動きになる */
  if (opt.seed != null) vm.runInContext('Math.random=(function(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})(' + (opt.seed | 0) + ')', ctx);
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
  const M = window.OGSMandala;
  const credit = node(), crT = node(), crA = node();
  const gcStub = canvas(cw, ch);
  const engine = M.createEngine({ gl, gc: gcStub, gx: canvas(cw, Math.min(cw, ch)), credit, crT, crA, marks: [canvas(120, 120)], cfg: M.CFG, dpr: 2, reduce: false, square: !!opt.square });
  return { w, M, engine, credit, crT, crA, gcStub };
}

/* 1曲ぶんを通す。len 秒の曲を、毎秒60コマで最後まで */
function playThrough(world, len) {
  const { w, engine } = world;
  const seen = [], rows = [];
  let prevCa = null, prevA = null;
  for (let f = 0; f <= len * 60; f++) {
    const ts = f * 1000 / 60;
    engine.frame(ts, f / (len * 60), false);
    const ch = engine.chapter();
    if (seen[seen.length - 1] !== ch) seen.push(ch);
    const ca = w.cap.Ca;
    let dCa = 0;
    if (prevCa) for (let i = 0; i < ca.length; i++) {
      if (!(prevA[Math.floor(i / 3)] > 0.03)) continue;   // 見えていない曼荼羅の色は数えない(sim.js と同じ数え方)
      dCa = Math.max(dCa, Math.abs(ca[i] - prevCa[i]));
    }
    prevCa = ca.slice(); prevA = w.cap.A.slice();
    rows.push({ ch, Z: w.cap.Z[0], Rr: w.cap.Rr[0], dCa, Sk: w.cap.Sk.slice(), As: w.cap.As[0], Pf: w.cap.Pf.slice(), A: w.cap.A.slice(), An: w.cap.An.slice(), pal: engine.state.pal });
  }
  return { seen, rows };
}

test('mandala: chapters run in order with no bad numbers, and the finished mandala keeps moving', () => {
  const world = makeWorld();
  assert.ok(world.engine, '描画の準備ができること');
  world.engine.setTrack(147, '般若心経 Ambient', 'TENG3', { wood: 33, fire: 4, earth: 13, metal: 13, water: 37 });
  const { seen, rows } = playThrough(world, 100);

  assert.deepStrictEqual(seen.map((i) => world.engine.names[i]),
    ['無', '一点', '誕生', '生成', '秩序へ', '曼荼羅', '大波', '一字', '無'], '章の順番');
  assert.strictEqual(world.w.nan, 0, '数値の異常(NaN・無限大)が0件');

  /* 完成後(「曼荼羅」の章)に止まらない: 流れ(Z)も輪の回転(Rr)も、毎コマ動いている */
  let stoppedZ = 0, stoppedR = 0, n = 0;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].ch !== 5 || rows[i - 1].ch !== 5) continue;
    n++;
    if (rows[i].Z === rows[i - 1].Z) stoppedZ++;
    if (rows[i].Rr === rows[i - 1].Rr) stoppedR++;
  }
  assert.ok(n > 60, '「曼荼羅」の章が1秒以上ある');
  assert.strictEqual(stoppedZ, 0, '流れが止まったコマが0');
  assert.strictEqual(stoppedR, 0, '輪の回転が止まったコマが0');

  /* 色の急変がない: 「秩序へ」では少しずつ染まり、「曼荼羅」では色が動かない */
  const maxIn = (ch) => rows.filter((r) => r.ch === ch).reduce((m, r) => Math.max(m, r.dCa), 0);
  assert.ok(maxIn(4) < 0.02, '「秩序へ」の色の変化は1コマあたり 0.02 未満(実測 ' + maxIn(4).toExponential(2) + ')');
  assert.ok(maxIn(5) < 0.001, '「曼荼羅」の章では色が動かない(実測 ' + maxIn(5).toExponential(2) + ')');

  assert.strictEqual(world.credit.classList.on, true, '最後にクレジットが出ている');
  assert.strictEqual(world.crT.textContent, '般若心経 Ambient', '曲名は実データ');
  assert.strictEqual(world.crA.textContent, 'TENG3', '作者は実データ');
});

test('mandala: the glyph is fixed per track and takes its temperament from five_elements', () => {
  const five = { wood: 33, fire: 4, earth: 13, metal: 13, water: 37 };
  const a = makeWorld(), b = makeWorld(), c = makeWorld();
  a.engine.setTrack(147, 't', 'a', five);
  b.engine.setTrack(147, 't', 'a', five);
  c.engine.setTrack(147, 't', 'a', null);
  assert.strictEqual(a.engine.glyphCode, b.engine.glyphCode, '同じ曲は、いつ開いても同じ字');
  assert.ok(/^\d{7}$/.test(a.engine.glyphCode), '字は7つの部位の組み合わせ(試作 v2.9)');
  const el = Array.from(a.engine.glyphEl);
  assert.strictEqual(el.length, 5);
  assert.strictEqual(el[4], 1, 'いちばん強い要素(水)が1になる');
  assert.ok(el[1] < el[0] && el[0] < el[4], '配合の大小がそのまま気質の強弱になる');
  const fallback = Array.from(c.engine.glyphEl);
  assert.strictEqual(Math.max(...fallback), 1, '五行の無い曲は、試作の仮の決め方(最大が1)');
});

test('mandala: a new track, or seeking back, starts again from nothing', () => {
  const world = makeWorld();
  world.engine.setTrack(70, 'A', 'a', null);
  for (let f = 0; f <= 3000; f++) world.engine.frame(f * 1000 / 60, 0.5 + f / 9000, false);   // 生成の途中から終盤へ
  assert.ok(world.engine.chapter() >= 4, '終盤まで進んでいる');
  world.engine.setTrack(24, 'B', 'b', null);
  world.engine.frame(3001 * 1000 / 60, 0, false);
  assert.strictEqual(world.engine.names[world.engine.chapter()], '無', '曲が替わったら「無」から');
  assert.strictEqual(world.credit.classList.on, false, 'クレジットは消えている');
  assert.strictEqual(world.crT.textContent, 'B');

  /* 巻き戻し: 終盤から頭へ戻しても、数値が壊れない */
  for (let f = 0; f <= 600; f++) world.engine.frame((3002 + f) * 1000 / 60, 0.9, false);
  for (let f = 0; f <= 600; f++) world.engine.frame((3603 + f) * 1000 / 60, 0.05, true);       // 止まっている間も動く
  assert.strictEqual(world.engine.names[world.engine.chapter()], '誕生');
  assert.strictEqual(world.w.nan, 0);
});

test('mandala: the code never touches AudioContext (music must not stop on phones)', () => {
  for (const f of FILES.concat(['index.js'])) {
    const code = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    /* 音を出す経路(AudioContext)や <audio> の取り込みは、どのファイルにも無いこと。
       解読だけに使う OfflineAudioContext は、試しの仕組み(index.js)にだけ許す */
    assert.ok(!/(?<!Offline)AudioContext|createMediaElementSource|createAnalyser|captureStream|createBufferSource/.test(code), f + ' が音の解析の仕組みを使っていない');
    if (f !== 'index.js') assert.ok(!/OfflineAudioContext|fetch\(/.test(code), f + ' は曲を取得も解読もしない');
  }
});

/* ── 試作 v2.2: 星・横長 ── */

test('mandala v2.2: stars keep moving, and change direction with the story', () => {
  const world = makeWorld(600, 600);
  world.engine.setTrack(147, 't', 'a', null);
  const { rows } = playThrough(world, 100);
  const by = (ch) => rows.filter((r) => r.ch === ch);
  const drift = (list) => { const a = list[0].Sk, b = list[list.length - 1].Sk; return [b[0] - a[0], b[1] - a[1]]; };
  /* 奥行き(Sk[2])は 0..1 を回るので、1コマごとの進みの向きで見る */
  const depthDir = (list) => { let s = 0; for (let i = 1; i < list.length; i++) { let d = list[i].Sk[2] - list[i - 1].Sk[2]; if (d > .5) d -= 1; if (d < -.5) d += 1; s += d; } return s; };
  let still = 0;
  for (let i = 1; i < rows.length; i++) if (rows[i].Sk[0] === rows[i - 1].Sk[0] && rows[i].Sk[1] === rows[i - 1].Sk[1] && rows[i].Sk[2] === rows[i - 1].Sk[2]) still++;
  assert.strictEqual(still, 0, '星が止まったコマが0');
  assert.ok(depthDir(by(2)) > 0, '誕生: 奥から手前へ');
  const d4 = drift(by(4));
  assert.ok(Math.abs(d4[1]) > Math.abs(d4[0]), '秩序へ: 縦の流れが主');
  assert.ok(depthDir(by(6)) > 0, '大波: 奥から手前へ');
  const last = by(8).slice(-120);
  assert.ok(depthDir(last) < 0, '終わりの無: 手前から奥へ');
  assert.strictEqual(world.w.nan, 0);
});

test('mandala v2.2: wide screens get two side mandalas, square and tall screens do not', () => {
  const run = (cw, ch) => { const w = makeWorld(cw, ch); w.engine.setTrack(147, 't', 'a', null); const r = playThrough(w, 100); return { w, st: w.engine.state, As: r.rows[r.rows.length - 1].As }; };
  const wide = run(1600, 900), square = run(600, 600), tall = run(390, 844), nearly = run(660, 600);
  assert.ok(Math.abs(wide.st.AR - 16 / 9) < 1e-9);
  assert.strictEqual(wide.st.wings, 2, '16:9 では両脇に一つずつ');
  assert.ok(Math.abs(wide.As - (1 + (16 / 9 - 1) * 0.75)) < 1e-6, '横へ広げる度合いが描画に渡っている');
  assert.strictEqual(square.st.wings, 0, '正方形では足さない');
  assert.strictEqual(square.As, 1);
  assert.strictEqual(tall.st.AR, 1, '縦長(スマホ)は正方形として扱う');
  assert.strictEqual(tall.st.wings, 0);
  assert.strictEqual(nearly.st.wings, 0, '縦横比 1.15 以下は横長にしない');
  for (const x of [wide, square, tall, nearly]) assert.strictEqual(x.w.w.nan, 0, '数値の異常が0件');
  /* 描く点の数の上限(約260万)。粉と字の canvas は、横は同じ・縦は短い辺 */
  const px = wide.st.px;
  assert.ok(px[0] * px[1] <= 2.6e6 * 1.01, '描く点の数が上限以内(実測 ' + px[0] * px[1] + ')');
  assert.strictEqual(px[2], px[0]);
  assert.strictEqual(tall.st.px[2], tall.st.px[3], '縦長では粉と字の canvas が正方形');
});

test('mandala v2.2: resizing re-fits the drawing size', () => {
  const world = makeWorld(1600, 900);
  const gcStub = world.gcStub;
  world.engine.setTrack(1, 't', 'a', null);
  world.engine.frame(0, 0.3, false);
  gcStub.clientWidth = 500; gcStub.clientHeight = 500;
  world.engine.resize();
  const st = world.engine.state;
  assert.strictEqual(st.AR, 1);
  assert.deepStrictEqual(Array.from(st.px).slice(0, 2), [1000, 1000], '全画面を出たら、小さい大きさに戻る');
});

/* ── 試作 v2.3: 花弁の型・色合い、OGS 側の正方形の扱い ── */

test('mandala v2.3: several petal types appear, blend smoothly, and colours stay calm', () => {
  const world = makeWorld(600, 600);
  world.engine.setTrack(147, 't', 'a', null);
  const { rows } = playThrough(world, 100);
  const types = new Set();
  let maxStep = 0, outOfRange = 0;
  for (let i = 0; i < rows.length; i++) {
    for (let k = 0; k < 12; k++) {
      const v = rows[i].Pf[k];
      if (!(v >= 0 && v <= 3)) outOfRange++;
      if (rows[i].A[k] > 0.5 && Math.abs(v - Math.round(v)) < 0.02) types.add(Math.round(v));
      /* 見えている曼荼羅の型が、1コマで飛ばない(生まれた瞬間を除く)。
         「見えている」= 濃さが0.03より大きく、かつ半径(An の2つ目)が0.02より大きい。前のコマも今のコマも。
         濃さだけで見ると、消えかけの枠が点の大きさで生まれ直す瞬間(型を引き直す)まで数えてしまい、時々失敗した(2026-11-14 REPORT 追記11) */
      const seen = (r) => r.A[k] > 0.03 && r.An[k * 2 + 1] > 0.02;
      if (i && seen(rows[i]) && seen(rows[i - 1]) && rows[i].ch >= 4) maxStep = Math.max(maxStep, Math.abs(v - rows[i - 1].Pf[k]));
    }
  }
  assert.strictEqual(outOfRange, 0, '花弁の型は 0〜3 の範囲');
  assert.ok(types.size >= 2, '花弁の型が2種類以上出る(実測 ' + [...types].sort().join(',') + ')');
  assert.ok(maxStep < 0.2, '結末へ向かう間、型はなめらかに混ざる(1コマ最大 ' + maxStep.toFixed(3) + ')');
  /* 色合いは常に落ち着いた色(温度0と1) */
  const calm = new Set(world.M.CFG.palettes.filter((P) => P.heat <= 1).map((P) => P.n));
  const used = new Set(rows.map((r) => r.pal));
  for (const n of used) assert.ok(calm.has(n), '落ち着いた色だけを使う(' + n + ')');
  assert.strictEqual(world.M.CFG.pop, false);
  assert.strictEqual(world.w.nan, 0);
});

test('mandala v2.3: touch devices are always treated as square, even in landscape', () => {
  const touch = makeWorld(812, 375, { square: true });
  touch.engine.setTrack(147, 't', 'a', null);
  const r = playThrough(touch, 100);
  const st = touch.engine.state;
  assert.strictEqual(st.AR, 1, '横向きでも正方形として扱う');
  assert.strictEqual(st.wings, 0, '両脇の曼荼羅を足さない');
  assert.strictEqual(r.rows[r.rows.length - 1].As, 1);
  assert.strictEqual(st.px[3], Math.min(st.px[0], st.px[1]), '粉と字の canvas の高さは短い辺');
  assert.strictEqual(touch.w.nan, 0);
  const mouse = makeWorld(812, 375);
  mouse.engine.setTrack(147, 't', 'a', null);
  mouse.engine.frame(0, 0.8, false);
  assert.ok(mouse.engine.state.AR > 2, 'マウスの端末では、これまでどおり縦横比で決まる');
});

/* ── 段階2の試し: 曲の下読み(preAnalyse)に合わせて動く ── */

/* 合成曲(verify/sim.js と同じ作り): 120拍/分(1小節2秒)。2秒から始まり、8秒ごとに和音が変わり、34/66/98秒で曲調が大きく変わる */
function makeSong() {
  const SR = 22050, DURS = 160, N = SR * DURS, x = new Float32Array(N);
  const loud = (s) => (s >= 34 && s < 66) || (s >= 98 && s < 146);
  let seed = 7; const rn = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - .5; };
  for (let i = 0; i < N; i++) {
    const s = i / SR; if (s < 2 || s > 154) continue;
    const L = loud(s), ph = Math.floor((s - 2) / 8), bt = (s - 2) % 0.5, bi = Math.floor((s - 2) / 0.5) % 4;
    let v = Math.sin(2 * Math.PI * 55 * bt * (1 + 2 * Math.exp(-bt * 30))) * Math.exp(-bt * 14) * (bi === 0 ? 0.9 : 0.55) * (L ? 1 : 0.6);
    const f0 = [220, 262, 196, 247, 233, 294][ph % 6]; v += Math.sin(2 * Math.PI * f0 * s) * (L ? 0.28 : 0.12) + Math.sin(2 * Math.PI * f0 * 1.5 * s) * (L ? 0.15 : 0.05);
    if (L) { const h = (s - 2) % 0.25; v += rn() * Math.exp(-h * 40) * 0.5; }
    x[i] = v * Math.min(1, (154 - s) / 8);
  }
  return { sampleRate: SR, duration: DURS, numberOfChannels: 1, length: N, getChannelData: () => x };
}

test('mandala trial: with a pre-analysis, scenes change only on phrase heads', () => {
  const world = makeWorld(600, 600);
  const pre = world.M.preAnalyse(makeSong());
  assert.ok(Math.abs(pre.bpm - 120) < 1, '合成曲のテンポ(120拍/分)を割り出せる(実測 ' + pre.bpm.toFixed(1) + ')');
  assert.ok(pre.cuts.length > 10, '節の頭が割り出せている');

  world.engine.setTrack(147, 't', 'a', null);
  world.engine.setAnalysis(pre, 0);
  const an = world.engine.analysis;
  const seen = [], chAt = {};
  for (let f = 0; f <= 160 * 60; f++) {
    const tm = f / 60;
    world.engine.frame(f * 1000 / 60, tm / 160, false, tm);
    const ch = world.engine.chapter();
    if (seen[seen.length - 1] !== ch) { seen.push(ch); chAt[ch] = tm; }
  }
  assert.deepStrictEqual(seen.map((i) => world.engine.names[i]),
    ['無', '一点', '誕生', '生成', '秩序へ', '曼荼羅', '大波', '一字', '無'], '章の順番');
  assert.strictEqual(world.w.nan, 0, '数値の異常が0件');

  /* 場面転換: 切り替わった時の再生位置と、下読みで割り出した節の頭の差が、1コマ(1/60秒)＋0.01秒以内。
     節の頭そのものは、合成曲の節の頭(2秒から8秒ごと)に乗っている */
  const log = world.engine.cutLog;
  assert.ok(log.length >= 10, '場面転換が10回以上(実測 ' + log.length + ')');
  for (const [at, cut] of log) {
    assert.ok(at - cut >= 0 && at - cut <= 1 / 60 + 0.01, '節の頭の直後に切り替わる(差 ' + (at - cut).toFixed(3) + '秒)');
    const off = ((cut - 2 + 4) % 8) - 4;
    assert.ok(Math.abs(off) < 0.05, '節の頭は、曲の4小節ごとの頭に乗っている(ずれ ' + off.toFixed(3) + '秒)');
  }
  /* 章の変わり目(誕生→生成、生成→秩序へ、秩序へ→曼荼羅)が、節の頭に寄っている */
  const cuts = an.cuts.map((c) => c[0]);
  const near = (t) => Math.min(...cuts.map((c) => Math.abs(c - t)));
  for (const k of [1, 2, 3]) assert.ok(near(an.chapters[k]) < 0.02, '章の変わり目 ' + k + ' が節の頭にある(差 ' + near(an.chapters[k]).toFixed(3) + '秒)');
  assert.ok(Math.abs(chAt[3] - an.chapters[1]) < 0.05, '実際に「生成」へ入った時刻が、その節の頭');
});

test('mandala trial: without a pre-analysis nothing changes (pseudo beat, same chapter boundaries)', () => {
  const world = makeWorld(600, 600);
  world.engine.setTrack(147, 't', 'a', null);
  const P0 = Array.from(world.engine.state.P);
  assert.deepStrictEqual(P0.map((v) => +v.toFixed(6)), [0.03, 0.1, 0.77, 0.845, 0.851, 0.873, 0.885, 0.925, 0.943, 0.967], '下読みが無い時の章の区切りは、これまでと同じ');
  assert.strictEqual(world.engine.analysis, null);
  for (let f = 0; f <= 3000; f++) world.engine.frame(f * 1000 / 60, f / 6000, false, f / 60);
  assert.strictEqual(world.engine.cutLog.length, 0, '節の頭での切り替えは起きない(擬似の拍で動く)');
  assert.strictEqual(world.engine.names[world.engine.chapter()], '生成');

  /* 下読みを入れてから外す(曲が替わる、下読みに失敗する)と、元の区切りに戻る */
  world.engine.setAnalysis(world.M.preAnalyse(makeSong()), 50);
  assert.ok(world.engine.analysis, '下読みが入る');
  world.engine.setAnalysis(null, 0);
  assert.deepStrictEqual(Array.from(world.engine.state.P), P0, '外すと元に戻る');
  world.engine.setAnalysis(world.M.preAnalyse(makeSong()), 50);
  world.engine.setTrack(24, 'B', 'b', null);
  assert.strictEqual(world.engine.analysis, null, '曲が替わると、前の曲の下読みは外れる');
  assert.deepStrictEqual(Array.from(world.engine.state.P), P0);
  assert.strictEqual(world.w.nan, 0);
});

test('mandala trial: seeking with a pre-analysis re-syncs and keeps numbers sane', () => {
  const world = makeWorld(600, 600);
  world.engine.setTrack(1, 't', 'a', null);
  world.engine.setAnalysis(world.M.preAnalyse(makeSong()), 0);
  let f = 0;
  const run = (from, secs, paused) => { for (let i = 0; i < secs * 60; i++, f++) world.engine.frame(f * 1000 / 60, 0, !!paused, from + (paused ? 0 : i / 60)); };
  run(40, 10); run(120, 10); run(20, 5); run(25, 2, true); run(150, 8);
  assert.strictEqual(world.w.nan, 0, '早送り・巻き戻し・一時停止をしても、数値の異常が0件');
  assert.strictEqual(world.engine.names[world.engine.chapter()], '無', '終わりまで進む');
});

/* ── 試し: 歌の切れ目を音から拾う(voice.js) ── */

test('mandala trial: vocal entries are found where a centred voice-band sound rises after a pause', () => {
  const world = makeWorld(600, 600);
  const SR = 22050, DUR = 40, N = SR * DUR, Lc = new Float32Array(N), Rc = new Float32Array(N);
  /* 歌の代わり: 左右の真ん中に 440Hz。10〜11秒、20〜21.2秒、30〜30.2秒(短すぎる)で途切れる。
     伴奏の代わり: 低い 80Hz が鳴り続ける(声の音域の外なので、切れ目を隠さない) */
  const off = (s) => (s >= 10 && s < 11) || (s >= 20 && s < 21.2) || (s >= 30 && s < 30.2);
  for (let i = 0; i < N; i++) {
    const s = i / SR, v = (off(s) ? 0 : 0.4 * Math.sin(2 * Math.PI * 440 * s)) + 0.3 * Math.sin(2 * Math.PI * 80 * s);
    Lc[i] = v; Rc[i] = v;
  }
  const buf = { sampleRate: SR, length: N, numberOfChannels: 2, duration: DUR, getChannelData: (c) => (c ? Rc : Lc) };
  const vb = Array.from(world.M.vocalBreaks(buf, world.M.CFG.voice));
  const times = vb.map((x) => +x.t.toFixed(2));
  assert.strictEqual(vb.length, 2, '長い途切れ2か所だけを拾う(実測 ' + times.join(', ') + ')');
  assert.ok(Math.abs(vb[0].t - 11) < 0.3, '1つ目の歌い出し(11秒)の近く(実測 ' + times[0] + ')');
  assert.ok(Math.abs(vb[1].t - 21.2) < 0.3, '2つ目の歌い出し(21.2秒)の近く(実測 ' + times[1] + ')');
  assert.ok(vb.every((x) => x.t === x.t && x.gap > 0), '数値の異常が無い');
  /* 歌い終わり(音が止まるだけで、次が始まらない所)では拾わない */
  for (let i = 0; i < N; i++) { const sec = i / SR, v = (sec < 25 ? 0.4 * Math.sin(2 * Math.PI * 440 * sec) : 0) + 0.3 * Math.sin(2 * Math.PI * 80 * sec); Lc[i] = v; Rc[i] = v; }
  assert.strictEqual(world.M.vocalBreaks(buf, world.M.CFG.voice).length, 0, '歌い終わりでは拾わない');
  /* 短く鳴ってすぐ消える音(歌い出しではない)では拾わない */
  for (let i = 0; i < N; i++) { const sec = i / SR, onv = sec < 8 || (sec >= 12 && sec < 12.25) || sec >= 20; const v = onv ? 0.4 * Math.sin(2 * Math.PI * 440 * sec) : 0; Lc[i] = v; Rc[i] = v; }
  const vb2 = Array.from(world.M.vocalBreaks(buf, world.M.CFG.voice)).map((x) => +x.t.toFixed(1));
  assert.deepStrictEqual(vb2.length, 1, '0.25秒だけ鳴った所は数えない(実測 ' + vb2.join(', ') + ')');
  assert.ok(Math.abs(vb2[0] - 20) < 0.3, '20秒の歌い出しだけを拾う');
  /* 鳴り続ける音だけなら、切れ目は無い */
  for (let i = 0; i < N; i++) { const v = 0.4 * Math.sin(2 * Math.PI * 440 * i / SR); Lc[i] = v; Rc[i] = v; }
  assert.strictEqual(world.M.vocalBreaks(buf, world.M.CFG.voice).length, 0, '途切れない音からは拾わない');
});

/* ── 試し: 場面の切り替えを「曲の大きな変わり目」だけにする(voice.js の sectionCuts) ── */

test('mandala trial: section cuts snap to a nearby vocal entry and keep a minimum spacing', () => {
  const world = makeWorld(600, 600);
  const o = world.M.CFG.section;
  const secs = [{ t: 60, up: false }, { t: 10, up: true }, { t: 30, up: false }, { t: 35, up: true }, { t: 90, up: true }];
  const voice = [{ t: 10.5 }, { t: 34.5 }, { t: 58 }, { t: 70 }];
  const sc = Array.from(world.M.sectionCuts(secs, voice, o)).map((c) => [c.t, c.snapped, c.up, c.w]);
  assert.deepStrictEqual(sc, [
    [10.5, true, true, 1],     // 0.5秒後の歌い出しへ寄せる
    [30, false, false, 1],     // 歌い出し(34.5)は4秒より先なので、そのまま
    // 35 は、前の切り替え(30)から12秒たっていないので捨てる
    [58, true, false, 1],      // 2秒前の歌い出しへ寄せる
    [90, false, true, 1],      // 近くに歌い出しが無い
  ]);
  assert.strictEqual(world.M.sectionCuts([], voice, o).length, 0);
  assert.strictEqual(world.M.sectionCuts(secs, [], o).length, 4, '歌い出しが拾えない曲でも、変わり目そのもので切り替える');
});

test('mandala trial: with section cuts, scenes change only at those few points', () => {
  const world = makeWorld(600, 600);
  const pre = world.M.preAnalyse(makeSong());
  const phraseCuts = pre.cuts.length;
  const sc = world.M.sectionCuts(pre.secs, [], world.M.CFG.section);
  assert.ok(sc.length >= 3 && sc.length < phraseCuts, '大きな変わり目は、節の頭より少ない(' + sc.length + ' < ' + phraseCuts + ')');
  pre.cuts = sc;
  world.engine.setTrack(147, 't', 'a', null);
  world.engine.setAnalysis(pre, 0);
  const seen = [];
  for (let f = 0; f <= 160 * 60; f++) {
    world.engine.frame(f * 1000 / 60, f / 9600, false, f / 60);
    const ch = world.engine.chapter();
    if (seen[seen.length - 1] !== ch) seen.push(ch);
  }
  assert.deepStrictEqual(seen.map((i) => world.engine.names[i]),
    ['無', '一点', '誕生', '生成', '秩序へ', '曼荼羅', '大波', '一字', '無'], '章の順番');
  assert.strictEqual(world.w.nan, 0, '数値の異常が0件');
  const log = world.engine.cutLog;
  assert.ok(log.length >= 1 && log.length <= sc.length, '切り替えの回数は、大きな変わり目の数まで(実測 ' + log.length + ')');
  const times = Array.from(sc).map((c) => c.t);
  for (const [at, cut] of log) {
    assert.ok(times.some((t) => Math.abs(t - cut) < 1e-6), '切り替わったのは、大きな変わり目の所だけ');
    assert.ok(at - cut >= 0 && at - cut <= 1 / 60 + 0.01, 'その時刻の直後に切り替わる');
  }
});

/* ── 試し: 場面の切り替えを「静かになった直後に大きな波が来る所」にする(voice.js の waveCuts) ── */

/* 音量だけが変わる合成音。segs: [[始まり(秒), 音量], …](その時刻から次までその音量) */
function makeLevels(dur, segs) {
  const SR = 11025, N = SR * dur, x = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const s = i / SR; let a = 0;
    for (const [t, v] of segs) if (s >= t) a = v;
    x[i] = a * Math.sin(2 * Math.PI * 330 * s);
  }
  return { sampleRate: SR, duration: dur, numberOfChannels: 1, length: N, getChannelData: () => x };
}

test('mandala trial: wave cuts are found where a big wave arrives right after a quiet valley', () => {
  const world = makeWorld(600, 600);
  const o = world.M.CFG.wave;
  /* 0秒から鳴る。20〜22秒と50〜53秒で静かになり、その後に大きく戻る。70秒からは小さくなるだけ(波は来ない)。
     85〜86秒は静かになるが、戻りが小さい(曲全体の最大の18%に届かない) */
  const song = makeLevels(100, [[0, 0.5], [20, 0.03], [22, 0.5], [50, 0.03], [53, 0.7], [70, 0.2], [85, 0.02], [86, 0.06]]);
  const wc = Array.from(world.M.waveCuts(song, o));
  const times = wc.map((c) => +c.t.toFixed(2));
  assert.strictEqual(wc.length, 2, '波が来る所は2か所(実測 ' + times.join(', ') + ')');
  assert.ok(Math.abs(wc[0].t - 22) < 0.4, '1つ目は22秒の近く(実測 ' + times[0] + ')');
  assert.ok(Math.abs(wc[1].t - 53) < 0.4, '2つ目は53秒の近く(実測 ' + times[1] + ')');
  assert.ok(wc[1].score > wc[0].score, '前より大きくなる波のほうが点数が高い');
  assert.ok(wc.every((c) => c.w === 1 && c.t === c.t && c.score === c.score && c.valley < c.t), '形と数値が正しい');
  assert.strictEqual(wc[1].up, true, '前より大きくなる所は「盛り上がる」');

  /* 鳴り続けるだけの音、無音からは拾わない */
  assert.strictEqual(world.M.waveCuts(makeLevels(60, [[0, 0.5]]), o).length, 0, '谷の無い音からは拾わない');
  assert.strictEqual(world.M.waveCuts(makeLevels(30, [[0, 0]]), o).length, 0, '無音からは拾わない');

  /* 近すぎる波は、点数の高いほうだけ残す(切り替わりすぎを防ぐ) */
  const close = makeLevels(80, [[0, 0.4], [20, 0.02], [21.5, 0.4], [27, 0.02], [28.5, 0.8], [60, 0.02], [61.5, 0.6]]);
  const cc = Array.from(world.M.waveCuts(close, o)).map((c) => +c.t.toFixed(1));
  assert.strictEqual(cc.length, 2, '6秒しか離れていない2つの波は、1つにまとめる(実測 ' + cc.join(', ') + ')');
  assert.ok(Math.abs(cc[0] - 28.5) < 0.4 && Math.abs(cc[1] - 61.5) < 0.4, '点数の高い28.5秒と、離れた61.5秒が残る');
  for (let i = 1; i < cc.length; i++) assert.ok(cc[i] - cc[i - 1] >= o.minSpace, '間隔は ' + o.minSpace + ' 秒以上');
});

test('mandala trial: with wave cuts, scenes change only at those points', () => {
  const world = makeWorld(600, 600);
  const pre = world.M.preAnalyse(makeSong());
  const wc = [{ t: 34, w: 1, up: true }, { t: 66, w: 1, up: false }, { t: 98, w: 1, up: true }];
  pre.cuts = wc;
  world.engine.setTrack(147, 't', 'a', null);
  world.engine.setAnalysis(pre, 0);
  const seen = [];
  for (let f = 0; f <= 160 * 60; f++) {
    world.engine.frame(f * 1000 / 60, f / 9600, false, f / 60);
    const ch = world.engine.chapter();
    if (seen[seen.length - 1] !== ch) seen.push(ch);
  }
  assert.deepStrictEqual(seen.map((i) => world.engine.names[i]),
    ['無', '一点', '誕生', '生成', '秩序へ', '曼荼羅', '大波', '一字', '無'], '章の順番');
  assert.strictEqual(world.w.nan, 0, '数値の異常が0件');
  const log = world.engine.cutLog;
  assert.ok(log.length >= 1 && log.length <= 3, '切り替えは波の数まで(実測 ' + log.length + ')');
  for (const [at, cut] of log) {
    assert.ok(wc.some((c) => Math.abs(c.t - cut) < 1e-6), '切り替わったのは、波の来る所だけ');
    assert.ok(at - cut >= 0 && at - cut <= 1 / 60 + 0.01, 'その時刻の直後に切り替わる');
  }
});

test('mandala trial: long stretches without a big wave are filled with weaker switching points', () => {
  const world = makeWorld(600, 600);
  const o = world.M.CFG.wave;
  /* 20〜22秒に深い谷(強い波)。40〜41秒に浅い谷。60秒で音量が一段上がる(谷は無い)。その後は何も起きない */
  const song = makeLevels(100, [[0, 0.5], [20, 0.03], [22, 0.5], [40, 0.3], [41, 0.5], [60, 0.8]]);
  assert.strictEqual(world.M.waveCuts(song, o).length, 1, '埋めなければ、強い波の1か所だけ');
  const range = { t0: 0, t1: 100, maxGap: 25, extra: [{ t: 84, w: 0.5, up: false }, { t: 10, w: 0.9, up: true }] };
  const wc = Array.from(world.M.waveCuts(song, o, range));
  const times = wc.map((c) => +c.t.toFixed(1));
  assert.strictEqual(wc.length, 4, '空いた所が埋まって4か所(実測 ' + times.join(', ') + ')');
  assert.ok(Math.abs(wc[0].t - 22) < 0.4 && wc[0].fill === '', '強い波(22秒)はそのまま');
  assert.ok(Math.abs(wc[1].t - 41) < 0.6 && wc[1].fill !== 'phrase', '浅い谷のあと(41秒)を拾う(実測 ' + times[1] + ' ' + wc[1].fill + ')');
  assert.ok(Math.abs(wc[2].t - 60) < 0.6 && wc[2].fill !== 'phrase', '一段上がる所(60秒)を拾う(実測 ' + times[2] + ' ' + wc[2].fill + ')');
  assert.ok(wc[3].t === 84 && wc[3].fill === 'phrase', '何も無い所は、節の頭(84秒)で埋める');
  /* 上限より短い空き(0〜22秒)は埋めない。埋めた後は、どの空きも上限以下 */
  const pts = [0, ...wc.map((c) => c.t), 100];
  for (let i = 1; i < pts.length; i++) assert.ok(pts[i] - pts[i - 1] <= 25 + 1e-9, '空きは25秒以下(' + pts[i - 1].toFixed(1) + '〜' + pts[i].toFixed(1) + ')');
  for (let i = 1; i < wc.length; i++) assert.ok(wc[i].t - wc[i - 1].t >= o.fill.minSpace, '近すぎる所には足さない');
  assert.ok(wc.every((c) => c.w === 1 && c.t === c.t && c.score === c.score), '形と数値が正しい');
  /* 候補が1つも無い区間は、空いたままにする(止まらない) */
  const flat = Array.from(world.M.waveCuts(makeLevels(100, [[0, 0.5]]), o, { t0: 0, t1: 100, maxGap: 25, extra: [] }));
  assert.strictEqual(flat.length, 0, '候補が無ければ足さない');
});

/* ── 小さな下読み(曲ごとに持たせるデータ。cues.js)と、試作 v2.4 の「小さな下読みで動く道」 ── */

/* 音量が段々に変わる合成曲(180秒)。2秒から鳴り、所々に谷があって大きな波が来る。172秒で終わる */
function makeCueSong() {
  return makeLevels(180, [[0, 0], [2, 0.3], [30, 0.03], [32, 0.5], [62, 0.04], [64, 0.8], [95, 0.05], [97, 0.6], [128, 0.04], [130, 0.9], [160, 0.3], [172, 0]]);
}

test('mandala cues: a small analysis is made from loudness alone, survives a JSON round trip, and drives the story', () => {
  const world = makeWorld(600, 600);
  const { M } = world, wo = M.CFG.wave, co = M.CFG.cues;
  const c = M.makeCues(makeCueSong(), wo, co);
  assert.ok(c && c.lite === true, '小さな下読みが作れる');
  assert.ok(c.t0 >= 0 && c.t0 <= 2.5 && c.t1 >= 171 && c.t1 <= 176, '本編の範囲(鳴り始めの少し前〜鳴り終わりの少し後。実測 ' + c.t0.toFixed(1) + '〜' + c.t1.toFixed(1) + ')');
  assert.ok([0, 1, 2].includes(c.level), 'level は 0〜2');
  assert.strictEqual(c.bars.length, 0, '小節の頭は持たない');
  assert.strictEqual(c.beats, null);
  const times = Array.from(c.cuts).map((q) => +q.t.toFixed(1));
  for (const want of [32, 64, 97, 130]) assert.ok(times.some((t) => Math.abs(t - want) < 0.5), '大きな波 ' + want + '秒 を拾う(実測 ' + times.join(', ') + ')');
  assert.ok(c.cuts.every((q) => q.w === 1 && q.e >= 0 && q.e <= co.cap && q.t >= c.t0 && q.t <= c.t1), 'w・e・時刻が範囲内');
  const eAt = (t) => c.cuts.find((q) => Math.abs(q.t - t) < 0.5).e;
  assert.ok(eAt(130) > eAt(32), '大きく鳴る所の後のほうが、e が大きい(' + eAt(130).toFixed(2) + ' > ' + eAt(32).toFixed(2) + ')');

  /* 保存する形(文字)にして、読み戻す。時刻は0.01秒まで同じ */
  const js = JSON.stringify(M.packCues(c));
  assert.ok(js.length < 2000, '文字にした大きさ ' + js.length + ' 文字');
  const back = M.readCues(js, 180, co);
  assert.ok(back && back.lite, '読み戻せる');
  assert.strictEqual(back.cuts.length, c.cuts.length);
  back.cuts.forEach((q, i) => assert.ok(Math.abs(q.t - c.cuts[i].t) <= 0.005 + 1e-9 && q.up === c.cuts[i].up));
  assert.strictEqual(back.level, c.level);
  assert.ok(M.readCues(JSON.parse(js), undefined, co), '文字でなく物で渡しても読める');

  /* 読み戻したものを渡して1曲通す: 章の順番、数値の異常0、切り替えはその時刻だけ */
  world.engine.setTrack(147, 't', 'a', null);
  world.engine.setAnalysis(back, 0);
  assert.strictEqual(world.engine.analysis.lite, true);
  const seen = [];
  for (let f = 0; f <= 180 * 60; f++) {
    world.engine.frame(f * 1000 / 60, f / 10800, false, f / 60);
    const ch = world.engine.chapter();
    if (seen[seen.length - 1] !== ch) seen.push(ch);
  }
  assert.deepStrictEqual(seen.map((i) => world.engine.names[i]),
    ['無', '一点', '誕生', '生成', '秩序へ', '曼荼羅', '大波', '一字', '無'], '章の順番');
  assert.strictEqual(world.w.nan, 0, '数値の異常が0件');
  const log = world.engine.cutLog;
  assert.ok(log.length >= 2, '切り替えが起きる(実測 ' + log.length + ')');
  /* 本番の形(小節の頭を持たない)でも、切り替えと切り替えの間に、小さな形の変化が起きる(擬似の拍の4拍ごと。試作 v2.4) */
  assert.strictEqual(back.bars.length, 0);
  assert.ok(world.engine.barCount >= 20, '切り替えの間の小さな形の変化が起きる(実測 ' + world.engine.barCount + ' 回)');
  for (const [at, cut] of log) {
    assert.ok(back.cuts.some((q) => Math.abs(q.t - cut) < 1e-6), '切り替わったのは、データにある時刻だけ');
    assert.ok(at - cut >= 0 && at - cut <= 1 / 60 + 0.01, 'その時刻の直後に切り替わる');
  }
});

test('mandala cues: broken or hostile data is refused, and the music keeps going on the pseudo beat', () => {
  const world = makeWorld(600, 600);
  const { M } = world, co = M.CFG.cues;
  const good = { v: 1, t0: 2, t1: 170, level: 1, cuts: [[30, 1, 1, 0.5], [60, 1, 0, 0.4], [90, 1, 1, 0.7]] };
  assert.ok(M.readCues(good, 180, co), '正しいデータは読める');
  assert.ok(M.readCues({ v: 1, t0: 0, t1: 60, level: 0, cuts: [] }, 60, co), '切り替えが0でも読める(章の区切りだけ従う)');
  const mk = (f) => { const x = JSON.parse(JSON.stringify(good)); f(x); return x; };
  const bad = {
    '空': null, '未定義': undefined, '空の文字': '', '文字として読めない': '{oops', '数字': 5, '並び': [1, 2], '空の物': {},
    '版が違う': mk((x) => { x.v = 2; }),
    '始まりが負': mk((x) => { x.t0 = -1; }),
    '終わりが始まりより前': mk((x) => { x.t1 = 1; }),
    '本編が短すぎる': mk((x) => { x.t0 = 165; }),
    '終わりが曲の外': mk((x) => { x.t1 = 400; }),
    '終わりが巨大': mk((x) => { x.t1 = 1e9; }),
    '時刻が文字': mk((x) => { x.t0 = '2'; }),
    '時刻が数でない': mk((x) => { x.t1 = NaN; }),
    'level が範囲外': mk((x) => { x.level = 3; }),
    'level が小数': mk((x) => { x.level = 1.5; }),
    '切り替えが並びでない': mk((x) => { x.cuts = 'abc'; }),
    '切り替えの形が違う': mk((x) => { x.cuts[1] = [60, 1, 0]; }),
    '切り替えが物': mk((x) => { x.cuts[1] = { t: 60 }; }),
    '順番が逆': mk((x) => { x.cuts.reverse(); }),
    '近すぎる': mk((x) => { x.cuts[1][0] = 31; }),
    '時刻が負': mk((x) => { x.cuts[0][0] = -5; }),
    '時刻が本編の外': mk((x) => { x.cuts[2][0] = 175; }),
    '時刻が数でない(切り替え)': mk((x) => { x.cuts[0][0] = '30'; }),
    'up が 0・1 でない': mk((x) => { x.cuts[0][2] = 2; }),
    'w が範囲外': mk((x) => { x.cuts[0][1] = 9; }),
    'e が範囲外': mk((x) => { x.cuts[0][3] = -1; }),
    '多すぎる': mk((x) => { x.t1 = 3000; x.cuts = Array.from({ length: 65 }, (_, i) => [10 + i * 10, 1, 0, 0.5]); }),
    '巨大': 'x'.repeat(5000),
    '巨大な物': mk((x) => { x.junk = 'y'.repeat(5000); }),
  };
  for (const k of Object.keys(bad)) assert.strictEqual(M.readCues(bad[k], k === '終わりが曲の外' ? 180 : undefined, co), null, k + ' は使わない');
  assert.strictEqual(M.readCues(mk((x) => { x.t1 = 400; }), 180, co), null);

  /* 断られた時は、下読みを渡さないので、擬似の拍のまま1曲通る(章の区切りはこれまでと同じ) */
  world.engine.setTrack(147, 't', 'a', null);
  const P0 = Array.from(world.engine.state.P);
  const c = M.readCues(bad['順番が逆'], 180, co);
  if (c) world.engine.setAnalysis(c, 0);
  assert.strictEqual(world.engine.analysis, null);
  const { seen } = playThrough(world, 60);
  assert.deepStrictEqual(Array.from(world.engine.state.P), P0);
  assert.strictEqual(world.engine.names[seen[seen.length - 1]], '無', '最後まで進む');
  assert.strictEqual(world.w.nan, 0);
  assert.strictEqual(world.engine.cutLog.length, 0);
});

/* ── 色合い: ポップな曲だけ華やかな色(温度2)。曲ごとに決まる ── */

test('mandala colour: a pop track uses only vivid palettes, other tracks only calm ones, and it switches per track', () => {
  const world = makeWorld(600, 600);
  const heat = {}; for (const P of world.M.CFG.palettes) heat[P.n] = P.heat;
  assert.deepStrictEqual(Array.from(world.M.CFG.popGroups), ['ポップ'], '初期値はポップだけ');
  const run = (seed, pop) => {
    world.engine.setTrack(seed, 't', 'a', null, pop);
    world.engine.resetClock(0);   // playThrough は時計を0から数え直すので、合わせておく(本物の画面では時計は戻らない)
    const used = new Set(playThrough(world, 40).rows.map((r) => r.pal));
    return [...used].map((n) => heat[n]);
  };
  for (const seed of [11, 147, 53]) {
    const hp = run(seed, true);
    assert.ok(hp.length && hp.every((h) => h === 2), 'ポップの曲は温度2だけ(曲 ' + seed + ' 実測 ' + hp.join(',') + ')');
    const hc = run(seed, false);
    assert.ok(hc.length && hc.every((h) => h <= 1), 'それ以外は温度0と1だけ(曲 ' + seed + ' 実測 ' + hc.join(',') + ')');
  }
  const hd = run(24);
  assert.ok(hd.every((h) => h <= 1), '指定を省いた時(genre_group の無い曲)は落ち着いた色');
  assert.strictEqual(world.w.nan, 0);
});

/* ── 色合い: 五行のある曲は、五行の型(2026-12-02 高尾さん決定)。ジャンルのポップより五行を優先 ── */

test('mandala colour: a track with five_elements uses its element family, even when it is a pop track', () => {
  const world = makeWorld(600, 600);
  const fam = {}; for (const P of world.M.CFG.palettes) fam[P.n] = P.fam;
  const KEYS = ['wood', 'fire', 'earth', 'metal', 'water'];
  const mean = world.M.CFG.fiveMean;
  for (let k = 0; k < 5; k++) {
    // 平均の形に、k 番目の行だけ大きく飛び出させた曲(土のように平均の小さい行でも、その型になる)
    const five = {}; KEYS.forEach((key, i) => { five[key] = i === k ? mean[i] * 2.2 : mean[i]; });
    for (const pop of [false, true]) {
      world.engine.setTrack(7 + k, 't', 'a', five, pop);
      world.engine.resetClock(0);
      const used = new Set(playThrough(world, 40).rows.map((r) => r.pal));
      assert.ok(used.size >= 1);
      for (const n of used) assert.strictEqual(fam[n], k, KEYS[k] + ' の曲は、その型の色だけ(' + n + ', pop=' + pop + ')');
    }
  }
  // 五行の無い曲は、これまでどおり以前の11組(うち落ち着いた6組は水と共用)
  world.engine.setTrack(11, 't', 'a', null, false);
  world.engine.resetClock(0);
  for (const n of new Set(playThrough(world, 40).rows.map((r) => r.pal))) assert.ok(fam[n] === undefined || fam[n] === 4, '五行の無い曲は、以前の11組だけ(' + n + ')');
  assert.strictEqual(world.w.nan, 0);
});

/* ── 見えている曼荼羅が、1コマで点に縮まない(2026-11-15 の直し) ──
   以前は、縮んで消える途中の曼荼羅を呼び戻す時に作り直していたので、見えている曼荼羅が1コマで点になり、色も変わった
   (「秩序へ」に入る瞬間などに、擬似の拍で約7%)。下の種のうち、11〜150 は、直す前に実際に飛んだ種。 */

test('mandala: a visible mandala never collapses to a point in one frame (pseudo beat and small analysis, fixed seeds)', () => {
  const len = 100;
  const liteFor = (L) => JSON.stringify({ v: 1, t0: 1, t1: L - 1, level: 1,
    cuts: [0.2, 0.37, 0.55, 0.73].map((q, i) => [+(q * L).toFixed(2), 1, i === 1 ? 0 : 1, [0.45, 0.6, 0.8, 0.7][i]]) });
  const cases = [11, 32, 37, 39, 55, 56, 73, 80, 107, 145, 150].map((s) => [s, false]).concat([1, 2, 3, 4, 5, 6].map((s) => [s, true]));
  for (const [seed, lite] of cases) {
    const world = makeWorld(800, 600, { seed });
    const { w, engine, M } = world;
    engine.setTrack(147, '般若心経 Ambient', 'TENG3', { wood: 33, fire: 4, earth: 13, metal: 13, water: 37 });
    if (lite) {
      const a = M.readCues(liteFor(len), len, M.CFG.cues);
      assert.ok(a, '小さな下読みが読める');
      engine.setAnalysis(a, 0);
    }
    let pA = null, pAn = null;
    for (let f = 0; f <= len * 60; f++) {
      engine.frame(f * 1000 / 60, f / (len * 60), false, f / 60);
      const A = w.cap.A, An = w.cap.An;
      if (pA) for (let k = 0; k < A.length; k++) {
        if (pA[k] > 0.03 && pAn[k * 2 + 1] > 0.1) {
          assert.ok(An[k * 2 + 1] >= 0.03, '見えている曼荼羅が1コマで点に縮んだ(種 ' + seed + (lite ? '・小さな下読み' : '・擬似の拍') +
            '、' + f + 'コマ目、「' + engine.names[engine.chapter()] + '」、' + k + '番、半径 ' + pAn[k * 2 + 1].toFixed(3) + '→' + An[k * 2 + 1].toFixed(4) + ')');
        }
      }
      pA = A.slice(); pAn = An.slice();
    }
    assert.strictEqual(w.nan, 0, '数値の異常が0件(種 ' + seed + ')');
  }
});

/* ===== 水滴の波紋・字(試作 v2.9。2026-11-17 その13) ===== */
function dropWorld(seed, len, cuts, five) {
  const world = makeWorld(800, 600, { seed });
  world.engine.setTrack(147, 't', 'a', five || null);
  if (cuts) {
    const a = world.M.readCues(JSON.stringify({ v: 1, t0: 1, t1: len - 1, level: 1, cuts }), len, world.M.CFG.cues);
    assert.ok(a, '小さな下読みが読める');
    world.engine.setAnalysis(a, 0);
    world.ana = a;
  }
  /* 1コマずつ通し、水滴の uniform(Dr)に強さが入っているコマの再生位置を集める */
  world.on = [];
  for (let f = 0; f <= len * 60; f++) {
    world.engine.frame(f * 1000 / 60, f / (len * 60), false, f / 60);
    const D = world.w.cap.Dr;
    let n = 0;
    for (let k = 0; k < 6; k++) if (D[k * 4 + 3] > 0.001) n++;
    if (n) world.on.push({ t: f / 60, n, ch: world.engine.chapter() });
  }
  return world;
}
const CUTS_A = [[20, 1, 1, 0.45], [37, 1, 0, 0.2], [55, 1, 1, 0.8], [73, 1, 1, 0.7]];

test('mandala drops: the same small analysis always gives the same drop times, and the drops really fall there', () => {
  const runs = [1, 2, 3].map((s) => dropWorld(s, 100, CUTS_A));
  const plan = runs.map((r) => JSON.stringify(r.engine.drops.map((d) => [d.t, d.rise])));
  assert.strictEqual(plan[0], plan[1], '同じデータなら、同じ時刻・同じ種類(乱数の種が違っても)');
  assert.strictEqual(plan[0], plan[2]);
  assert.strictEqual(JSON.stringify(runs[0].engine.drops.map((d) => [d.t, d.rise])), '[[55,true]]', 'いちばん差の大きい所(37→55秒、0.2→0.8)が「盛」');
  for (const r of runs) {
    assert.ok(r.on.length > 0, '水滴の uniform に値が入る');
    assert.ok(Math.abs(r.on[0].t - 55) < 0.05, '最初の水滴は 55 秒に落ちる(実測 ' + r.on[0].t + ')');
    assert.ok(r.on[r.on.length - 1].t < 55 + 9 + 3, '約9秒で消える');
    assert.strictEqual(r.w.nan, 0);
  }
  /* 静: 前の区切りより下がる所だけが、はっきりした差を持つ曲 */
  const q = dropWorld(4, 100, [[20, 1, 1, 0.55], [45, 1, 0, 0.05], [70, 1, 0, 0.08]]);
  assert.strictEqual(JSON.stringify(q.engine.drops.map((d) => [d.t, d.rise])), '[[45,false]]', '下がる転換点は「静」');
  const n0 = q.on.find((x) => x.t >= 45).n;
  assert.strictEqual(n0, 1, '静は中央に一滴(0.45秒後に跳ね返りの二滴目)');
  assert.ok(q.on.some((x) => x.n === 2), '跳ね返りの二滴目が足される');
});

test('mandala drops: a track without stored data never gets a drop (pseudo beat)', () => {
  for (const seed of [1, 2]) {
    const r = dropWorld(seed, 100, null);
    assert.strictEqual(r.engine.drops.length, 0, '水滴の予定が空');
    assert.strictEqual(r.on.length, 0, '水滴の uniform は、どのコマでも空');
  }
  /* データはあるが、はっきりした差が無い曲も出さない(差の下限 0.10) */
  const flat = dropWorld(1, 100, [[20, 1, 1, 0.35], [40, 1, 1, 0.4], [60, 1, 0, 0.36]]);
  assert.strictEqual(flat.engine.drops.length, 0, 'はっきりした転換点が無い曲では出さない');
  assert.strictEqual(flat.on.length, 0);
});

test('mandala drops: no drop falls in the finale (from completion onward), even on the strongest cut', () => {
  for (const len of [100, 240]) {
    /* いちばん強い差(0.05→1.1)を、完成の後(進行 0.9)に置く。中ほどには、それより弱い「静」(0.3→0.05) */
    const late = 1 + 0.9 * (len - 2);
    const r = dropWorld(2, len, [[20, 1, 1, 0.3], [0.5 * len, 1, 0, 0.05], [+late.toFixed(2), 1, 1, 1.1]]);
    const a = r.ana, ln = a.t1 - a.t0, P = r.engine.state.P;
    const P1s = a.t0 + P[0] * ln, P4s = a.t0 + P[3] * ln;
    assert.ok(r.engine.drops.length > 0, '終曲より前の転換点には落ちる');
    for (const d of r.engine.drops) {
      assert.ok(d.t > P1s && d.t < P4s, '落ちる時刻は「一点」の後〜「秩序へ」の終わりの前(' + d.t + ' / ' + P1s.toFixed(1) + '〜' + P4s.toFixed(1) + ')');
      assert.notStrictEqual(d.t, +late.toFixed(2), '終曲の転換点は選ばない');
    }
    const fall = r.on.filter((x, i) => i === 0 || x.t - r.on[i - 1].t > 0.05);   // 水滴が新しく現れた時刻
    for (const x of fall) assert.ok(x.ch < 5, '「曼荼羅」の章(完成)より後に、新しい水滴は落ちない(' + x.t + '秒、章 ' + x.ch + ')');
  }
});

/* 静の一滴で曼荼羅が少し沈む(Fx.w。試作 v2.9 の 2026-11-18 の直し。その16) */
function hushTrace(seed, len, cuts) {
  const world = makeWorld(800, 600, { seed });
  world.engine.setTrack(147, 't', 'a', null);
  const a = world.M.readCues(JSON.stringify({ v: 1, t0: 1, t1: len - 1, level: 1, cuts }), len, world.M.CFG.cues);
  world.engine.setAnalysis(a, 0);
  const tr = [];
  for (let f = 0; f <= len * 60; f++) {
    world.engine.frame(f * 1000 / 60, f / (len * 60), false, f / 60);
    tr.push({ t: f / 60, w: world.w.cap.Fx[3] });
  }
  return { world, tr };
}

test('mandala drops: a quiet drop dims the mandala (Fx.w below 1) and it is back to 1 within 5.5 s; a rising drop never dims', () => {
  for (const seed of [1, 4]) {
    const q = hushTrace(seed, 100, [[20, 1, 1, 0.55], [45, 1, 0, 0.05], [70, 1, 0, 0.08]]);
    assert.strictEqual(JSON.stringify(q.world.engine.drops.map((d) => [d.t, d.rise])), '[[45,false]]');
    const low = q.tr.filter((x) => x.w < 0.999);
    assert.ok(low.length > 0, '静の水滴で Fx.w が1未満に下がる');
    const min = Math.min(...low.map((x) => x.w));
    assert.ok(min >= 0.7 - 1e-6 && min < 0.75, '最大3割まで沈む(最小 ' + min.toFixed(3) + ')');
    assert.ok(low[0].t >= 45 - 1e-6, '落ちる前は沈まない(最初 ' + low[0].t.toFixed(2) + '秒)');
    assert.ok(low[low.length - 1].t < 45 + 5.5, '5.5秒以内に1へ戻る(最後 ' + low[low.length - 1].t.toFixed(2) + '秒)');
    for (const x of q.tr) if (x.t < 45 || x.t >= 45 + 5.5) assert.strictEqual(x.w, 1, x.t.toFixed(2) + '秒で Fx.w=1');
    assert.strictEqual(q.world.w.nan, 0);
  }
  for (const seed of [1, 2]) {
    const r = hushTrace(seed, 100, CUTS_A);
    assert.strictEqual(JSON.stringify(r.world.engine.drops.map((d) => [d.t, d.rise])), '[[55,true]]');
    assert.ok(r.tr.every((x) => x.w === 1), '盛の水滴では Fx.w は1のまま');
  }
  /* データの無い曲も1のまま */
  const none = makeWorld(800, 600, { seed: 3 });
  none.engine.setTrack(147, 't', 'a', null);
  for (let f = 0; f <= 100 * 60; f += 7) { none.engine.frame(f * 1000 / 60, f / 6000, false, f / 60); assert.strictEqual(none.w.cap.Fx[3], 1); }
});

test('mandala glyph v2.9: every track number 1..2000 gets its own combination of parts', () => {
  const { M } = makeWorld();
  const seen = new Map();
  const el = [0.5, 0.3, 0.6, 0.4, 1];
  for (let id = 1; id <= 2000; id++) {
    const code = M.makeGlyph(id, el).code;
    assert.ok(/^\d{7}$/.test(code), '7つの部位');
    assert.ok(!seen.has(code), '番号 ' + id + ' と ' + seen.get(code) + ' が同じ組み合わせ(' + code + ')');
    seen.set(code, id);
  }
  assert.strictEqual(seen.size, 2000);
  /* 五大は部品を変えない(書きぶりだけ) */
  assert.strictEqual(M.makeGlyph(147, [1, 0, 0, 0, 0]).code, M.makeGlyph(147, [0, 0, 1, 0, 1]).code, '同じ曲なら、五大が違っても部品の組み合わせは同じ');
});

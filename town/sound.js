/* ---------- 音：GBAの音源と同じ仕組み（幅を変えられる矩形波・三角波・ノイズ）をWeb Audioで鳴らす ----------
   曲はこのゲームのためのオリジナル。音符は [音名, 拍数]、休符は 'R'。 */
window.Sound = (() => {
  let ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null, revIn = null;
  let muted = false;
  const SFX_GAIN = 0.9;   // 効果音全体の音量
  try { muted = localStorage.getItem('morimon_mute') === '1'; } catch (e) {}
  const NOTE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const freq = n => {   // 'C#5' → Hz
    const m = /^([A-G])(#|b)?(\d)$/.exec(n);
    const semi = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
    return 440 * Math.pow(2, semi / 12);
  };

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.16; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.55; musicGain.connect(master); revIn = hall(ctx, musicGain);
    sfxGain = ctx.createGain(); sfxGain.gain.value = SFX_GAIN; sfxGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (pending) { const p = pending; pending = null; play(p); }
  }
  // ブラウザは操作があるまで音を出せないので、最初のキー・タッチで音を有効にする
  ['keydown', 'pointerdown', 'pointerup', 'touchend'].forEach(ev => window.addEventListener(ev, init, { capture: true }));
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx && ctx.state === 'suspended' && !document.hidden) ctx.resume(); });   // タブに戻ったら音を再開

  // GBAの矩形波は「幅」を変えられる（12.5%・25%・50%）。細いほど鼻にかかったGBAらしい音になる
  const waves = {};
  function pulse(c, duty) {
    const N = 32, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) re[n] = 2 * Math.sin(n * Math.PI * duty) / (n * Math.PI);
    return c.createPeriodicWave(re, im);
  }
  function setWave(o, type) {
    const duty = { pulse12: .125, pulse25: .25 }[type];
    if (!duty) { o.type = type; return; }
    const key = type + (ctx instanceof OfflineAudioContext ? 'off' : '');
    if (!waves[key] || waves[key].ctx !== ctx) waves[key] = { ctx, w: pulse(ctx, duty) };
    o.setPeriodicWave(waves[key].w);
  }
  // opt.vib：長い音にゆれ（ビブラート）を付ける／opt.decay：鳴り始めから少し音量を落とす
  function tone(type, f, t, dur, vol, out, slideTo, opt = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    setWave(o, type); o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    if (opt.vib && dur > 0.35) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.22);
      lg.gain.linearRampToValueAtTime(f * 0.012, t + 0.4);
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.02);
    }
    const sus = opt.decay ? vol * opt.decay : vol, atk = Math.min(opt.attack || 0.005, dur * 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk);
    if (opt.decay) g.gain.linearRampToValueAtTime(sus, t + atk + Math.min(0.15, dur * 0.5));
    g.gain.setValueAtTime(sus, t + Math.max(atk + 0.01, dur - (opt.release || 0.03))); g.gain.linearRampToValueAtTime(0, t + dur);
    let src = o;
    if (opt.lp) {   // 高い音を削って、金管・弦のような丸い音にする（GBAのサンプル音源の代わり）
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; f.Q.value = opt.q || 0.7;
      o.connect(f); src = f;
    }
    src.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, out, hp = 0, lpFrom = 8000, lpTo = 8000) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lpFrom, t); f.frequency.exponentialRampToValueAtTime(lpTo, t + dur);
    const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(h); h.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.02);
  }
  // ホールの響き（残響）：作った「響きの型」を通すと、乾いた電子音が部屋で鳴っている音になる
  function hall(c, dest) {
    const len = Math.floor(c.sampleRate * 1.8), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const cv = c.createConvolver(); cv.buffer = ir;
    const inp = c.createGain(), wet = c.createGain(); wet.gain.value = 0.32;
    inp.connect(dest); inp.connect(cv); cv.connect(wet); wet.connect(dest);
    return inp;
  }
  // 楽器の音：ピコピコ音ではなく、GBAのサンプル音源（金管・弦・ハープ・ベース）に寄せた音
  const INST = {
    brass:   { o: [['sawtooth', -7], ['sawtooth', 7]], atk: .03, sus: .7, f: [350, 3200, 1500], q: 1.4 },   // 鳴り始めに音が明るく開く
    strings: { o: [['sawtooth', -10], ['sawtooth', 0], ['sawtooth', 10]], atk: .2, sus: 1, f: [1500, 1900, 1900], q: .5 },
    harp:    { o: [['triangle', 0], ['sawtooth', 4]], atk: .004, sus: .12, f: [2600, 2600, 800], q: .7 },
    bass:    { o: [['triangle', 0], ['sawtooth', 0]], atk: .005, sus: .45, f: [1000, 1000, 380], q: 1 },
  };
  function inst(kind, f, t, dur, vol, out, opt) {
    const c = INST[kind], g = ctx.createGain(), fl = ctx.createBiquadFilter();
    fl.type = 'lowpass'; fl.Q.value = c.q;
    fl.frequency.setValueAtTime(c.f[0], t); fl.frequency.linearRampToValueAtTime(c.f[1], t + c.atk + .02);
    fl.frequency.exponentialRampToValueAtTime(c.f[2], t + c.atk + .3);
    const atk = Math.min(c.atk, dur * .5), rel = Math.min(opt.release || .08, dur * .3), sus = vol * c.sus;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.linearRampToValueAtTime(sus, t + atk + .25 > t + dur - rel ? t + dur - rel : t + atk + .25);
    g.gain.setValueAtTime(sus, t + dur - rel); g.gain.linearRampToValueAtTime(0, t + dur);
    c.o.forEach(([type, cents]) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents;
      if (opt.vib && dur > .35) {
        const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2;
        lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + .25); lg.gain.linearRampToValueAtTime(18, t + .45);
        l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + dur + .02);
      }
      o.connect(fl); o.start(t); o.stop(t + dur + .02);
    });
    fl.connect(g); g.connect(out);
  }
  // 1音を鳴らす（ゲーム中も書き出しも同じ処理）
  function note(tr, n, t, dur) {
    if (n === 'R') return;
    const out = tr.rev ? revIn : musicGain;
    if (tr.type === 'drum') {   // k=バスドラ s=スネア h=ハイハット c=シンバル t,u=ティンパニ風（'kc' のように重ねられる）
      const v = tr.vol;
      for (const d of n) {
        if (d === 'k') { tone('sine', 120, t, 0.2, v * 1.8, out, 40); noise(t, 0.015, v * 0.4, out, 0, 3000, 1000); }
        if (d === 's') { noise(t, 0.18, v * 0.85, out, 700, 6000, 1500); tone('triangle', 200, t, 0.08, v * 0.8, out, 150); }
        if (d === 'h') noise(t, 0.035, v * 0.25, out, 7500);
        if (d === 'c') noise(t, 1.4, v * 0.4, out, 3500, 11000, 4000);
        if (d === 't') { tone('sine', 98, t, 0.45, v * 1.6, out, 92); noise(t, 0.05, v * 0.3, out, 0, 800, 300); }
        if (d === 'u') { tone('sine', 73, t, 0.5, v * 1.6, out, 69); noise(t, 0.05, v * 0.3, out, 0, 700, 250); }
      }
      return;
    }
    if (INST[tr.type]) return inst(tr.type, freq(n), t, dur * (tr.gate || 0.95), tr.vol * 0.28, out, tr);
    tone(tr.type, freq(n), t, dur * (tr.gate || 0.92), tr.vol * (tr.type === 'triangle' ? 0.9 : 0.35), out, 0, tr);
  }

  /* ---------- 曲づくりの道具：コード進行から伴奏を自動で作る ---------- */
  const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const up = (n, s) => {   // 音名を半音 s 個ずらす
    const m = /^([A-G])(#|b)?(\d)$/.exec(n);
    const v = NOTE[m[1]] + 9 + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + Number(m[3]) * 12 + s;
    return NAMES[((v % 12) + 12) % 12] + Math.floor(v / 12);
  };
  // 和音：根音（ベース用）と構成音（伴奏用、下から順に）
  const CH = {
    'Bb△7': ['Bb2', ['Bb3', 'D4', 'F4', 'A4']], 'C': ['C3', ['C4', 'E4', 'G4', 'C5']],
    'C7': ['C3', ['C4', 'E4', 'G4', 'Bb4']], 'Csus4': ['C3', ['C4', 'F4', 'G4', 'C5']],
    'Am7': ['A2', ['A3', 'C4', 'E4', 'G4']], 'Dm7': ['D3', ['D4', 'F4', 'A4', 'C5']],
    'Gm7': ['G2', ['G3', 'Bb3', 'D4', 'F4']], 'D7': ['D3', ['D4', 'F#4', 'A4', 'C5']],
    'F△7': ['F2', ['F3', 'A3', 'C4', 'E4']], 'Bbm': ['Bb2', ['Bb3', 'Db4', 'F4', 'Bb4']],
    'Dm': ['D3', ['D4', 'F4', 'A4', 'D5']], 'Em': ['E3', ['E4', 'G4', 'B4', 'E5']], 'Am': ['A2', ['A3', 'C4', 'E4', 'A4']], 'B7': ['B2', ['B3', 'D#4', 'F#4', 'A4']], 'D': ['D3', ['D4', 'F#4', 'A4', 'D5']], 'A': ['A2', ['A3', 'C#4', 'E4', 'A4']], 'A7': ['A2', ['A3', 'C#4', 'E4', 'G4']],
    'C#m': ['C#3', ['C#4', 'E4', 'G#4', 'C#5']], 'B': ['B2', ['B3', 'D#4', 'F#4', 'B4']],
    'Db': ['Db3', ['Db4', 'F4', 'Ab4', 'Db5']], 'Eb': ['Eb3', ['Eb4', 'G4', 'Bb4', 'Eb5']],
    'Cm': ['C3', ['C4', 'Eb4', 'G4', 'C5']], 'Ab': ['Ab2', ['Ab3', 'C4', 'Eb4', 'Ab4']],
    'Bb': ['Bb2', ['Bb3', 'D4', 'F4', 'Bb4']], 'G': ['G2', ['G3', 'B3', 'D4', 'G4']],
    'G7': ['G2', ['G3', 'B3', 'D4', 'F4']], 'Fm': ['F2', ['F3', 'Ab3', 'C4', 'F4']],
  };
  // prog は1小節ずつのコード。'Ab/Bb' のように書くと1小節を半分ずつにする
  const perHalf = (prog, fn) => prog.flatMap(c => c.includes('/') ? c.split('/').flatMap(x => fn(CH[x], 2)) : fn(CH[c], 4));
  const pattern = (idx, step) => (ch, beats) => Array.from({ length: beats / step }, (_, i) => [ch[1][idx[i % idx.length]], step]);
  const flat = a => a.flat();

  // ハモり：主旋律の少し下で、いま鳴っている和音の音（3〜9半音下で一番近いもの）を選ぶ
  const pcOf = n => (NOTE[n[0]] + 9 + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + 120) % 12;
  const harmony = (lead, prog) => {
    let at = 0;
    return lead.map(([n, b]) => {
      const bar = Math.floor(at / 4), half = (at % 4) >= 2; at += b;
      if (n === 'R') return [n, b];
      const parts = prog[bar].split('/'), chord = CH[parts.length > 1 && half ? parts[1] : parts[0]][1].map(pcOf);
      for (let s = 3; s <= 9; s++) if (chord.includes((pcOf(n) - s + 12) % 12)) return [up(n, -s), b];
      return [up(n, -3), b];
    });
  };

  /* ---------- 曲（このゲームのオリジナル。音符は [音名, 拍数]、休符は 'R'） ---------- */
  // 町：ヘ長調・88BPM。フレーズごとに主和音（F）へ帰る。後半は王道進行で広がり、
  // 最後は Ⅳ→Ⅳm→Ⅰ（B♭→B♭m→F）という「帰ってきた」感じの定番の終わり方
  const TOWN = ['F△7', 'Bb△7', 'Am7', 'Dm7', 'Gm7', 'C7', 'F△7', 'F△7',
                'Bb△7', 'C', 'Am7', 'Dm7', 'Bb△7', 'Bbm', 'F△7/Dm7', 'Gm7/C7'];
  const townLead = flat([
    [['C5', 1], ['A4', .5], ['C5', .5], ['F5', 2]],          // 同じ形（ソ・ミ・ソ・ド↑）を少しずつ変えて繰り返す
    [['E5', 1], ['D5', .5], ['C5', .5], ['D5', 2]],
    [['C5', 1], ['A4', .5], ['C5', .5], ['E5', 1.5], ['D5', .5]],
    [['C5', 3], ['R', 1]],
    [['Bb4', 1], ['A4', .5], ['Bb4', .5], ['D5', 2]],
    [['C5', 1], ['Bb4', .5], ['G4', .5], ['C5', 2]],
    [['A4', 1.5], ['G4', .5], ['F4', 2]],                    // 家に着地
    [['R', 2], ['C5', 1], ['E5', 1]],
    [['F5', 1.5], ['E5', .5], ['D5', 1], ['F5', 1]],
    [['E5', 1.5], ['D5', .5], ['C5', 2]],
    [['E5', 1], ['D5', .5], ['E5', .5], ['G5', 1], ['E5', 1]],
    [['D5', 3], ['E5', .5], ['F5', .5]],
    [['G5', 1.5], ['F5', .5], ['D5', 1], ['F5', 1]],
    [['F5', 1.5], ['Db5', .5], ['C5', 1], ['Bb4', 1]],        // B♭m の D♭ が切なさのポイント
    [['C5', 1.5], ['A4', .5], ['D5', 1], ['C5', 1]],
    [['Bb4', 1], ['A4', 1], ['G4', 2]],
  ]);
  // バトル：ハ短調・168BPM。ポケモンの戦闘曲によくある「型」を入れる（メロディ自体はこのゲームのオリジナル）
  //  ①最初に1回だけ鳴るイントロ（高い音から半音ずつ駆け下りる → 低音が「ダッ・ダッ・ダーン」で溜める）
  //  ②休まない低音（オクターブで刻み、和音が変わる直前は半音で滑り込む）
  //  ③短いモチーフを高さを変えて繰り返す（ゼクエンツ）　④後半で曲ごと半音上がる　⑤裏で細かく走る分散和音
  const sh = (notes, s) => notes.map(([n, b]) => [n === 'R' ? n : up(n, s), b]);
  const BATTLE = ['Cm', 'Cm', 'Bb', 'Bb', 'Ab', 'Ab', 'G', 'G',
                  'C#m', 'C#m', 'B', 'B', 'Fm', 'G', 'Ab', 'G7'];   // 9〜12小節目は 1〜4小節目を半音上げたもの
  // メロディ：細かい音をちょこまか並べず、「長く伸ばす音」で歌う。勢いは伴奏（刻む低音・合いの手・分散和音）が出す。
  //  形は3つだけ：(a) 4度上へ跳んで伸ばす (b) 伸ばした音のあとに16分で回る飾り (c) 16分の駆け上がりから長い音へ
  const motif = flat([   // 4小節：Cm で (a)(b)、それを1段下げて B♭ で (a)(b)
    [['G5', 1.5], ['C6', 2.5]],
    [['Eb6', 2], ['D6', .25], ['Eb6', .25], ['D6', .25], ['C6', .25], ['Bb5', 1]],
    [['F5', 1.5], ['Bb5', 2.5]],
    [['D6', 2], ['C6', .25], ['D6', .25], ['C6', .25], ['Bb5', .25], ['Ab5', 1]],
  ]);
  const battleBody = flat([
    motif,
    [['Eb5', .25], ['F5', .25], ['G5', .25], ['Ab5', .25], ['C6', 3]],          // (c)
    [['Eb6', 1.5], ['D6', .5], ['C6', 1], ['Ab5', 1]],
    [['B5', .25], ['C6', .25], ['D6', .25], ['Eb6', .25], ['F6', 3]],           // (c) で G7 の緊張へ
    [['Eb6', .5], ['D6', .5], ['C6', .5], ['B5', .5], ['D6', 2]],
    sh(motif, 1),                                                               // 半音上がって同じ4小節
    [['C6', 1.5], ['F6', 2.5]],                                                 // (a) を1段ずつ上げて追い込む
    [['D6', 1.5], ['G6', 2.5]],
    [['Eb6', 1.5], ['Ab6', 1.5], ['G6', .5], ['F6', .5]],
    [['G6', 2], ['F6', .25], ['G6', .25], ['F6', .25], ['D6', .25], ['B5', 1]],   // (b) で頭に戻る
  ]);
  const run = ['G6', 'F#6', 'F6', 'E6', 'Eb6', 'D6', 'C#6', 'C6', 'B5', 'Bb5', 'A5', 'Ab5', 'G5', 'F#5', 'F5', 'E5'].map(n => [n, .25]);
  const hits = n => [[n, .75], [n, .75], [n, .5], ['R', 2]];
  const INTRO = 8;
  // やまびこ：主旋律を少し遅らせて小さく重ねる（GBAのルビサファでよく使われた手法）
  const echo = (notes, d) => { const e = [['R', d], ...notes.map(n => [...n])]; e[e.length - 1][1] -= d; return e; };
  const tres = ['k h h s h h s h'.split(' ').map(d => [d, .5])].flat();   // 3+3+2：スネアが 1.5拍目・3拍目
  const roll = [...Array(8).fill(['s', .25]), ['t', .5], ['t', .5], ['u', .5], ['u', .5]];
  const STR = { type: 'sawtooth', lp: 1100, attack: 0.25, release: 0.2, gate: 1 };   // 弦のような持続音

  // トレーナー戦のメロディ：野生と同じ3つの形 (a)(b)(c) を使い、高いところから歌い出して下りてくる
  const tmotif = flat([
    [['Eb6', 2.5], ['D6', .25], ['C6', .25], ['G5', 1]],
    [['C6', .25], ['D6', .25], ['Eb6', .25], ['F6', .25], ['G6', 3]],              // (c)
    [['F6', 1.5], ['D6', .5], ['Bb5', 2]],
    [['C6', .5], ['D6', .5], ['F6', 1], ['Eb6', .25], ['F6', .25], ['Eb6', .25], ['D6', .25], ['C6', 1]],   // (b)
  ]);
  const trainerBody = flat([
    tmotif,
    [['Eb6', 1.5], ['Ab6', 2.5]],                                                  // (a)
    [['G6', 2], ['F6', .25], ['G6', .25], ['F6', .25], ['Eb6', .25], ['C6', 1]],
    [['B5', .25], ['C6', .25], ['D6', .25], ['F6', .25], ['G6', 2], ['F6', .5], ['D6', .5]],
    [['B5', 2], ['R', 1], ['G5', .5], ['B5', .5]],
    sh(tmotif, 1),                                                                 // 半音上がって同じ4小節
    [['F6', 1.5], ['C6', .5], ['Ab5', 1], ['C6', 1]],
    [['D6', 1.5], ['B5', .5], ['G5', 1], ['B5', 1]],
    [['C6', .5], ['Eb6', .5], ['Ab6', 2], ['G6', .5], ['F6', .5]],
    [['G6', 1], ['F6', 1], ['D6', 1], ['B5', 1]],
  ]);
  const rise = ['G4', 'Ab4', 'A4', 'Bb4', 'B4', 'C5', 'C#5', 'D5', 'Eb5', 'E5', 'F5', 'F#5', 'G5', 'Ab5', 'A5', 'B5'].map(n => [n, .25]);   // 駆け上がるイントロ
  // 戦闘曲の組み立て（野生・トレーナー共通）：主旋律とハモりだけを差し替え、伴奏は同じ型で作る。shift で曲全体の高さを変える
  function battleSong({ bpm, lead, harm, shift = 0 }) {
    const song = { bpm, loop: true, intro: INTRO, beats: INTRO + 64, tracks: [
      { type: 'brass', vol: 0.5, vib: true, rev: true, notes: lead },                 // 主旋律：金管
      { type: 'brass', vol: 0.24, rev: true, notes: harm },                           // ハモり
      ...[1, 2].map(i => ({ type: 'brass', vol: 0.2, gate: 0.32, rev: true, notes: [['R', INTRO], ...perHalf(BATTLE, ch =>   // 3+3+2で叩く合いの手
          [[ch[1][i], 1.5], [ch[1][i], 1.5], [ch[1][i], 1]])] })),
      ...['G4', 'B4', 'D5'].map((n, i) => ({ type: 'strings', vol: 0.15, release: 0.25, rev: true,   // 弦：イントロの後半で膨らんで本編へ
          notes: [['R', 4], [n, 4], ...perHalf(BATTLE, (ch, b) => [[up(ch[1][i + 1], 12), b]])] })),
      { type: 'harp', vol: 0.16, rev: true, notes: [['R', INTRO], ...perHalf(BATTLE, pattern([0, 1, 2, 3, 2, 1, 0, 1], .25))] },   // 裏で走る分散和音
      { type: 'bass', vol: 0.75, gate: 0.8, rev: true, notes: [['R', 4], ['G2', .75], ['G2', .75], ['G2', .5], ['G2', 2],
          ...BATTLE.flatMap((c, i) => {   // オクターブで刻み、次の和音の半音下から滑り込む
            const r = CH[c][0], next = CH[BATTLE[(i + 1) % 16]][0];
            const bar = Array(8).fill(0).map((_, j) => [j % 2 ? up(r, 12) : r, .5]);
            if (next !== r) bar[7] = [up(next, -1), .5];
            return bar;
          })] },
      { type: 'drum', vol: 0.45, rev: true, notes: [['kc', 1], ['R', 3], ['k', .75], ['k', .75], ['k', .5], ...Array(4).fill(['t', .25]), ...Array(4).fill(['u', .25]),
          ...Array.from({ length: 16 }, (_, i) => {
            const bar = (i % 8 === 7 ? roll : tres).map(n => [...n]);
            if (i % 4 === 0) bar[0][0] = 'kc';
            return bar;
          }).flat()] },
    ] };
    if (shift) song.tracks.forEach(t => { if (t.type !== 'drum') t.notes = sh(t.notes, shift); });
    return song;
  }

  // トレーナーと目が合ってから戦闘までの曲（v1.6.7で作り直し）：戦闘曲（金管・弦・残響）とはっきり違う、軽いGBAの電子音で。
  // ホ短調・132BPM、弾むメロディと裏拍の刻み、軽いハイハットだけ。最後は B7 で、トレーナー戦の曲の出だし（ホ）へ自然につながる
  const SPOT = ['Em', 'C', 'Am', 'B7', 'Em', 'C', 'D', 'B7'];
  const spotLead = flat([
    [['E5', .5], ['G5', .5], ['B5', .5], ['R', .5], ['A5', .5], ['G5', .5], ['F#5', .5], ['G5', .5]],
    [['E5', 1], ['R', .5], ['E5', .5], ['G5', .5], ['C6', .5], ['B5', 1]],
    [['A5', .5], ['C6', .5], ['E6', .5], ['R', .5], ['D6', .5], ['C6', .5], ['B5', .5], ['C6', .5]],
    [['B5', 1.5], ['A5', .5], ['F#5', .5], ['D#5', .5], ['B4', 1]],
    [['E5', .5], ['G5', .5], ['B5', .5], ['R', .5], ['E6', .5], ['D6', .5], ['B5', .5], ['G5', .5]],
    [['A5', .5], ['G5', .5], ['E5', .5], ['G5', .5], ['C6', 1], ['B5', .5], ['A5', .5]],
    [['F#5', .5], ['A5', .5], ['D6', 1], ['C6', .5], ['A5', .5], ['F#5', 1]],
    [['D#5', .5], ['F#5', .5], ['A5', .5], ['B5', .5], ['D#6', 1], ['R', 1]],
  ]);
  const spotIntro = [['E5', .25], ['R', .25], ['B5', .25], ['R', .25], ['E6', 1.5], ['R', 1.5]];   // 「！」の合図：タッ・タッ・ターン！と跳ねる（トレーナー戦のイントロの駆け上がりとは別の形）

  const SONGS = {
    spotted: { bpm: 132, loop: true, intro: 4, beats: 36, tracks: [
      { type: 'pulse25', vol: 0.45, gate: 0.6, notes: [...spotIntro, ...spotLead] },                 // 弾む主旋律（短く切る）
      { type: 'pulse25', vol: 0.12, gate: 0.6, notes: echo([...spotIntro, ...spotLead], .25) },      // やまびこ
      ...[1, 2].map(i => ({ type: 'pulse12', vol: 0.16, gate: 0.5, notes: [['R', 4], ...perHalf(SPOT, ch => Array(4).fill(0).flatMap(() => [['R', .5], [ch[1][i], .5]]))] })),   // 裏拍の刻み
      { type: 'triangle', vol: 0.9, gate: 0.5, notes: [['E3', .5], ['R', 3.5], ...perHalf(SPOT, ch => [[ch[0], 1], [up(ch[0], 7), 1], [ch[0], 1], [up(ch[0], 7), 1]])] },
      { type: 'drum', vol: 0.2, notes: [['R', 4], ...Array(8).fill(0).flatMap(() => [['k', .5], ['h', .5], ['h', .5], ['h', .5], ['k', .5], ['h', .5], ['h', .5], ['h', .5]])] },
    ] },
    town: { bpm: 88, loop: true, beats: 64, tracks: [
      { type: 'pulse25', vol: 0.5, notes: townLead, vib: true, decay: 0.75 },
      { type: 'pulse25', vol: 0.14, notes: echo(townLead, .375) },
      { type: 'pulse12', vol: 0.15, gate: 0.5, notes: perHalf(TOWN, pattern([0, 1, 2, 3, 2, 1, 2, 3], .5)) },
      ...[1, 2, 3].map(i => ({ ...STR, vol: 0.16, notes: perHalf(TOWN, (ch, b) => [[ch[1][i], b]]) })),
      { type: 'triangle', vol: 0.9, notes: perHalf(TOWN, (ch, b) => b === 4
          ? [[ch[0], 1.5], [up(ch[0], 7), .5], [up(ch[0], 12), 1], [up(ch[0], 7), 1]]
          : [[ch[0], 1.5], [up(ch[0], 7), .5]]) },
      { type: 'drum', vol: 0.15, notes: Array(16).fill([['k', 1], ['h', 1], ['k', .5], ['h', .5], ['h', 1]]).flat() },
    ] },
    battle: battleSong({ bpm: 168, lead: [...run, ...hits('G5'), ...battleBody], harm: [...sh(run, -12), ...hits('D5'), ...harmony(battleBody, BATTLE)] }),
    // トレーナー戦：野生と同じ型・楽器で、イ短調・176BPM。イントロは駆け上がり、メロディは高いところから歌い出す
    trainer: battleSong({ bpm: 176, shift: -3, lead: [...rise, ...hits('G5'), ...trainerBody], harm: [...sh(rise, -12), ...hits('D5'), ...harmony(trainerBody, BATTLE)] }),
    // 勝利・捕獲のジングル（ループしない）
    win: { bpm: 160, loop: false, tracks: [   // 戦闘曲になじむよう、金管・弦・ベースと残響で（メロディは前と同じ）
      { type: 'brass', vol: 0.55, vib: true, rev: true, notes: [['C5', .5], ['E5', .5], ['G5', .5], ['C6', 1.5], ['A5', .5], ['B5', .5], ['C6', 2]] },
      { type: 'brass', vol: 0.25, rev: true, notes: [['E4', .5], ['G4', .5], ['C5', .5], ['E5', 1.5], ['F5', .5], ['G5', .5], ['E5', 2]] },
      ...[['E4', 'F4', 'E4'], ['G4', 'A4', 'G4']].map(ns => ({ type: 'strings', vol: 0.16, release: 0.4, rev: true, notes: [[ns[0], 1.5], [ns[1], 2.5], [ns[2], 2]] })),
      { type: 'bass', vol: 0.85, rev: true, notes: [['C3', 1.5], ['G2', 1], ['F2', 1.5], ['C3', 2]] },
      { type: 'drum', vol: 0.4, rev: true, notes: [['k', 1.5], ['k', 1], ['s', 1.5], ['kc', 2]] },
    ] },
    // トレーナーに勝ったときのファンファーレ（金管・弦で、ハ長調）
    trainerwin: { bpm: 150, loop: false, tracks: [
      { type: 'brass', vol: 0.5, vib: true, rev: true, notes: [['C5', .5], ['E5', .5], ['G5', .5], ['C6', 1], ['A5', .5], ['B5', .5], ['C6', .5], ['D6', .5], ['E6', 3], ['R', .5]] },
      { type: 'brass', vol: 0.24, rev: true, notes: [['E4', .5], ['G4', .5], ['C5', .5], ['E5', 1], ['F5', .5], ['G5', .5], ['A5', .5], ['B5', .5], ['C6', 3], ['R', .5]] },
      ...[['E4', 'A4', 'B4', 'G4'], ['G4', 'C5', 'D5', 'C5']].map(ns => ({ type: 'strings', vol: 0.15, release: 0.4, rev: true, notes: ns.map(n => [n, 2]) })),
      { type: 'bass', vol: 0.75, rev: true, notes: [['C3', 2], ['F2', 2], ['G2', 2], ['C3', 2]] },
      { type: 'drum', vol: 0.45, rev: true, notes: [['kc', 1], ['R', 1], ['k', 1], ['s', 1], ['k', .5], ['k', .5], ['s', 1], ['kc', 2]] },
    ] },
    heal: { bpm: 140, loop: false, tracks: [
      { type: 'pulse25', vol: 0.45, notes: [['C5', .5], ['E5', .5], ['G5', .5], ['E5', .5], ['C6', 2]], vib: true },
      { type: 'triangle', vol: 0.9, notes: [['C3', 2], ['C3', 2]] },
    ] },
  };
  const loopIndex = (tr, intro) => { let at = 0, i = 0; while (at < intro - 1e-6) at += tr.notes[i++][1]; return i; };
  const length = song => song.beats || Math.max(...song.tracks.map(t => t.notes.reduce((a, n) => a + n[1], 0)));

  let current = null, pending = null, timer = null;
  // 少し先の音を予約し続ける「時計」。ブラウザは別のタブを見ている間、ふつうの定期処理を大きく遅らせる（最大1分に1回）ので、
  // 時計は遅らされにくい裏方（Web Worker）で動かす。使えない環境では今までどおり setInterval
  let worker = null, onTick = null;
  try {
    worker = new Worker(URL.createObjectURL(new Blob(["let id=null;onmessage=e=>{clearInterval(id);id=e.data==='start'?setInterval(()=>postMessage(0),25):null}"], { type: 'text/javascript' })));
    worker.onmessage = () => onTick && onTick();
  } catch (e) { worker = null; }
  function startClock(fn) { onTick = fn; if (worker) worker.postMessage('start'); else timer = setInterval(fn, 30); }
  function stopMusic() { onTick = null; if (worker) worker.postMessage('stop'); if (timer) clearInterval(timer); timer = null; current = null; }
  function play(name, then) {
    if (!ctx) { pending = name; return; }
    stopMusic();
    const song = SONGS[name]; if (!song) return;
    current = name;
    const beat = 60 / song.bpm, total = length(song);
    const start = ctx.currentTime + 0.06;
    const intro = song.intro || 0;   // イントロ（最初の1回だけ鳴る部分）の拍数。ループは本編の頭に戻る
    const pos = song.tracks.map(tr => ({ i: 0, t: start, base: start + intro * beat, back: loopIndex(tr, intro) }));   // 各パートが自分のループの頭の時刻を持つ
    startClock(() => {   // 少し先（0.5秒）の音符まで予約して鳴らす
      const now = ctx.currentTime, horizon = now + 0.5;
      song.tracks.forEach((tr, k) => {
        const p = pos[k];
        while (p.t < horizon) {
          if (p.i >= tr.notes.length) {
            if (!song.loop) break;
            p.i = p.back; p.base += (total - intro) * beat; p.t = p.base;
            continue;
          }
          const [n, b] = tr.notes[p.i], dur = b * beat;
          if (p.t + dur > now) note(tr, n, Math.max(p.t, now), p.t + dur - Math.max(p.t, now));   // 遅れて過ぎてしまった音は鳴らさない（まとめて鳴ってダンゴにならないように）
          p.t += dur; p.i++;
        }
      });
      if (!song.loop && pos.every((p, k) => p.i >= song.tracks[k].notes.length) && ctx.currentTime > Math.max(...pos.map(p => p.t))) {
        stopMusic(); if (then) then();
      }
    });
  }

  /* ---------- 効果音 ---------- */
  function sfx(name) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.01, o = sfxGain;
    switch (name) {
      case 'cursor': tone('square', 1320, t, 0.035, 0.25, o); break;
      case 'select': tone('square', 1760, t, 0.05, 0.25, o); break;
      case 'text': tone('square', 1568, t, 0.03, 0.18, o); break;
      case 'bump': tone('square', 110, t, 0.08, 0.35, o, 80); break;
      case 'encounter': [0, .08, .16, .24].forEach((d, i) => tone('square', 440 * (1 + i * .5), t + d, 0.07, 0.3, o)); break;
      case 'hit': noise(t, 0.18, 0.7, o, 200, 5000, 300); tone('square', 220, t, 0.08, 0.3, o, 90); break;
      case 'super': noise(t, 0.3, 0.9, o, 100, 7000, 200); tone('square', 330, t, 0.15, 0.35, o, 60); break;
      case 'weak': noise(t, 0.1, 0.4, o, 400, 2000, 400); break;
      case 'faint': tone('triangle', 620, t, 0.55, 0.3, o, 90); break;   // 柔らかい音で下がっていく（角の立った矩形波だと大きく聞こえた）
      case 'throw': tone('triangle', 300, t, 0.25, 0.5, o, 900); break;
      case 'shake': tone('triangle', 260, t, 0.06, 0.6, o); tone('triangle', 200, t + 0.08, 0.06, 0.6, o); break;
      case 'levelup': ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone('square', freq(n), t + i * 0.07, 0.09, 0.18, o)); break;   // 高い矩形波は耳につくので、ほかの効果音（倒れる・逃げる）と同じくらいに下げる
      case 'run': tone('triangle', 520, t, 0.3, 0.32, o, 1100); break;   // 柔らかい音で上がっていく（角の立った矩形波だと大きく聞こえた）
      case 'stat': tone('square', 500, t, 0.2, 0.25, o, 1000); break;
      case 'jump': tone('triangle', 330, t, 0.16, 0.5, o, 660); break;   // 段差を飛び降りる
      case 'statdown': tone('square', 900, t, 0.2, 0.25, o, 300); break;
    }
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('morimon_mute', m ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = m ? 0 : 0.16;
  }
  // 曲（または効果音）を音声として書き出す。level は全体の音量（試聴用は0.5、ゲームで流す用は1：あとで本物の音量つまみを通す）
  async function renderBuffer(name, loops = 1, rate = 22050, level = 0.5) {   // 'sfx:faint' のように書くと効果音
    const isSfx = name.startsWith('sfx:'), song = isSfx ? null : SONGS[name];
    const beat = isSfx ? 0 : 60 / song.bpm, total = isSfx ? 0 : length(song);
    const intro = isSfx ? 0 : song.intro || 0, len = isSfx ? 1.5 : (intro + (total - intro) * loops) * beat + 2;
    const keep = [ctx, master, musicGain, sfxGain, noiseBuf, revIn];
    const off = new OfflineAudioContext(1, Math.ceil(len * rate), rate);
    ctx = off; master = off.createGain(); master.gain.value = level; master.connect(off.destination);
    musicGain = off.createGain(); musicGain.gain.value = 0.55; musicGain.connect(master); revIn = hall(off, musicGain);
    sfxGain = off.createGain(); sfxGain.gain.value = SFX_GAIN; sfxGain.connect(master);
    noiseBuf = off.createBuffer(1, rate, rate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    try {
      if (isSfx) sfx(name.slice(4));
      else song.tracks.forEach(tr => {
        let t = 0.02; const back = loopIndex(tr, intro);
        for (let l = 0; l < loops; l++) for (let i = l ? back : 0; i < tr.notes.length; i++) { const [n, b] = tr.notes[i]; note(tr, n, t, b * beat); t += b * beat; }
      });
    } finally { [ctx, master, musicGain, sfxGain, noiseBuf, revIn] = keep; }
    return off.startRendering();
  }
  // 試聴用：WAVファイルにする
  async function render(name, loops = 1, rate = 22050) {
    const buf = await renderBuffer(name, loops, rate, 0.5), pcm = buf.getChannelData(0);
    const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
    const w = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true);
    out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true);
    out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
    return new Uint8Array(out.buffer);
  }
  return { play, stopMusic, sfx, init, setMuted, render, get muted() { return muted; }, get current() { return current; } };
})();

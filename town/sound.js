/* ---------- 音：GBAの音源と同じ仕組み（矩形波・三角波・ノイズ）をWeb Audioで鳴らす ----------
   曲はこのゲームのためのオリジナル。音符は [音名, 拍数]、休符は 'R'。 */
window.Sound = (() => {
  let ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
  let muted = false;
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
    musicGain = ctx.createGain(); musicGain.gain.value = 0.55; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (pending) { const p = pending; pending = null; play(p); }
  }
  // ブラウザは操作があるまで音を出せないので、最初のキー・タッチで音を有効にする
  ['keydown', 'pointerdown'].forEach(ev => window.addEventListener(ev, init, { capture: true }));

  function tone(type, f, t, dur, vol, out, slideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.setValueAtTime(vol, t + Math.max(0.01, dur - 0.03)); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, out, hp = 0, lpFrom = 8000, lpTo = 8000) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lpFrom, t); f.frequency.exponentialRampToValueAtTime(lpTo, t + dur);
    const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(h); h.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.02);
  }

  /* ---------- 曲 ---------- */
  const bars = (...b) => b.flat();
  const SONGS = {
    // 町：のどかな長調（ハ長調・112BPM）
    town: { bpm: 112, loop: true, tracks: [
      { type: 'square', vol: 0.5, notes: bars(
        [['E5', 1], ['G5', .5], ['A5', .5], ['G5', 1], ['E5', 1]], [['D5', 1], ['E5', .5], ['D5', .5], ['C5', 2]],
        [['E5', 1], ['G5', .5], ['A5', .5], ['C6', 1], ['A5', 1]], [['G5', 3], ['R', 1]],
        [['A5', 1], ['G5', .5], ['E5', .5], ['D5', 1], ['C5', 1]], [['D5', 1], ['E5', .5], ['G5', .5], ['A5', 2]],
        [['G5', 1], ['E5', .5], ['D5', .5], ['C5', 1], ['D5', 1]], [['C5', 3], ['R', 1]]) },
      { type: 'triangle', vol: 0.9, notes: bars(
        [['C3', 1], ['G3', 1], ['E3', 1], ['G3', 1]], [['F2', 1], ['C3', 1], ['A2', 1], ['C3', 1]],
        [['C3', 1], ['G3', 1], ['A2', 1], ['E3', 1]], [['G2', 1], ['D3', 1], ['B2', 1], ['D3', 1]],
        [['F2', 1], ['C3', 1], ['A2', 1], ['C3', 1]], [['D3', 1], ['A3', 1], ['F3', 1], ['A3', 1]],
        [['G2', 1], ['D3', 1], ['B2', 1], ['G2', 1]], [['C3', 1], ['G3', 1], ['C3', 2]]) },
      { type: 'drum', vol: 0.35, notes: Array(8).fill([['h', .5], ['h', .5], ['h', .5], ['h', .5], ['h', .5], ['h', .5], ['h', .5], ['h', .5]]).flat() },
    ] },
    // バトル：テンポの速い短調（イ短調・150BPM）
    battle: { bpm: 150, loop: true, tracks: [
      { type: 'square', vol: 0.5, notes: bars(
        [['A4', .5], ['A4', .5], ['C5', .5], ['E5', .5], ['A5', 1], ['G5', .5], ['E5', .5]],
        [['F5', .5], ['E5', .5], ['D5', .5], ['C5', .5], ['D5', 1], ['E5', 1]],
        [['A4', .5], ['A4', .5], ['C5', .5], ['E5', .5], ['A5', 1], ['B5', .5], ['C6', .5]],
        [['B5', 1], ['G5', 1], ['E5', 2]],
        [['F5', .5], ['F5', .5], ['A5', .5], ['F5', .5], ['C6', 1], ['A5', 1]],
        [['G5', .5], ['G5', .5], ['B5', .5], ['G5', .5], ['D6', 1], ['B5', 1]],
        [['A5', .5], ['G5', .5], ['F5', .5], ['E5', .5], ['D5', .5], ['C5', .5], ['B4', .5], ['C5', .5]],
        [['E5', 2], ['E5', 1], ['R', 1]]) },
      { type: 'triangle', vol: 0.9, notes: ['A2', 'D2', 'A2', 'E2', 'F2', 'G2', 'D2', 'E2'].map(r => {
        const hi = r[0] + (Number(r[1]) + 1);
        return [[r, .5], [hi, .5], [r, .5], [hi, .5], [r, .5], [hi, .5], [r, .5], [hi, .5]];
      }).flat() },
      { type: 'drum', vol: 0.5, notes: Array(8).fill([['k', .5], ['h', .5], ['s', .5], ['h', .5], ['k', .5], ['k', .5], ['s', .5], ['h', .5]]).flat() },
    ] },
    // 勝利・捕獲のジングル（ループしない）
    win: { bpm: 160, loop: false, tracks: [
      { type: 'square', vol: 0.5, notes: [['C5', .5], ['E5', .5], ['G5', .5], ['C6', 1.5], ['A5', .5], ['B5', .5], ['C6', 2]] },
      { type: 'triangle', vol: 0.9, notes: [['C3', 1.5], ['G2', 1], ['F2', 1], ['C3', 2]] },
    ] },
    heal: { bpm: 140, loop: false, tracks: [
      { type: 'square', vol: 0.45, notes: [['C5', .5], ['E5', .5], ['G5', .5], ['E5', .5], ['C6', 2]] },
      { type: 'triangle', vol: 0.9, notes: [['C3', 2], ['C3', 2]] },
    ] },
  };

  let current = null, pending = null, timer = null;
  function stopMusic() { if (timer) clearInterval(timer); timer = null; current = null; }
  function play(name, then) {
    if (!ctx) { pending = name; return; }
    stopMusic();
    const song = SONGS[name]; if (!song) return;
    current = name;
    const beat = 60 / song.bpm;
    const total = Math.max(...song.tracks.map(t => t.notes.reduce((a, n) => a + n[1], 0)));
    const start = ctx.currentTime + 0.06;
    const pos = song.tracks.map(() => ({ i: 0, t: start, base: start }));   // 各パートが自分の頭の時刻を持つ（ループで頭がずれないように）
    timer = setInterval(() => {   // 少し先の音符まで予約して鳴らす（途切れないように）
      const horizon = ctx.currentTime + 0.25;
      song.tracks.forEach((tr, k) => {
        const p = pos[k];
        while (p.t < horizon) {
          if (p.i >= tr.notes.length) {
            if (!song.loop) break;
            p.i = 0; p.base += total * beat; p.t = p.base;
            continue;
          }
          const [n, b] = tr.notes[p.i], dur = b * beat;
          if (n !== 'R') {
            if (tr.type === 'drum') {
              if (n === 'k') tone('sine', 150, p.t, 0.12, tr.vol * 1.6, musicGain, 45);
              if (n === 's') noise(p.t, 0.12, tr.vol * 0.9, musicGain, 1000, 6000, 2000);
              if (n === 'h') noise(p.t, 0.04, tr.vol * 0.4, musicGain, 6000);
            } else tone(tr.type, freq(n), p.t, dur * 0.92, tr.vol * (tr.type === 'triangle' ? 0.9 : 0.35), musicGain);
          }
          p.t += dur; p.i++;
        }
      });
      if (!song.loop && pos.every((p, k) => p.i >= song.tracks[k].notes.length) && ctx.currentTime > Math.max(...pos.map(p => p.t))) {
        stopMusic(); if (then) then();
      }
    }, 30);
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
      case 'faint': tone('square', 700, t, 0.5, 0.3, o, 80); break;
      case 'throw': tone('triangle', 300, t, 0.25, 0.5, o, 900); break;
      case 'shake': tone('triangle', 260, t, 0.06, 0.6, o); tone('triangle', 200, t + 0.08, 0.06, 0.6, o); break;
      case 'levelup': ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone('square', freq(n), t + i * 0.07, 0.09, 0.3, o)); break;
      case 'run': tone('square', 600, t, 0.25, 0.25, o, 1500); break;
      case 'stat': tone('square', 500, t, 0.2, 0.25, o, 1000); break;
      case 'statdown': tone('square', 900, t, 0.2, 0.25, o, 300); break;
    }
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('morimon_mute', m ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = m ? 0 : 0.16;
  }
  return { play, stopMusic, sfx, init, setMuted, get muted() { return muted; }, get current() { return current; } };
})();

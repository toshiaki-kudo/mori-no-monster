{
/* ---------- 入力（キーボードと画面ボタンを共通化） ---------- */
const input = { order: [], run: false };
function press(d, on) {
  const i = input.order.indexOf(d);
  if (i >= 0) input.order.splice(i, 1);
  if (on) input.order.push(d);
}
const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- メッセージ窓（HTMLで重ねて文字をくっきり） ---------- */
const dlgEl = document.getElementById('dlg'), dlgText = document.getElementById('dlgText');
const dlg = {
  open: false, pages: [], page: 0, typing: null, resolve: null,
  show(text) {
    this.pages = [];   // 2行ずつで1ページ。\f のところでは行が余っていてもページを送る
    for (const part of text.split('\f')) {
      const lines = part.split('\n');
      for (let i = 0; i < lines.length; i += 2) this.pages.push(lines.slice(i, i + 2).join('\n'));
    }
    this.page = 0; this.open = true;
    dlgText.textContent = ''; dlgEl.classList.remove('prompt', 'done');   // 前のメッセージが一瞬見えないよう、窓を出す前に文字を消す
    dlgEl.hidden = false;
    this.type();
    return new Promise(r => (this.resolve = r));
  },
  hold(text) {  // コマンドを選ぶ間の問いかけ（送らずに表示したまま）
    clearInterval(this.typing); this.typing = null; this.open = false;
    dlgText.textContent = text; dlgEl.hidden = false; dlgEl.classList.add('prompt', 'done');
  },
  clear() { clearInterval(this.typing); this.typing = null; this.open = false; dlgEl.hidden = true; dlgEl.classList.remove('prompt', 'info'); },
  type() {
    const full = this.pages[this.page]; let n = 0;
    dlgText.textContent = ''; dlgEl.classList.remove('done');
    clearInterval(this.typing);
    this.typing = setInterval(() => {
      n++; dlgText.textContent = full.slice(0, n);
      if (n >= full.length) { clearInterval(this.typing); this.typing = null; dlgEl.classList.add('done'); }
    }, 28);
  },
  advance() {
    if (this.typing) { clearInterval(this.typing); this.typing = null; dlgText.textContent = this.pages[this.page]; dlgEl.classList.add('done'); return; }
    if (++this.page < this.pages.length) return this.type();
    this.open = false;
    // 戦闘中は窓を閉じず、直前の文を出したままにする（攻撃の演出の間も文が見える。ルビサファと同じ）。▼だけ消す
    if (document.getElementById('wrap').classList.contains('battle')) dlgEl.classList.remove('done'); else dlgEl.hidden = true;
    const r = this.resolve; this.resolve = null; r && r();
  },
};

/* ---------- コマンド窓（バトル用。カーソルは十字キー、Aで決定、Bで戻る） ---------- */
const menuEl = document.getElementById('menu');
const menu = {
  open: false, items: [], cols: 1, i: 0, resolve: null,
  show(items, cols = 1, start = 0, kind = '', onMove = null) {   // onMove：カーソルが動くたびに呼ぶ（技の情報を出す用）
    this.items = items; this.cols = cols; this.i = Math.min(start, items.length - 1); this.open = true; this.onMove = onMove;
    menuEl.hidden = false; menuEl.className = (cols === 2 ? 'two' : 'one') + (kind ? ' ' + kind : '');
    menuEl.style.gridTemplateColumns = `repeat(${cols}, max-content)`;   // 中身の幅で並べ、窓の中央に置く
    this.render(); if (onMove) onMove(this.i);
    return new Promise(r => (this.resolve = r));
  },
  render() {
    menuEl.innerHTML = '';
    this.items.forEach((t, k) => {
      const d = document.createElement('div');
      d.className = 'mi' + (k === this.i ? ' on' : '');
      d.textContent = t;
      d.addEventListener('pointerdown', e => { e.preventDefault(); this.i = k; this.confirm(); });
      menuEl.appendChild(d);
    });
  },
  move(dir) {
    const n = this.items.length, c = this.cols; let i = this.i;
    if (dir === 'left' && i % c > 0) i--;
    if (dir === 'right' && i % c < c - 1 && i + 1 < n) i++;
    if (dir === 'up' && i - c >= 0) i -= c;
    if (dir === 'down' && i + c < n) i += c;
    if (i !== this.i) Sound.sfx('cursor');
    const moved = i !== this.i;
    this.i = i; this.render();
    if (moved && this.onMove) this.onMove(i);
  },
  confirm() { Sound.sfx('select'); this.close(this.i); },
  cancel() { this.close(-1); },
  close(v) { this.open = false; menuEl.hidden = true; const r = this.resolve; this.resolve = null; r && r(v); },
};

let scene = null;
function pressA() {
  if (menu.open) return menu.confirm();
  if (dlg.open) { if (!dlg.typing) Sound.sfx('text'); return dlg.advance(); }
  if (scene && !G.battling) scene.interact();
}
function pressB() {
  if (menu.open) return menu.cancel();
  if (dlg.open) dlg.advance();
}
function dirDown(d) {
  if (menu.open) return menu.move(d);
  press(d, true);
}

document.addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (DIRS[k]) { e.preventDefault(); if (!e.repeat) dirDown(DIRS[k]); return; }
  if (k === 'z' || k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) pressA(); return; }
  if (k === 'x' || k === 'Shift') { input.run = true; if (!e.repeat) pressB(); }
});
document.addEventListener('keyup', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (DIRS[k]) press(DIRS[k], false);
  if (k === 'x' || k === 'Shift') input.run = false;
});
window.addEventListener('blur', () => { input.order.length = 0; input.run = false; });
document.querySelectorAll('[data-d]').forEach(b => {
  const d = b.dataset.d;
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} dirDown(d); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => press(d, false)));
  b.addEventListener('contextmenu', e => e.preventDefault());   // 長押しでメニューが出ないように
});
// スマホで長押しすると「指を離した」合図が届かないことがある → どこで指が離れても・中断されても、十字キーを全部離す
const releasePad = () => ['up', 'down', 'left', 'right'].forEach(d => press(d, false));
['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach(ev => document.addEventListener(ev, e => { if (!e.touches || !e.touches.length) releasePad(); }, true));
document.addEventListener('visibilitychange', releasePad);
// スマホの長押しで文字が選択されないように：選択の始まりを止め、ボタンの上では長押しの動作そのものを止める（ボタンの反応は pointer で受けているので影響なし）
document.addEventListener('selectstart', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (e.target.closest('.ctrl, #wrap')) e.preventDefault(); });
document.querySelectorAll('.ctrl').forEach(c => c.addEventListener('touchstart', e => { if (e.target.closest('button')) e.preventDefault(); }, { passive: false }));
document.getElementById('aBtn').addEventListener('pointerdown', e => { e.preventDefault(); pressA(); });
const bBtn = document.getElementById('bBtn');
bBtn.addEventListener('pointerdown', e => { e.preventDefault(); input.run = true; pressB(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => bBtn.addEventListener(ev, () => (input.run = false)));

/* ---------- モンスターと技のデータ ---------- */
const STRONG = { '火': '草', '草': '水', '水': '火' };
const eff = (mt, dt) => STRONG[mt] === dt ? 2 : STRONG[dt] === mt ? 0.5 : 1;
const MV = {
  tackle: { name: 'ぶちかまし', type: 'ノーマル', pow: 40, acc: 100 },
  growl: { name: 'いかくのこえ', type: 'ノーマル', pow: 0, acc: 100, eff: 'atkDown' },
  guard: { name: 'ガードアップ', type: 'ノーマル', pow: 0, acc: 100, eff: 'defUp' },
  ember: { name: 'ひのたま', type: '火', pow: 40, acc: 100 },
  blaze: { name: 'ほむら', type: '火', pow: 65, acc: 85 },
  splash: { name: 'しぶき', type: '水', pow: 40, acc: 100 },
  whirl: { name: 'うずまき', type: '水', pow: 65, acc: 85 },
  leaf: { name: 'このはつぶて', type: '草', pow: 45, acc: 95 },
  vine: { name: 'ツタしばり', type: '草', pow: 60, acc: 90 },
};
// bbox：64×64の画像の中で絵がある範囲（足場の中心に置くため）
const SP = {
  hinokoro: { name: 'ヒノコロ', type: '火', hp: 39, atk: 54, def: 43, spd: 65, exp: 60,
    learn: [[1, 'tackle'], [1, 'growl'], [5, 'ember'], [8, 'blaze']],
    front: 'hinokoro_front', back: 'hinokoro_back', fbox: [11, 9, 54, 54], bbox: [12, 8, 50, 55] },
  shizunya: { name: 'シズニャ', type: '水', hp: 44, atk: 48, def: 55, spd: 50, exp: 60,
    learn: [[1, 'tackle'], [1, 'growl'], [5, 'splash'], [8, 'whirl']],
    front: 'shizunya_front', back: 'shizunya_back', fbox: [15, 8, 51, 56], bbox: [15, 8, 49, 55] },
  meburisu: { name: 'メブリス', type: '草', hp: 45, atk: 49, def: 50, spd: 45, exp: 60,
    learn: [[1, 'tackle'], [1, 'guard'], [5, 'leaf'], [8, 'vine']],
    front: 'meburisu_front', back: 'meburisu_back', fbox: [10, 9, 55, 55], bbox: [13, 8, 46, 55] },
};
const WILD = ['hinokoro', 'shizunya', 'meburisu'];   // 草むらに出るモンスター（均等）
function calc(m) { const b = SP[m.id]; m.maxhp = Math.floor(b.hp * m.lv / 25) + m.lv + 12; m.atk = Math.floor(b.atk * m.lv / 25) + 6; m.def = Math.floor(b.def * m.lv / 25) + 6; m.spd = Math.floor(b.spd * m.lv / 25) + 6; }
function makeMon(id, lv) {
  const m = { id, name: SP[id].name, lv, exp: 0, stage: { atk: 0, def: 0 } };
  calc(m); m.hp = m.maxhp;
  m.moves = SP[id].learn.filter(l => l[0] <= lv).map(l => l[1]).slice(-4);
  return m;
}
const toNext = m => m.lv * 12;
const mult = s => s >= 0 ? (2 + s) / 2 : 2 / (2 - s);

// ゲーム全体の状態（町とバトルで共有）
const G = { party: [], stones: 5, battling: false, flags: {} };   // flags.tsubaki：森の番人ツバキに勝った
/* ---------- セーブ（このブラウザの中に保存） ---------- */
const SAVE_KEY = 'morimon_save_v1';
function saveGame(town, quiet) {
  try {
    if (!G.party.length) return;
    const p = town.p;
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, t: Date.now(), stones: G.stones, flags: G.flags,
      party: G.party.map(m => ({ id: m.id, lv: m.lv, exp: m.exp, hp: m.hp, moves: m.moves })),
      pos: { x: p.tx, y: p.ty, dir: p.dir } }));
    if (!quiet) toast('きろく しました');
  } catch (e) { /* 保存できない環境では何もしない */ }
}
function loadGame() {
  try { const sv = JSON.parse(localStorage.getItem(SAVE_KEY)); return sv && Array.isArray(sv.party) && sv.party.some(m => SP[m.id]) ? sv : null; }
  catch (e) { return null; }
}
function restoreMon(o) {
  if (!SP[o.id]) return null;
  const m = makeMon(o.id, Math.max(1, Math.min(100, o.lv | 0)));
  m.exp = o.exp | 0; m.hp = Math.max(0, Math.min(o.hp | 0, m.maxhp));
  if (Array.isArray(o.moves) && o.moves.length && o.moves.every(id => MV[id])) m.moves = o.moves.slice(0, 4);
  return m;
}
const toastEl = document.getElementById('toast');
let toastTimer = null;
function toast(text) { toastEl.textContent = text; toastEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 1400); }

const ENCOUNTER = location.hash === '#test-battle' ? 1 : 0.12;   // 背の高い草で1歩ごとに出会う確率
const MAP_SHIFT = 14;   // v1.0 で北に「みどりのこみち」を足し、町を14マス下へずらした
const TSUBAKI_TEAM = () => [makeMon('meburisu', 6), makeMon('shizunya', 7)];   // ツバキの手持ち（勝負のたびに作り直す）

/* ---------- 町のシーン ---------- */
// 各向き：[立ち, 歩き1, 歩き2, 歩き3, 歩き4]。歩いている間は歩きの4コマだけで回す（立ち絵は止まった時だけ）
const FR = { down: [0, 1, 2, 3, 4], up: [5, 6, 7, 8, 9], left: [10, 11, 12, 13, 14], right: [10, 11, 12, 13, 14] };
const prop = (o, name) => {
  const p = o.properties;
  if (Array.isArray(p)) return (p.find(x => x.name === name) || {}).value;
  return p ? p[name] : undefined;
};

class Town extends Phaser.Scene {
  constructor() { super('town'); }
  preload() {
    this.load.tilemapTiledJSON('town', 'assets/map.json');
    this.load.image('tiles', 'assets/tileset.png');
    this.load.spritesheet('player', 'assets/player.png', { frameWidth: 24, frameHeight: 24 });
    this.load.spritesheet('npc', 'assets/npc.png', { frameWidth: 24, frameHeight: 24 });
    this.load.spritesheet('tsubaki', 'assets/tsubaki.png', { frameWidth: 24, frameHeight: 24 });
    this.load.spritesheet('tilesF', 'assets/tileset.png', { frameWidth: 16, frameHeight: 16 });   // 草むらを揺らす演出用
  }
  create() {
    scene = this;
    const map = this.make.tilemap({ key: 'town' }); this.map = map;
    const ts = map.addTilesetImage('tileset', 'tiles');
    this.ground = map.createLayer('ground', ts, 0, 0).setDepth(0);
    this.objects = map.createLayer('objects', ts, 0, 0).setDepth(1);
    this.above = map.createLayer('above', ts, 0, 0).setDepth(10000);

    const mp = map.properties || {};
    const water = Array.isArray(mp) ? prop({ properties: mp }, 'water') : mp.water;
    const anim = Array.isArray(mp) ? prop({ properties: mp }, 'anim') : mp.anim;
    const ledge = Array.isArray(mp) ? prop({ properties: mp }, 'ledge') : mp.ledge;
    this.ledges = new Set(JSON.parse(ledge || '[]'));
    this.water = new Set(JSON.parse(water || '[]'));
    this.animPairs = JSON.parse(anim || '[]');
    this.animFrame = 0;
    this.time.addEvent({ delay: 520, loop: true, callback: () => {
      for (const [a, b] of this.animPairs) this.animFrame ? this.ground.replaceByIndex(b, a) : this.ground.replaceByIndex(a, b);
      this.animFrame ^= 1;
    } });

    this.events_ = {}; let spawn = { x: 6, y: 13 + MAP_SHIFT }, npcAt = null, npcText = '', trainerAt = null;
    for (const o of map.getObjectLayer('events').objects) {
      const tx = Math.round(o.x / 16), ty = Math.round(o.y / 16);
      if (o.name === 'player') spawn = { x: tx, y: ty };
      else if (o.name === 'npc') { npcAt = { x: tx, y: ty }; npcText = prop(o, 'text') || ''; }
      else if (o.name === 'trainer') trainerAt = { x: tx, y: ty };
      else this.events_[tx + ',' + ty] = { kind: o.name, text: prop(o, 'text') || '' };
    }
    this.spawn = spawn; this.steps = 0;
    this.walkers = [];
    this.p = this.makeWalker('player', spawn.x, spawn.y, 'down');
    if (npcAt) { this.npc = this.makeWalker('npc', npcAt.x, npcAt.y, 'left'); this.npc.text = npcText; this.wander(); }
    if (trainerAt) { this.tsubaki = this.makeWalker('tsubaki', trainerAt.x, trainerAt.y, 'down'); this.tsubaki.home = trainerAt; }

    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.p.s, true, 1, 1, 0, 4);
    cam.setRoundPixels(true);
    cam.fadeIn(400, 0, 0, 0);
    document.getElementById('loading').hidden = true;
    this.time.delayedCall(450, () => this.startFlow());
  }
  async startFlow() {   // セーブがあれば「つづきから／はじめから」を選ぶ
    const sv = loadGame();
    if (sv) {
      G.battling = true;
      let k = -1;
      while (k < 0) { dlg.hold('きろくが\nのこっています。'); k = await menu.show(['つづきから', 'はじめから'], 1); }
      dlg.clear(); G.battling = false;
      if (k === 0) {
        G.party = sv.party.map(restoreMon).filter(Boolean); G.stones = sv.stones ?? 5; G.flags = sv.flags || {};
        if (sv.v !== 2 && sv.pos) sv.pos.y += MAP_SHIFT;   // v0.9 までのセーブ：町が下へずれたぶんを直す
        this.placeTsubaki();
        const p = this.p;
        if (sv.pos && !this.blocked(sv.pos.x, sv.pos.y, p)) { p.tx = sv.pos.x; p.ty = sv.pos.y; p.dir = sv.pos.dir || 'down'; p.s.setPosition(p.tx * 16 + 8, p.ty * 16 + 16); this.pose(p, 'stand'); }
        Sound.play('town');
        return this.talk(`おかえり！ ${G.party[0].name}たちが まってたよ。`);
      }
    }
    this.chooseStarter();
  }
  async chooseStarter() {   // 最初の相棒を3体から選ぶ
    G.battling = true;   // 選ぶまで歩けないように
    await dlg.show('ミドリバタウンに ようこそ！\nたびの あいぼうを 1たい えらんでね。');
    const ids = ['hinokoro', 'shizunya', 'meburisu'];
    let k = -1;
    while (k < 0) {
      dlg.hold('どの モンスターに\nする？');
      k = await menu.show(ids.map(id => `${SP[id].name}（${SP[id].type}）`), 1);
    }
    dlg.clear();
    G.party = [makeMon(ids[k], 5)]; G.stones = 5;
    G.battling = false; saveGame(this); Sound.play('town');
    this.talk(`${SP[ids[k]].name}が あいぼうに なった！\fじゅうじキーで あるける。\nBを おしながら はしれる。\fきたの くさむらには\nやせいの モンスターが いるよ。\f火は草に、草は水に、\n水は火に つよい！`);
  }
  makeWalker(key, tx, ty, dir) {
    const s = this.add.sprite(tx * 16 + 8, ty * 16 + 16, key, 0).setOrigin(0.5, 1);
    const w = { s, tx, ty, dir, moving: false, step: 0 };
    this.walkers.push(w); this.pose(w, 'stand'); return w;
  }
  pose(w, kind) {
    const f = FR[w.dir];
    w.s.setFrame(kind === 'stand' ? f[0] : f[1 + (w.walkFrame || 0) % 4]);
    w.s.setFlipX(w.dir === 'right');
    w.s.setDepth(w.s.y);
  }
  blocked(tx, ty, self) {
    if (tx < 0 || ty < 0 || tx >= this.map.width || ty >= this.map.height) return true;
    if (this.objects.getTileAt(tx, ty)) return true;
    const g = this.ground.getTileAt(tx, ty);
    if (g && this.water.has(g.index)) return true;
    return this.walkers.some(o => o !== self && ((o.tx === tx && o.ty === ty) || (o.nx === tx && o.ny === ty)));
  }
  move(w, dir, dur, done) {
    w.dir = dir;
    const nx = w.tx + D[dir][0], ny = w.ty + D[dir][1];
    if (this.blocked(nx, ny, w)) return false;
    w.moving = true; w.nx = nx; w.ny = ny; w.step++; w.half = false;
    w.walkFrame = (w.step % 2) * 2;  // 1マスで2コマ進める（偶数マス：歩き1→2、奇数マス：歩き3→4）
    this.pose(w, 'walk');
    this.tweens.add({
      targets: w.s, x: nx * 16 + 8, y: ny * 16 + 16, duration: dur,
      onUpdate: tw => { if (!w.half && tw.progress > 0.5) { w.half = true; w.walkFrame++; this.pose(w, 'walk'); } w.s.setDepth(w.s.y); },
      onComplete: () => { w.tx = nx; w.ty = ny; w.nx = w.ny = undefined; w.moving = false; this.pose(w, 'stand'); done && done(); },
    });
    return true;
  }
  tryPlayer() {
    const p = this.p, now = this.time.now;
    if (G.battling) return;
    if (this.lockDir && !input.order.includes(this.lockDir)) this.lockDir = null;
    const d = input.order[input.order.length - 1];
    if (!d || d === this.lockDir || dlg.open) { if (p.flow) { p.flow = false; this.pose(p, 'stand'); } return; }
    if (d !== p.dir && !p.flow) { p.dir = d; this.pose(p, 'stand'); p.turnAt = now; return; }
    if (now - (p.turnAt || 0) < 90) return;
    // 段差：上から下へ向かって段差に当たったら、飛び降りる（下から上へは通れない）
    if (d === 'down' && this.isLedge(p.tx, p.ty + 1) && !this.blocked(p.tx, p.ty + 2, p)) return this.jump(p);
    const ok = this.move(p, d, input.run ? 120 : 230, () => this.afterStep());
    if (ok) return;
    p.flow = false;
    const ev = this.events_[(p.tx + D[d][0]) + ',' + (p.ty + D[d][1])];
    if (ev && ev.kind === 'door') { this.lockDir = d; this.pose(p, 'stand'); this.door(ev); return; }
    if (now - (p.bumpAt || 0) > 320) {
      p.bumpAt = now; p.step++; this.pose(p, 'walk'); Sound.sfx('bump');
      this.time.delayedCall(160, () => { if (!p.moving) this.pose(p, 'stand'); });
    }
  }
  afterStep() {   // 1マス進んだ（または段差を飛び降りた）あと
    const p = this.p;
    if (++this.steps % 30 === 0) saveGame(this, true);
    const grass = this.above.getTileAt(p.tx, p.ty);
    if (grass) this.rustle(grass);
    if (this.seenByTsubaki()) { p.flow = false; this.pose(p, 'stand'); this.trainerEncounter(); return; }
    const ev = this.events_[p.tx + ',' + p.ty];
    if (ev && ev.kind === 'forest') { p.flow = false; this.pose(p, 'stand'); this.ending(); return; }
    // 背の高い草（上の層に草の先があるマス）に入ったら、一定の確率でモンスターが出る
    if (grass && Math.random() < ENCOUNTER) { p.flow = false; this.pose(p, 'stand'); this.startBattle(); return; }
    p.flow = true; this.tryPlayer();
  }
  isLedge(tx, ty) { const t = this.objects.getTileAt(tx, ty); return !!t && this.ledges.has(t.index); }
  jump(p) {   // 2マス先へ、弧を描いて飛び降りる（足元に影）
    p.moving = true; p.dir = 'down'; p.walkFrame = 1; this.pose(p, 'walk'); Sound.sfx('jump');
    const x = p.s.x, y0 = p.s.y;
    const shadow = this.add.ellipse(x, y0 - 1, 12, 4, 0x000000, 0.3).setDepth(y0 - 1);
    this.tweens.addCounter({ from: 0, to: 1, duration: 420, onUpdate: tw => {
      const t = tw.getValue();
      p.s.y = Math.round(y0 + 32 * t - 12 * Math.sin(Math.PI * t)); p.s.setDepth(y0 + 32 * t + 1);
      shadow.y = y0 + 32 * t - 1; shadow.setDepth(y0 + 32 * t);
    }, onComplete: () => {
      shadow.destroy(); p.ty += 2; p.s.y = y0 + 32; p.moving = false; this.pose(p, 'stand');
      p.flow = false; this.afterStep();
    } });
  }
  rustle(tile) {   // 草むらに入ると、草の先が揺れて葉っぱが少し舞う
    const x = tile.pixelX + 8, y = tile.pixelY + 8;
    tile.setVisible(false);
    const im = this.add.image(x, y, 'tilesF', tile.index - 1).setDepth(10001);
    this.tweens.add({ targets: im, x: { from: x - 1, to: x + 1 }, duration: 70, yoyo: true, repeat: 1,
      onComplete: () => { im.destroy(); tile.setVisible(true); } });
    for (let i = 0; i < 3; i++) {
      const leaf = this.add.rectangle(x - 4 + i * 4, y + 4, 2, 2, i % 2 ? 0x307830 : 0x58a848).setDepth(10002);
      this.tweens.add({ targets: leaf, x: leaf.x + (i - 1) * 4, y: leaf.y - 7 - (i % 2) * 3, alpha: 0, duration: 320, ease: 'Quad.easeOut', onComplete: () => leaf.destroy() });
    }
  }
  /* ---------- 森の番人ツバキ ---------- */
  placeTsubaki() {   // 勝ったあとは、道の脇（左）に立って道をあけている
    const t = this.tsubaki; if (!t) return;
    let at = G.flags.tsubaki ? { x: t.home.x - 1, y: t.home.y, dir: 'right' } : { x: t.home.x, y: t.home.y, dir: 'down' };
    if (this.p && this.p.tx === at.x && this.p.ty === at.y) at = { x: t.home.x + 2, y: t.home.y + 1, dir: 'left' };   // 主人公と重なるときは反対側へ
    t.tx = at.x; t.ty = at.y; t.dir = at.dir; t.s.setPosition(at.x * 16 + 8, at.y * 16 + 16); this.pose(t, 'stand');
  }
  seenByTsubaki() {   // 森の入口の手前（ツバキの視界）に入ったら見つかる
    const t = this.tsubaki, p = this.p;
    return t && !G.flags.tsubaki && !G.battling && p.tx >= t.home.x - 1 && p.tx <= t.home.x + 2 && p.ty >= 1 && p.ty <= t.home.y + 3;   // 3マス先まで（ツバキと「！」が画面に映っている範囲）
  }
  walk(w, dir) { return new Promise(r => { if (!this.move(w, dir, 260, () => r(true))) r(false); }); }
  async trainerEncounter(fromTalk) {
    const t = this.tsubaki, p = this.p;
    G.battling = true; input.order.length = 0; Sound.play('spotted');   // 目が合った曲（戦闘が始まるとトレーナー戦の曲に変わる）
    if (!fromTalk) {   // 目が合う：「！」が出てから、こちらへ歩いてくる
      const bx = t.s.x, by = Math.max(t.s.y - 26, this.cameras.main.scrollY + 8);   // 画面の上にはみ出さないように
      const bubble = this.add.container(bx, by).setDepth(20000);
      bubble.add(this.add.rectangle(0, 0, 10, 12, 0xffffff).setStrokeStyle(1, 0x303030));
      bubble.add(this.add.rectangle(0, -2, 2, 5, 0xe03030)); bubble.add(this.add.rectangle(0, 3, 2, 2, 0xe03030));
      bubble.setScale(0.2); this.tweens.add({ targets: bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
      await wait(750); bubble.destroy();
      for (let i = 0; i < 12; i++) {
        const dx = p.tx - t.tx, dy = p.ty - t.ty;
        if (Math.abs(dx) + Math.abs(dy) <= 1) break;
        const v = dy > 0 ? 'down' : 'up', h = dx > 0 ? 'right' : 'left';
        const order = dx === 0 ? [v] : dy === 0 ? [h] : [v, h];
        let moved = false;
        for (const dir of order) if (await this.walk(t, dir)) { moved = true; break; }
        if (!moved) break;
      }
    }
    const face = (a, b) => { const dx = b.tx - a.tx, dy = b.ty - a.ty; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); this.pose(a, 'stand'); };
    face(t, p); face(p, t);
    await dlg.show('まちなさい！\nこの さきは みどりの もり。\nわたしは もりの ばんにん ツバキ。\nもりに はいりたいなら、\nあなたと モンスターの\nちからを みせて！');
    this.startBattle({ name: 'もりの ばんにん ツバキ', short: 'ツバキ', team: TSUBAKI_TEAM() });
  }
  async afterTrainer() {   // ツバキに勝ったあと：道をあけてくれる
    const t = this.tsubaki;
    G.battling = true;
    await dlg.show('……みとめるわ。\nあなたたち、いい コンビね。\nもりへの みちを あけるわ。\nいってらっしゃい！');
    G.battling = false; saveGame(this);
  }
  async ending() {   // 森の入口：動画の締め用の「つづく」画面
    G.battling = true; input.order.length = 0; Sound.stopMusic();
    const cam = this.cameras.main, p = this.p;
    cam.fadeOut(900, 0, 0, 0); await wait(1100);
    const txt = (y, str, size) => this.add.text(120, y, str, { fontFamily: 'DotGothic16, sans-serif', fontSize: size + 'px', color: '#eef5e6', align: 'center' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(30000).setResolution(4).setAlpha(0);
    const lines = [txt(58, 'みどりの もりへ ――', 12), txt(92, 'つづく', 16)];
    const cover = this.add.rectangle(120, 80, 240, 160, 0x000000).setScrollFactor(0).setDepth(29999);
    cam.fadeIn(10, 0, 0, 0);
    Sound.play('heal');
    for (const l of lines) { this.tweens.add({ targets: l, alpha: 1, duration: 900 }); await wait(1500); }
    await wait(2200);
    for (const l of lines) this.tweens.add({ targets: l, alpha: 0, duration: 600 });
    await wait(700); lines.forEach(l => l.destroy());
    p.ty = 1; p.dir = 'down'; p.s.setPosition(p.tx * 16 + 8, p.ty * 16 + 16); this.pose(p, 'stand');
    this.tweens.add({ targets: cover, alpha: 0, duration: 600, onComplete: () => cover.destroy() });
    await wait(650); Sound.play('town');
    await dlg.show('（もりの なかは\nまだ つくっていません。\nつづきを おたのしみに！）');
    G.battling = false; saveGame(this);
  }
  door(ev) {
    if (ev.text.startsWith('じぶんの いえ')) {   // 自分の家：回復とどんぐりボールの補充
      G.party.forEach(m => { m.hp = m.maxhp; });
      const refill = G.stones < 5; G.stones = 5;
      Sound.play('heal', () => Sound.play('town')); saveGame(this);
      return this.talk('いえで ひとやすみした。\nモンスターたちが げんきに なった！' + (refill ? '\fどんぐりボールを\n5こ もらった！' : ''));
    }
    this.talk(ev.text);
  }
  interact() {
    const p = this.p; if (p.moving) return;
    const tx = p.tx + D[p.dir][0], ty = p.ty + D[p.dir][1];
    const n = this.npc;
    if (n && ((n.tx === tx && n.ty === ty) || (n.nx === tx && n.ny === ty)) && !n.moving) {
      n.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[p.dir]; this.pose(n, 'stand');
      return this.talk(n.text);
    }
    const t = this.tsubaki;
    if (t && t.tx === tx && t.ty === ty && !t.moving) {
      if (!G.flags.tsubaki) return this.trainerEncounter(true);
      t.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[p.dir]; this.pose(t, 'stand');
      return this.talk('もりの おくには みたことの ない\nモンスターが いるらしいわ。');
    }
    const ev = this.events_[tx + ',' + ty];
    if (ev) this.talk(ev.text);
  }
  talk(text) {
    if (dlg.open) return;
    input.order.length = 0;
    dlg.show(text);
  }
  wander() {
    this.time.addEvent({ delay: 1500, loop: true, callback: () => {
      const n = this.npc;
      if (dlg.open || G.battling || n.moving || Math.random() < 0.35) return;
      const dirs = ['up', 'down', 'left', 'right'], d = dirs[Math.floor(Math.random() * 4)];
      if (Math.random() < 0.3) { n.dir = d; this.pose(n, 'stand'); return; }
      const ny = n.ty + D[d][1];
      if (ny < 9 + MAP_SHIFT) { n.dir = d; this.pose(n, 'stand'); return; }   // 町の柵より北へは行かない
      this.move(n, d, 280);
    } });
  }
  startBattle(trainer) {
    G.battling = true; input.order.length = 0;
    Sound.play(trainer ? 'trainer' : 'battle');   // 出会った合図はバトル曲のイントロが兼ねる（効果音は鳴らさない）
    const cam = this.cameras.main;
    // GBA風：画面が白く2回光ってから暗転
    cam.flash(140, 255, 255, 255);
    this.time.delayedCall(260, () => cam.flash(140, 255, 255, 255));
    this.time.delayedCall(520, () => cam.fadeOut(260, 0, 0, 0));
    this.time.delayedCall(800, () => {
      const wild = trainer ? null : makeMon(WILD[Math.floor(Math.random() * WILD.length)], 2 + Math.floor(Math.random() * 3));
      this.scene.pause();
      this.scene.launch('battle', { wild, trainer });
    });
  }
  afterBattle(result, trainer) {
    if (trainer) { if (result === 'win') G.flags.tsubaki = true; this.placeTsubaki(); }   // 暗いうちにツバキを定位置へ
    const cam = this.cameras.main;
    if (result === 'lose') {   // 全滅：家の前で目を覚ます
      G.party.forEach(m => { m.hp = m.maxhp; });
      const p = this.p; p.tx = this.spawn.x; p.ty = this.spawn.y; p.dir = 'down';
      p.s.setPosition(p.tx * 16 + 8, p.ty * 16 + 16); this.pose(p, 'stand');
    }
    cam.fadeIn(300, 0, 0, 0);
    G.battling = false; Sound.play('town'); saveGame(this);
    if (trainer && result === 'win') this.time.delayedCall(350, () => this.afterTrainer());
    if (result === 'lose') this.time.delayedCall(350, () => this.talk('……きがつくと いえの まえに いた。\nモンスターたちは げんきに なっている。'));
  }
  update() { if (!this.p.moving) this.tryPlayer(); }
}

/* ---------- バトルのシーン（GBA第3世代の画面構成） ---------- */
const $ = id => document.getElementById(id);
const hud = {
  show(on) { $('bhud').hidden = !on; $('wrap').classList.toggle('battle', on); },   // 戦闘中は下に帯を敷く
  set(el, m, isMe) {
    el.querySelector('.n').textContent = m.name;
    el.querySelector('.lv').textContent = 'Lv' + m.lv;
    const r = Math.max(0, m.hp / m.maxhp), bar = el.querySelector('.hp u');
    bar.style.width = (r * 100) + '%';
    bar.style.background = r > .5 ? '#58d080' : r > .2 ? '#f8c828' : '#e84848';
    if (isMe) {
      el.querySelector('.hpnum').textContent = `${m.hp}/ ${m.maxhp}`;
      el.querySelector('.xp u').style.width = Math.min(100, m.exp / toNext(m) * 100) + '%';
    }
  },
};

class Battle extends Phaser.Scene {
  constructor() { super('battle'); }
  preload() {
    for (const id in SP) {
      this.load.image(SP[id].front, `assets/battle/${SP[id].front}.png`);
      this.load.image(SP[id].back, `assets/battle/${SP[id].back}.png`);
    }
    this.load.spritesheet('tsubakiB', 'assets/tsubaki.png', { frameWidth: 24, frameHeight: 24 });
  }
  create(data) {
    const g = this.add.graphics();
    [[0, 0xd8f0f8], [16, 0xc8e8f8], [32, 0xb8e0f0]].forEach(([y, c]) => g.fillStyle(c).fillRect(0, y, 240, 16));
    g.fillStyle(0xb0e090).fillRect(0, 48, 240, 112); g.fillStyle(0x98d078).fillRect(0, 48, 240, 2);
    const plate = (cx, cy, w, h) => {
      g.fillStyle(0x78b860).fillEllipse(cx, cy, w, h);
      g.fillStyle(0x90d070).fillEllipse(cx, cy - 1, w - 8, h - 5);
      g.fillStyle(0xa0d880).fillEllipse(cx - 6, cy - 2, w - 40, h - 12);
    };
    plate(180, 58, 100, 24);   // 相手の足場
    this.add.rectangle(120, 133.5, 240, 53, 0x3a4458).setDepth(50);   // ルビサファと同じく、下は左右いっぱいの帯（フィールドは見せない）。窓はこの中に重ねる
    plate(58, 108, 116, 28);   // 自分の足場（下の窓に隠れすぎないよう少し上に）
    // 戦闘が始まった瞬間から、下の帯の中に空のメッセージ窓を出しておく（ルビサファと同じ。相手が入ってくる間も黒くならない）
    $('wrap').classList.add('battle'); dlgText.textContent = ''; dlgEl.classList.remove('prompt', 'info', 'done'); dlgEl.hidden = false;
    dlgEl.classList.remove('fadein'); void dlgEl.offsetWidth; dlgEl.classList.add('fadein');   // 画面が明るくなるのに合わせて窓もふわっと出る
    this.trainer = data.trainer || null; this.foeIdx = 0;
    this.lastMove = new Map();   // 戦闘ごとに作り直す：戦闘が終わったらカーソルは最初の技に戻る
    this.foe = this.trainer ? this.trainer.team[0] : data.wild; this.foe.stage = { atk: 0, def: 0 };
    this.me = G.party.find(m => m.hp > 0); G.party.forEach(m => { m.stage = { atk: 0, def: 0 }; });
    // 絵の中身（透明部分を除いた範囲）を足場の中心に合わせて置く
    this.placeFoe();
    this.foeHome = { x: this.foeS.x, y: this.foeS.y };
    if (this.trainer) {   // トレーナー戦：まずトレーナー本人が左から入ってくる（モンスターはあとで出す）
      this.foeS.setAlpha(0);
      this.trS = this.add.sprite(-30, 64, 'tsubakiB', 0).setOrigin(0.5, 1).setScale(2);
    } else this.foeS.x = -64;                 // 左から滑り込む
    this.meS = null;
    this.cameras.main.fadeIn(250, 0, 0, 0);
    this.run();
  }
  placeFoe() {   // 絵の中身（透明部分を除いた範囲）を足場の中心に合わせて置く
    if (this.foeS) this.foeS.destroy();
    const fs = SP[this.foe.id], box = fs.fbox;
    this.foeS = this.add.image(Math.round(180 - (box[0] + box[2]) / 2), 62 - box[3], fs.front).setOrigin(0, 0);
  }
  async sendFoe() {   // トレーナーが次のモンスターを出す
    this.foe.stage = { atk: 0, def: 0 };
    this.placeFoe(); this.foeS.setAlpha(0).setScale(0.3);
    const x = this.foeS.x, y = this.foeS.y, w = this.foeS.width, h = this.foeS.height;
    this.foeS.setPosition(x + w * 0.35, y + h * 0.7);
    const said = dlg.show(`${this.trainer.short}は ${this.foe.name}を くりだした！`);   // メッセージと同時に出てくる
    await wait(250); await this.tween({ targets: this.foeS, alpha: 1, scale: 1, x, y, duration: 260, ease: 'Back.easeOut' });
    this.upd(); await said;
  }
  putMe() {
    if (this.meS) this.meS.destroy();
    const s = SP[this.me.id];
    this.meS = this.add.image(Math.round(58 - (s.bbox[0] + s.bbox[2]) / 2), 116 - s.bbox[3], s.back).setOrigin(0, 0);
    this.meS.setAlpha(0); this.tweens.add({ targets: this.meS, alpha: 1, duration: 200 });
  }
  upd() { hud.set($('ehud'), this.foe, false); hud.set($('phud'), this.me, true); }
  tween(cfg) { return new Promise(r => this.tweens.add({ ...cfg, onComplete: r })); }
  async hit(sprite) {   // 点滅しながら揺れる
    const x = sprite.x;
    for (let i = 0; i < 3; i++) {
      sprite.setAlpha(0.2); sprite.x = x + 3; await wait(70);
      sprite.setAlpha(1); sprite.x = x - 3; await wait(70);
    }
    sprite.x = x;
  }
  who(m) { return m === this.me ? m.name : (this.trainer ? 'あいての ' : 'やせいの ') + m.name; }
  async doMove(a, d, id) {
    const mv = MV[id];
    await dlg.show(`${this.who(a)}の ${mv.name}！`);
    if (Math.random() * 100 >= mv.acc) return dlg.show('しかし こうげきは はずれた！');
    if (mv.pow === 0) {
      if (mv.eff === 'defUp') {
        if (a.stage.def >= 3) return dlg.show('しかし なにも おこらない！');
        a.stage.def++; Sound.sfx('stat'); return dlg.show(`${this.who(a)}の\nぼうぎょが あがった！`);
      }
      if (d.stage.atk <= -3) return dlg.show('しかし なにも おこらない！');
      d.stage.atk--; Sound.sfx('statdown'); return dlg.show(`${this.who(d)}の\nこうげきが さがった！`);
    }
    const e = eff(mv.type, SP[d.id].type), stab = mv.type === SP[a.id].type ? 1.5 : 1, crit = Math.random() < 1 / 16;
    let dmg = Math.floor(((2 * a.lv / 5 + 2) * mv.pow * (a.atk * mult(a.stage.atk)) / (d.def * mult(d.stage.def)) / 50 + 2) * e * stab * (.85 + Math.random() * .15) * (crit ? 1.5 : 1));
    dmg = Math.max(1, dmg);
    Sound.sfx(e > 1 ? 'super' : e < 1 ? 'weak' : 'hit');
    await this.hit(d === this.foe ? this.foeS : this.meS);
    d.hp = Math.max(0, d.hp - dmg); this.upd(); await wait(500);
    if (crit) await dlg.show('きゅうしょに あたった！');
    if (e > 1) await dlg.show('こうかは ばつぐんだ！'); else if (e < 1) await dlg.show('こうかは いまひとつの ようだ…');
  }
  foeMove() {
    const ms = this.foe.moves, dmg = ms.filter(id => MV[id].pow > 0);
    const pool = dmg.length && Math.random() < .78 ? dmg : ms;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  async gainExp(m, g) {
    m.exp += g; this.upd(); await wait(300);
    while (m.exp >= toNext(m)) {
      m.exp -= toNext(m); const old = m.maxhp; m.lv++; calc(m); m.hp += m.maxhp - old; this.upd();
      Sound.sfx('levelup'); await dlg.show(`${m.name}は レベル${m.lv}に あがった！`);
      const nl = SP[m.id].learn.find(l => l[0] === m.lv);
      if (nl && !m.moves.includes(nl[1])) { if (m.moves.length >= 4) m.moves.shift(); m.moves.push(nl[1]); await dlg.show(`${m.name}は ${MV[nl[1]].name}を おぼえた！`); }
    }
    this.upd();
  }
  async faint(sprite) { Sound.sfx('faint'); await this.tween({ targets: sprite, y: sprite.y + 24, alpha: 0, duration: 350 }); }
  async turn(myMove) {   // myMove が null のときは相手だけが動く
    const fm = this.foeMove();
    const order = !myMove ? ['foe'] : (this.me.spd > this.foe.spd || (this.me.spd === this.foe.spd && Math.random() < .5)) ? ['me', 'foe'] : ['foe', 'me'];
    for (const w of order) {
      if (w === 'me') await this.doMove(this.me, this.foe, myMove); else await this.doMove(this.foe, this.me, fm);
      if (this.foe.hp <= 0) {
        await this.faint(this.foeS); if (!this.trainer) Sound.play('win'); await dlg.show(`${this.who(this.foe)}は たおれた！`);
        const g = Math.floor(SP[this.foe.id].exp * this.foe.lv / 7 * (this.trainer ? 1.5 : 1));   // トレーナーのモンスターは経験値が多い
        await dlg.show(`${this.me.name}は\n${g} けいけんちを もらった！`); await this.gainExp(this.me, g);
        if (this.trainer && ++this.foeIdx < this.trainer.team.length) {   // まだ控えがいる
          this.foe = this.trainer.team[this.foeIdx]; await this.sendFoe(); return null;
        }
        if (this.trainer) {   // 全員たおした：ファンファーレとともにトレーナーが戻ってくる
          Sound.play('trainerwin');
          await this.tween({ targets: this.trS, x: 180, duration: 500 });
          await dlg.show(`${this.trainer.name}との\nしょうぶに かった！`);
          await dlg.show('ツバキ「……つよいのね。\nもりが あなたを えらんだ りゆう、\nすこし わかった きがする。」');
        }
        return 'win';
      }
      if (this.me.hp <= 0) {
        await this.faint(this.meS); await dlg.show(`${this.me.name}は たおれた！`);
        if (!G.party.some(m => m.hp > 0)) { await dlg.show('たたかえる モンスターが いない…'); await dlg.show('めのまえが まっくらに なった！'); return 'lose'; }
        let k; do { k = await this.pickParty('つぎは だれを\nだす？', false); } while (k < 0 || G.party[k].hp <= 0);
        this.me = G.party[k]; this.me.stage = { atk: 0, def: 0 }; this.upd(); await dlg.show(`いけっ！ ${this.me.name}！`); this.putMe();
        return null;
      }
    }
    return null;
  }
  async pickParty(prompt, canCancel = true) {
    dlg.hold(prompt);
    const k = await menu.show(G.party.map(m => `${m.name} Lv${m.lv}  ${m.hp}/${m.maxhp}`), 1);
    dlg.clear();
    return canCancel ? k : Math.max(0, k);
  }
  async throwStone() {
    G.stones--; await dlg.show('どんぐりボールを なげた！');
    const gem = this.add.graphics();   // どんぐりボール：茶色の帽子（網目もよう）＋つやのある丸い実＋小さな軸（このゲームのオリジナル）
    gem.fillStyle(0x3a2414).fillCircle(0, 2, 7);                       // 実の輪郭
    gem.fillStyle(0xc8864a).fillCircle(0, 2, 6);                       // 実
    gem.fillStyle(0xe8b878).fillRect(-4, 0, 2, 4).fillRect(-3, -1, 2, 1);   // 実のつや
    gem.fillStyle(0x3a2414).fillRect(-8, -5, 16, 6).fillRect(-7, -6, 14, 1);   // 帽子の輪郭
    gem.fillStyle(0x7a4a28).fillRect(-7, -5, 14, 5);                   // 帽子
    gem.fillStyle(0x5a3418);
    for (let x = -6; x <= 5; x += 2) gem.fillRect(x, -4 + (x & 2 ? 0 : 2), 1, 1);   // 帽子の網目
    gem.fillStyle(0x3a2414).fillRect(-1, -9, 2, 3);                   // 軸
    gem.setPosition(40, 100); Sound.sfx('throw');
    await new Promise(r => this.tweens.addCounter({ from: 0, to: 1, duration: 650, onUpdate: tw => {   // 山なりに飛ぶ（横は一定の速さ、高さは放物線）。くるくる回る
      const t = tw.getValue();
      gem.setPosition(40 + 140 * t, 100 - 60 * t - 55 * Math.sin(Math.PI * t)); gem.angle = 540 * t;
    }, onComplete: r }));
    gem.angle = 0;
    await this.tween({ targets: this.foeS, scale: 0.1, alpha: 0, duration: 200 });
    await this.tween({ targets: gem, y: 49, duration: 200, ease: 'Bounce.easeOut' });   // 相手の足場の上に落ちる（自分のステータス欄に隠れない高さ）
    const chance = (1 - 2 / 3 * this.foe.hp / this.foe.maxhp) * .55 + .12, ok = Math.random() < chance;
    const shakes = ok ? 3 : 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < shakes; i++) { await wait(350); Sound.sfx('shake'); await this.tween({ targets: gem, angle: 18, duration: 90, yoyo: true }); await this.tween({ targets: gem, angle: -18, duration: 90, yoyo: true }); }
    await wait(300);
    if (ok) {
      Sound.play('win'); await dlg.show(`やった！ ${this.foe.name}を つかまえた！`);
      if (G.party.length < 6) { this.foe.stage = { atk: 0, def: 0 }; G.party.push(this.foe); await dlg.show(`${this.foe.name}が なかまに くわわった！`); }
      else await dlg.show('なかまが いっぱいなので\nにがしてあげた。');
      return true;
    }
    gem.destroy(); this.foeS.setScale(1); await this.tween({ targets: this.foeS, alpha: 1, duration: 150 });
    await dlg.show('ああっ！ ボールから\nでてきてしまった！');
    return false;
  }
  async run() {
    // ルビサファ風の登場：影（暗い色）のまま一定の速さで左から入り、定位置で本来の色に戻る
    const tgt = this.trainer ? this.trS : this.foeS;
    if (!this.trainer) {
      this.foeS.setTint(0x282838);
      await this.tween({ targets: this.foeS, x: this.foeHome.x, duration: 1500, ease: 'Linear' });
      await wait(150);
      await new Promise(r => this.tweens.addCounter({ from: 0, to: 1, duration: 350, onUpdate: tw => {
        const t = tw.getValue(), ch = v => Math.round(v + (255 - v) * t);
        tgt.setTint((ch(0x28) << 16) | (ch(0x28) << 8) | ch(0x38));
      }, onComplete: r }));
      this.foeS.clearTint();
    }
    if (this.trainer) {   // トレーナー戦の始まり：影のまま入ってきて色が戻り、名乗ってから下がる → モンスターを出す
      this.foeS.clearTint(); this.trS.setTint(0x282838);
      await this.tween({ targets: this.trS, x: 180, duration: 1200, ease: 'Linear' });
      this.trS.clearTint(); await wait(200);
      await dlg.show(`${this.trainer.name}が\nしょうぶを しかけてきた！`);
      await this.tween({ targets: this.trS, x: 290, duration: 450, ease: 'Quad.easeIn' });
      hud.show(true); $('phud').style.visibility = 'hidden'; $('ehud').style.visibility = 'hidden';
      await this.sendFoe(); $('ehud').style.visibility = 'visible'; this.upd();
    } else {
      hud.show(true); $('phud').style.visibility = 'hidden'; this.upd();
      await dlg.show(`あっ！ やせいの ${this.foe.name}が\nとびだしてきた！`);
    }
    await dlg.show(`いけっ！ ${this.me.name}！`);
    this.putMe(); $('phud').style.visibility = 'visible'; this.upd(); await wait(250);
    let result = null, cmd = 0;
    while (!result) {
      dlg.hold(`${this.me.name}は\nどうする？`);
      cmd = await menu.show(['たたかう', 'バッグ', 'なかま', 'にげる'], 2, cmd);
      if (cmd < 0) { cmd = 0; continue; }
      if (cmd === 0) {
        // ルビサファと同じく、技の一覧は左の大きな窓、右の小さな窓に選んでいる技のタイプといりょく
        const info = i => { const mv = MV[this.me.moves[i]]; dlg.hold(`${mv.type}\nいりょく ${mv.pow || '―'}`); dlgEl.classList.add('info'); };
        const k = await menu.show(this.me.moves.map(id => MV[id].name), 2, Math.max(0, this.me.moves.indexOf(this.lastMove.get(this.me))), 'moves', info);   // この戦闘の中で前に選んだ技にカーソル（モンスターごと）
        dlg.clear();
        if (k < 0) continue;
        this.lastMove.set(this.me, this.me.moves[k]);
        result = await this.turn(this.me.moves[k]);
      } else if (cmd === 1) {
        dlg.hold('なにを\nつかう？');
        const k = await menu.show([`どんぐりボール ×${G.stones}`], 1);
        dlg.clear();
        if (k < 0) continue;
        if (this.trainer) { await dlg.show('ひとの モンスターは とれない！'); continue; }
        if (G.stones <= 0) { await dlg.show('どんぐりボールが もう ない！\nいえで もらってこよう。'); continue; }
        if (await this.throwStone()) { result = 'caught'; break; }
        result = await this.turn(null);
      } else if (cmd === 2) {
        const k = await this.pickParty('だれと\nいれかえる？');
        if (k < 0) continue;
        if (G.party[k] === this.me) { await dlg.show('もう たたかっている！'); continue; }
        if (G.party[k].hp <= 0) { await dlg.show('ひんしで たたかえない！'); continue; }
        await dlg.show(`もどれ、${this.me.name}！`);
        this.me = G.party[k]; this.me.stage = { atk: 0, def: 0 }; this.upd(); this.putMe();
        await dlg.show(`いけっ！ ${this.me.name}！`);
        result = await this.turn(null);
      } else {
        dlg.clear();
        if (this.trainer) { await dlg.show('しょうぶの さいちゅうに\nせなかは みせられない！'); continue; }
        if (Math.random() < .5 + .5 * this.me.spd / (this.me.spd + this.foe.spd)) { Sound.sfx('run'); await dlg.show('うまく にげきれた！'); result = 'run'; break; }
        await dlg.show('にげられなかった！');
        result = await this.turn(null);
      }
    }
    this.cameras.main.fadeOut(300, 0, 0, 0);
    await wait(320);
    hud.show(false); dlg.clear();
    this.scene.stop();
    const town = this.scene.get('town');
    this.scene.resume('town'); town.afterBattle(result, !!this.trainer);
  }
}

new Phaser.Game({
  type: Phaser.AUTO, parent: 'screen', width: 240, height: 160,
  pixelArt: true, roundPixels: true, backgroundColor: '#000000',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Town, Battle],
});

window.__mm = { G, town: () => scene };
   // 動作確認用（ブラウザの開発者ツールから状態を見る）
const muteBtn = document.getElementById('muteBtn');
const showMute = () => { muteBtn.textContent = Sound.muted ? '♪ 音 オフ' : '♪ 音 オン'; };
muteBtn.addEventListener('click', () => { Sound.init(); Sound.setMuted(!Sound.muted); showMute(); muteBtn.blur(); });
showMute();

const wrap = document.getElementById('wrap');
new ResizeObserver(() => { wrap.style.fontSize = (wrap.clientWidth * 0.04) + 'px'; }).observe(wrap);
}

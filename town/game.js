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

/* ---------- メッセージ窓（HTMLで重ねて文字をくっきり） ---------- */
const dlgEl = document.getElementById('dlg'), dlgText = document.getElementById('dlgText');
const dlg = {
  open: false, pages: [], page: 0, typing: null, resolve: null,
  show(text) {
    const lines = text.split('\n');
    this.pages = [];
    for (let i = 0; i < lines.length; i += 2) this.pages.push(lines.slice(i, i + 2).join('\n'));
    this.page = 0; this.open = true; dlgEl.hidden = false;
    this.type();
    return new Promise(r => (this.resolve = r));
  },
  type() {
    const full = this.pages[this.page]; let n = 0;
    dlgEl.classList.remove('done');
    clearInterval(this.typing);
    this.typing = setInterval(() => {
      n++; dlgText.textContent = full.slice(0, n);
      if (n >= full.length) { clearInterval(this.typing); this.typing = null; dlgEl.classList.add('done'); }
    }, 28);
  },
  advance() {
    if (this.typing) { clearInterval(this.typing); this.typing = null; dlgText.textContent = this.pages[this.page]; dlgEl.classList.add('done'); return; }
    if (++this.page < this.pages.length) return this.type();
    this.open = false; dlgEl.hidden = true;
    const r = this.resolve; this.resolve = null; r && r();
  },
};

let scene = null;
function pressA() { if (dlg.open) dlg.advance(); else if (scene) scene.interact(); }

document.addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (DIRS[k]) { e.preventDefault(); if (!e.repeat) press(DIRS[k], true); return; }
  if (k === 'z' || k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) pressA(); return; }
  if (k === 'x' || k === 'Shift') { input.run = true; if (dlg.open && !e.repeat) dlg.advance(); }
});
document.addEventListener('keyup', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (DIRS[k]) press(DIRS[k], false);
  if (k === 'x' || k === 'Shift') input.run = false;
});
window.addEventListener('blur', () => { input.order.length = 0; input.run = false; });
document.querySelectorAll('[data-d]').forEach(b => {
  const d = b.dataset.d;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(d, true); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => press(d, false)));
});
document.getElementById('aBtn').addEventListener('pointerdown', e => { e.preventDefault(); pressA(); });
const bBtn = document.getElementById('bBtn');
bBtn.addEventListener('pointerdown', e => { e.preventDefault(); input.run = true; if (dlg.open) dlg.advance(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => bBtn.addEventListener(ev, () => (input.run = false)));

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
    this.water = new Set(JSON.parse(water || '[]'));
    this.animPairs = JSON.parse(anim || '[]');
    this.animFrame = 0;
    this.time.addEvent({ delay: 520, loop: true, callback: () => {
      for (const [a, b] of this.animPairs) this.animFrame ? this.ground.replaceByIndex(b, a) : this.ground.replaceByIndex(a, b);
      this.animFrame ^= 1;
    } });

    this.events_ = {}; let spawn = { x: 6, y: 13 }, npcAt = null, npcText = '';
    for (const o of map.getObjectLayer('events').objects) {
      const tx = Math.round(o.x / 16), ty = Math.round(o.y / 16);
      if (o.name === 'player') spawn = { x: tx, y: ty };
      else if (o.name === 'npc') { npcAt = { x: tx, y: ty }; npcText = prop(o, 'text') || ''; }
      else this.events_[tx + ',' + ty] = { kind: o.name, text: prop(o, 'text') || '' };
    }
    this.walkers = [];
    this.p = this.makeWalker('player', spawn.x, spawn.y, 'down');
    if (npcAt) { this.npc = this.makeWalker('npc', npcAt.x, npcAt.y, 'left'); this.npc.text = npcText; this.wander(); }

    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.p.s, true, 1, 1, 0, 4);
    cam.setRoundPixels(true);
    cam.fadeIn(400, 0, 0, 0);
    document.getElementById('loading').hidden = true;
    this.time.delayedCall(450, () => this.talk('ミドリバタウンに ついた！\nじゅうじキーで あるける。\nBを おしながら あるくと はしれるよ。\nかんばんや ポストの まえで Aを おしてみよう。'));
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
    if (this.lockDir && !input.order.includes(this.lockDir)) this.lockDir = null;
    const d = input.order[input.order.length - 1];
    if (!d || d === this.lockDir || dlg.open) { if (p.flow) { p.flow = false; this.pose(p, 'stand'); } return; }
    if (d !== p.dir && !p.flow) { p.dir = d; this.pose(p, 'stand'); p.turnAt = now; return; }
    if (now - (p.turnAt || 0) < 90) return;
    const ok = this.move(p, d, input.run ? 120 : 230, () => { p.flow = true; this.tryPlayer(); });
    if (ok) return;
    p.flow = false;
    const ev = this.events_[(p.tx + D[d][0]) + ',' + (p.ty + D[d][1])];
    if (ev && ev.kind === 'door') { this.lockDir = d; this.pose(p, 'stand'); this.talk(ev.text); return; }
    if (now - (p.bumpAt || 0) > 320) {
      p.bumpAt = now; p.step++; this.pose(p, 'walk');
      this.time.delayedCall(160, () => { if (!p.moving) this.pose(p, 'stand'); });
    }
  }
  interact() {
    const p = this.p; if (p.moving) return;
    const tx = p.tx + D[p.dir][0], ty = p.ty + D[p.dir][1];
    const n = this.npc;
    if (n && ((n.tx === tx && n.ty === ty) || (n.nx === tx && n.ny === ty)) && !n.moving) {
      n.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[p.dir]; this.pose(n, 'stand');
      return this.talk(n.text);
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
      if (dlg.open || n.moving || Math.random() < 0.35) return;
      const dirs = ['up', 'down', 'left', 'right'], d = dirs[Math.floor(Math.random() * 4)];
      if (Math.random() < 0.3) { n.dir = d; this.pose(n, 'stand'); return; }
      const ny = n.ty + D[d][1];
      if (ny < 9) { n.dir = d; this.pose(n, 'stand'); return; }
      this.move(n, d, 280);
    } });
  }
  update() { if (!this.p.moving) this.tryPlayer(); }
}

new Phaser.Game({
  type: Phaser.AUTO, parent: 'screen', width: 240, height: 160,
  pixelArt: true, roundPixels: true, backgroundColor: '#000000',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Town],
});

const wrap = document.getElementById('wrap');
new ResizeObserver(() => { wrap.style.fontSize = (wrap.clientWidth * 0.04) + 'px'; }).observe(wrap);
}

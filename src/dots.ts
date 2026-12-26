import { DAY, esc, fmtDate, fmtTime, lower, type Loose, type Names, type Plays } from './data';
import { Fluid } from './fluid';
import { COIL, MOON, RECORD, SEA, STAR, TUNNEL, type Frame, type World } from './world';

interface Tag { ink: Fluid; id: number; born: number }
const MAX = 3, LIFE = 4.2;

/** Names the dots: a few drift by with their song and date, and pointing at any dot names that one. */
export class Dots {
  private pool: Tag[] = []; private hover: Tag; private next = 0; private lastPick = 0; private busy = false;
  private mx = -1; private my = -1; private moved = -9; private fresh = false; private boxes: DOMRect[] = []; private found = 0; private frame!: Frame; private now = 0;
  constructor(root: HTMLElement, private p: Plays, private n: Names, private F: Loose, private world: World, still: boolean) {
    root.innerHTML = '<svg></svg><p class="dot ruler"></p>'; const svg = root.querySelector('svg')!, ruler = root.querySelector<HTMLElement>('p')!;
    const make = (cls: string): Tag => ({ ink: new Fluid(svg, root, ruler, cls, still), id: -1, born: -9 });
    for (let i = 0; i < MAX; i++) this.pool.push(make('drift'));
    this.hover = make('hover');
    addEventListener('pointermove', e => {
      const ui = (e.target as HTMLElement).closest('button,a,.panel,#player,.guess');
      this.mx = ui ? -1 : e.clientX; this.my = e.clientY; this.moved = performance.now() / 1000; this.fresh = true;
    });
    addEventListener('pointerdown', e => { // a tap on a phone does what pointing does with a mouse
      if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button,a,.panel,#player,.guess')) return;
      this.mx = e.clientX; this.my = e.clientY; this.moved = performance.now() / 1000; this.fresh = true;
    });
    document.addEventListener('pointerleave', () => { this.mx = -1; });
  }
  /** In the 26 February scene each ring is one real play of one song, so its dots carry that play. */
  text(id: number, form: number) {
    let t: string, a: string, when: string;
    if (form === COIL) { const L = this.F.loop, h = L.times[id % L.times.length], m = Math.floor(h * 60 + 1e-6); t = this.F.song.longnight.t; a = this.F.song.longnight.a; when = `26 February 2022, ${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
    else { const s = this.n.songs[this.p.song[id]!]!, k = this.p.start[id]!; t = s[0]; a = this.n.artists[s[1]]!; when = `${fmtDate(k)}, ${fmtTime(k)}`; }
    return `<b>${esc(t)}</b>${esc(a)}<br>${when}`;
  }
  private drop(t: Tag) { t.id = -1; t.ink.hide(); }
  private set(t: Tag, id: number, form: number, f: Frame, now: number) { const q = this.world.place(id, f, now); if (!q) return; t.id = id; t.born = now; t.ink.to(this.text(id, form), q.x, q.y); }
  clear() { for (const t of [...this.pool, this.hover]) this.drop(t); }

  update(f: Frame, now: number, dt: number, quiet: boolean, avoid: () => Element[]) {
    const L = f.m > 0.5 ? f.B : f.A, W = innerWidth, H = innerHeight, all = [...this.pool, this.hover]; this.frame = f; this.now = now;
    if (quiet) { this.clear(); for (const t of all) t.ink.step(dt, null); return; }
    // Pointing. The label stays with its dot while the pointer is close, then flows to the next one.
    const held = this.hover.id >= 0 ? this.world.place(this.hover.id, f, now) : null, gap = held && this.mx >= 0 ? Math.hypot(held.x - this.mx, held.y - this.my) : 1e9;
    if (this.mx >= 0 && now - this.moved < 0.4 && this.fresh && !this.busy && gap > 9 && now - this.lastPick > 0.07) {
      this.lastPick = now; this.fresh = false; this.busy = true;
      this.world.pick(this.mx, this.my).then(id => {
        this.busy = false; if (this.mx < 0) return;
        if (id >= 0) { this.found = this.now; if (id !== this.hover.id) this.set(this.hover, id, L.form, this.frame, this.now); }
      }, () => { this.busy = false; });
    }
    if (gap < 30) this.found = now;
    // Crossing a gap between dots does not dismiss the label. Resting in empty space does.
    if (this.hover.id >= 0 && (this.mx < 0 || (now - this.found > 0.7 && now - this.moved < 2 && gap > 60))) this.drop(this.hover);
    // Drifting names: when one has been read, or its dot is leaving, it flows to another dot nearby.
    if (now > this.next) {
      this.next = now + 0.4; this.boxes = avoid().map(e => e.getBoundingClientRect());
      const t = f.m < 0.02 || f.m > 0.98 ? this.pool.slice(0, W < 760 ? 1 : MAX).find(t => t.id < 0 ? !t.ink.busy || now - t.born > 1 : now - t.born > LIFE) : undefined;
      if (t) { const id = this.find(f, L.form, now, W, H, t); if (id >= 0) this.set(t, id, L.form, f, now); else if (t.id >= 0 && now - t.born > LIFE + 2) this.drop(t); }
    }
    for (const t of all) {
      const h = t === this.hover; let q = t.id < 0 ? null : this.world.place(t.id, f, now);
      if (t.id >= 0 && (!q || q.x < 14 || q.x > W - 14 || q.y < (h ? 14 : 100) || q.y > H - (h ? 14 : 50) || (!h && (q.a < 0.03 || this.hits(q.x, q.y, t.ink.w, W))))) {
        const id = h || !q || f.m > 0.02 && f.m < 0.98 ? -1 : this.find(f, L.form, now, W, H, t);
        if (id >= 0) { this.set(t, id, L.form, f, now); q = this.world.place(id, f, now); } else { this.drop(t); q = null; }
      }
      t.ink.step(dt, q);
    }
  }
  private hits(x: number, y: number, w: number, W: number) {
    if (W < 760) { const l = Math.max(10, Math.min(W - w - 10, x - w / 2)); return this.boxes.some(b => l + w > b.left && l < b.right && y + 104 > b.top && y - 10 < b.bottom); }
    const l = x > W - w - 50 ? x - w - 30 : x - 12, r = l + w + 42;
    return this.boxes.some(b => r > b.left - 16 && l < b.right + 16 && y + 40 > b.top - 16 && y - 40 < b.bottom + 16);
  }
  private find(f: Frame, form: number, now: number, W: number, H: number, from: Tag) {
    const here = from.id >= 0 ? this.world.place(from.id, f, now) : null;
    const L = f.m > 0.5 ? f.B : f.A, lo = lower(this.p.start, Math.max(0, L.win[0]) * DAY), hi = lower(this.p.start, L.win[1] * DAY);
    let best = -1, score = -1;
    for (let i = 0; i < 700; i++) {
      const id = lo + Math.floor(Math.random() * (hi - lo));
      if (form === MOON && this.p.start[id]! % DAY >= 5 * 3600) continue;
      if (form === COIL && id % this.F.loop.n >= f.count) continue;
      const q = this.world.place(id, f, now); if (!q || q.a < 0.08 || q.x < 40 || q.x > W - 40 || q.y < 130 || q.y > H - 90) continue;
      // Flying through a tunnel or over the sea, nearby dots leave the screen before anyone can read them.
      if ((form === TUNNEL || form === SEA) && (q.d < 22 || q.d > 70)) continue;
      if (this.hits(q.x, q.y, 220, W) || this.pool.some(t => { if (t.id < 0 || t === from) return false; const o = this.world.place(t.id, f, now); return !!o && Math.abs(o.y - q.y) < 100 && Math.abs(o.x - q.x) < 330; })) continue;
      // Stay on this side of the text: the label should never flow across a paragraph.
      if (here && [0.2, 0.4, 0.6, 0.8].some(k => this.hits(here.x + (q.x - here.x) * k, here.y + (q.y - here.y) * k, 220, W))) continue;
      const far = here ? Math.hypot(q.x - here.x, q.y - here.y) : 0; if (here && (far < 90 || id === from.id)) continue;
      const s = (q.a * Math.min(q.px, 12) * (form === STAR || form === RECORD ? 1 : 0.6 + 0.4 * Math.random()) + Math.random() * 0.3) / (1 + far / 260);
      if (s > score) { score = s; best = id; }
    }
    return best;
  }
}

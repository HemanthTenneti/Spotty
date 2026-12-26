/** A label made of liquid: an outline of springs around the text, joined by a neck to a bead on its dot. */
const N = 44, PAD = 30, SVG = 'http://www.w3.org/2000/svg';
interface P { x: number; y: number; vx: number; vy: number }

/** Point k of N around a rounded box, clockwise from the top left, spaced evenly along its edge. */
function edge(k: number, x: number, y: number, w: number, h: number, out: { x: number; y: number }) {
  const r = Math.min(16, w / 2, h / 2), a = w - 2 * r, b = h - 2 * r, q = Math.PI * r / 2, len = 2 * (a + b) + 4 * q; let s = k / N * len;
  const arc = (cx: number, cy: number, from: number) => { const t = from + (r ? s / r : 0); out.x = cx + Math.cos(t) * r; out.y = cy + Math.sin(t) * r; };
  if (s < a) { out.x = x + r + s; out.y = y; return; } s -= a;
  if (s < q) return arc(x + w - r, y + r, -Math.PI / 2); s -= q;
  if (s < b) { out.x = x + w; out.y = y + r + s; return; } s -= b;
  if (s < q) return arc(x + w - r, y + h - r, 0); s -= q;
  if (s < a) { out.x = x + w - r - s; out.y = y + h; return; } s -= a;
  if (s < q) return arc(x + r, y + h - r, Math.PI / 2); s -= q;
  if (s < b) { out.x = x; out.y = y + h - r - s; return; } s -= b;
  arc(x + r, y + r, Math.PI);
}

export class Fluid {
  w = 0; h = 0; left = false; shown = false;
  private pts: P[] = Array.from({ length: N }, () => ({ x: 0, y: 0, vx: 0, vy: 0 })); private head: P = { x: 0, y: 0, vx: 0, vy: 0 }; private tail: P = { x: 0, y: 0, vx: 0, vy: 0 };
  private body = document.createElementNS(SVG, 'path'); private bead = document.createElementNS(SVG, 'path'); private neck = document.createElementNS(SVG, 'path'); private drop = document.createElementNS(SVG, 'path'); private text = document.createElement('p'); private g = document.createElementNS(SVG, 'g');
  private x = 0; private y = 0; private fade = 0; private next = ''; private swap = 0; private tmp = { x: 0, y: 0 }; private lean = { x: 0, y: 0 };
  constructor(svg: SVGElement, private root: HTMLElement, private ruler: HTMLElement, cls: string, private still: boolean) {
    this.g.setAttribute('class', `fluid ${cls}`); this.g.append(this.body, this.neck, this.drop, this.bead); svg.append(this.g); this.text.className = `dot ${cls}`; root.append(this.text);
    this.g.style.opacity = this.text.style.opacity = '0';
  }
  /** Point the label at a dot. From hidden it wells up out of the dot; otherwise it flows across from where it is. */
  to(html: string, x: number, y: number) {
    this.ruler.innerHTML = html; const w = this.ruler.offsetWidth, h = this.ruler.offsetHeight;
    if (this.fade < 0.02) { for (const p of [...this.pts, this.head, this.tail]) { p.x = x; p.y = y; p.vx = p.vy = 0; } this.left = false; this.text.innerHTML = html; this.next = ''; this.swap = 0; }
    else { if (!this.next) this.swap = 0.14; this.next = html; const d = Math.hypot(x - this.x, y - this.y) || 1; this.lean = { x: (x - this.x) / d, y: (y - this.y) / d }; }
    this.w = w; this.h = h; this.x = x; this.y = y; this.shown = true;
  }
  hide() { this.shown = false; }
  get busy() { return this.shown || this.fade > 0.01; }
  /** Ink still on screen after hide() can be picked up again by to(). */
  step(dt: number, at: { x: number; y: number } | null) {
    if (!this.busy) return;
    if (at) { // ride along with the dot, so the springs only deal with changes of dot
      const dx = at.x - this.x, dy = at.y - this.y; this.x = at.x; this.y = at.y;
      for (const p of this.pts) { p.x += dx; p.y += dy; } this.head.x += dx; this.head.y += dy; this.tail.x += dx; this.tail.y += dy;
    }
    const roomR = innerWidth - this.x - this.w - PAD, roomL = this.x - this.w - PAD; // change sides only when this side runs out
    if (!this.left && roomR < 10 && roomL > 10) this.left = true; else if (this.left && roomL < 10) this.left = false;
    const slim = innerWidth < 760; // no room beside the dot on a phone, so the label hangs below it
    const bx = slim ? Math.max(10, Math.min(innerWidth - this.w - 10, this.x - this.w / 2)) : this.left ? this.x - PAD - this.w : this.x + PAD, by = slim ? this.y + 24 : this.y - this.h / 2, open = this.shown;
    const cx = bx + this.w / 2, cy = by + this.h / 2; this.cx = cx; this.cy = cy; const R = Math.hypot(this.w, this.h) / 2 || 1, n = this.still ? 1 : Math.max(1, Math.ceil(dt / 0.006)), s = Math.min(dt, 0.05) / n, t = this.tmp;
    const pull = (p: P, x: number, y: number, k: number, z: number) => { if (this.still) { p.x = x; p.y = y; return; } const c = 2 * z * Math.sqrt(k); p.vx += ((x - p.x) * k - p.vx * c) * s; p.vy += ((y - p.y) * k - p.vy * c) * s; p.x += p.vx * s; p.y += p.vy * s; };
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < N; k++) {
        if (open) edge(k, bx, by, this.w, this.h, t); else { t.x = this.x; t.y = this.y; }
        // The side facing the new dot sets off first and the far side is dragged after it.
        const f = open ? ((t.x - cx) * this.lean.x + (t.y - cy) * this.lean.y) / R : 0;
        pull(this.pts[k]!, t.x, t.y, 120 + 62 * f, 0.74);
      }
      pull(this.head, this.x, this.y, 260, 0.82); pull(this.tail, this.head.x, this.head.y, 150, 0.95);
    }
    this.fade += ((open ? 1 : 0) - this.fade) * (1 - Math.exp(-dt * (open ? 14 : 9)));
    if (this.next && (this.swap -= dt) <= 0) { this.text.innerHTML = this.next; this.next = ''; }
    this.draw(open);
  }
  private draw(open: boolean) {
    const P = this.pts, f = (v: number) => v.toFixed(1); let d = '', mx = 0, my = 0, near = 0, nd = 1e9;
    for (let k = 0; k < N; k++) { // closed Catmull-Rom curve
      const a = P[(k + N - 1) % N]!, b = P[k]!, c = P[(k + 1) % N]!, e = P[(k + 2) % N]!; mx += b.x / N; my += b.y / N;
      if (!k) d = `M${f(b.x)} ${f(b.y)}`; d += `C${f(b.x + (c.x - a.x) / 6)} ${f(b.y + (c.y - a.y) / 6)} ${f(c.x - (e.x - b.x) / 6)} ${f(c.y - (e.y - b.y) / 6)} ${f(c.x)} ${f(c.y)}`;
      const q = Math.hypot(b.x - this.head.x, b.y - this.head.y); if (q < nd) { nd = q; near = k; }
    }
    // Neck: wide where it leaves the label, thin at the bead, thinner the further it is stretched.
    const h = this.head, a = P[(near + N - 4) % N]!, b = P[(near + 4) % N]!, thin = Math.max(1.5, 4.5 - nd / 60), ux = (mx - h.x), uy = (my - h.y), ul = Math.hypot(ux, uy) || 1, nx = -uy / ul * thin, ny = ux / ul * thin, qx = (a.x + b.x) / 2 * 0.45 + h.x * 0.55, qy = (a.y + b.y) / 2 * 0.45 + h.y * 0.55;
    const side = (a.x - h.x) * nx + (a.y - h.y) * ny > 0 ? 1 : -1, ox = nx * side, oy = ny * side;
    this.neck.setAttribute('d', `M${f(a.x)} ${f(a.y)}Q${f(qx + ox)} ${f(qy + oy)} ${f(h.x + ox)} ${f(h.y + oy)}L${f(h.x - ox)} ${f(h.y - oy)}Q${f(qx - ox)} ${f(qy - oy)} ${f(b.x)} ${f(b.y)}Z`);
    this.body.setAttribute('d', d + 'Z');
    // Bead: a drop around the dot that stretches as it travels, poured from the same liquid as the label.
    const T = this.tail, l0 = Math.hypot(T.x - h.x, T.y - h.y), l = Math.min(l0, 30), r = 9, r2 = r - l * 0.2, th = Math.atan2(T.y - h.y, T.x - h.x), ex = h.x + Math.cos(th) * l, ey = h.y + Math.sin(th) * l, al = l > r ? Math.acos((r - r2) / l) : Math.PI / 2;
    const pt = (x: number, y: number, R: number, g: number) => `${f(x + Math.cos(g) * R)} ${f(y + Math.sin(g) * R)}`, ring = (R: number) => `M${pt(h.x, h.y, R, 0)}A${R} ${R} 0 1 1 ${pt(h.x, h.y, R, Math.PI)}A${R} ${R} 0 1 1 ${pt(h.x, h.y, R, 0)}Z`;
    this.drop.setAttribute('d', l > r ? `M${pt(h.x, h.y, r, th + al)}A${r} ${r} 0 1 1 ${pt(h.x, h.y, r, th - al)}L${pt(ex, ey, r2, th - al)}A${f(r2)} ${f(r2)} 0 0 1 ${pt(ex, ey, r2, th + al)}Z` : ring(r));
    this.bead.setAttribute('d', ring(4.5));
    let w0 = 1e9, w1 = -1e9; for (const p of P) { w0 = Math.min(w0, p.x); w1 = Math.max(w1, p.x); }
    const fit = this.w ? Math.min(1, (w1 - w0) / this.w) : 1, off = Math.hypot(mx - this.cx, my - this.cy);
    const show = this.next || !open ? 0 : Math.max(0, Math.min(1, (fit - 0.72) / 0.24)) * Math.max(0, 1 - off / 90);
    this.ink += (show - this.ink) * (this.still ? 1 : show > this.ink ? 0.16 : 0.34);
    this.g.style.opacity = this.fade.toFixed(3); this.text.style.opacity = (this.ink * this.fade).toFixed(3);
    this.text.style.transform = `translate(${f(mx)}px,${f(my)}px) translate(-50%,-50%) scale(${(0.9 + 0.1 * fit).toFixed(3)})`;
  }
  private ink = 0; private cx = 0; private cy = 0;
}

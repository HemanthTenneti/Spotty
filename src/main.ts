import '@fontsource-variable/anybody/standard.css';
import '@fontsource-variable/instrument-sans';
import './style.css';
import * as THREE from 'three';
import { esc, load } from './data';
import { World, R1, type Frame } from './world';
import { chapters } from './story';
import { Archive } from './archive';
import { Ambience } from './sound';
import { Music } from './music';
import { Dots } from './dots';
import { card, gsap, smoothScroll, type Card } from './motion';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

async function start() {
  const { plays, names, facts, archive } = await load();
  const ch = chapters(facts, names), story = $('#story');
  story.innerHTML = ch.map(c => `<section id="${c.id}" class="${c.look.ink}" style="--bg:${c.look.bg};--hot:${c.look.b}">${c.html}</section>`).join('');
  const world = new World($<HTMLCanvasElement>('#world'), plays, names, facts, still);
  const arc = new Archive($('#archive'), plays, names, facts, archive, world), amb = new Ambience();
  const secs = ch.map(c => document.getElementById(c.id)!), nav = $('#years');
  nav.innerHTML = ch.map((c, i) => c.nav ? `<button type="button" data-go="${i}">${c.nav}</button>` : '').join('');

  // ---------- beats ----------
  // Each beat is a stretch of scroll. Its text moves to a fixed layer, so it holds still while the world moves.
  await document.fonts.ready; // headlines are split by line, so the fonts must be in first
  interface Beat { spot: HTMLElement; sec: number; cue?: string; card?: Card; words: number; top: number; end: number; guess: HTMLElement | null }
  const beats: Beat[] = secs.flatMap((s, sec) => [...s.querySelectorAll<HTMLElement>(':scope > .beat, :scope > .scrub')].map(spot => {
    const copy = spot.firstElementChild as HTMLElement, guess = copy.querySelector<HTMLElement>('.guess');
    const b: Beat = { spot, sec, cue: spot.dataset.cue ?? copy.querySelector<HTMLElement>('[data-play]')?.dataset.play, words: copy.textContent!.trim().split(/\s+/).length, top: 0, end: 0, guess };
    if (!still && (copy.children.length || spot.id === 'scrub')) {
      const el = document.createElement('div'); el.className = `card c-${ch[sec]!.id} ${ch[sec]!.look.ink} ${spot.id === 'scrub' ? '' : spot.className}`; el.style.cssText = s.style.cssText;
      el.append(copy); $('#screen').append(el); b.card = card(el, ch[sec]!.id);
      el.addEventListener('focusin', () => { if (!el.classList.contains('on')) go((b.top + b.end) / 2 - innerHeight / 2); });
    }
    return b;
  }));
  /** The song for a beat: its own, or the last one before it. */
  const songAt = (i: number) => { while (i > 0 && beats[i]!.cue === undefined) i--; return beats[i]?.cue ?? ''; };

  let tops: number[] = [], ends: number[] = [];
  const measure = () => { tops = secs.map(s => s.offsetTop); ends = secs.map(s => s.offsetTop + s.offsetHeight); for (const b of beats) { b.top = tops[b.sec]! + b.spot.offsetTop; b.end = b.top + b.spot.offsetHeight; } world.resize(); };
  const smoother = still ? null : smoothScroll(), content = $('#smooth-content');
  const go = (to: number) => { if (smoother) smoother.scrollTo(to, true); else scrollTo(0, to); };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(story);

  // ---------- film mode ----------
  // Each beat stays up long enough to read. The camera eases between those speeds and never stops.
  const jump = (to: number) => { if (smoother) smoother.scrollTop(to); else scrollTo(0, to); };
  let film = false, filmY = 0, speed = 0, held = 0; const filmBtn = $('#film');
  const pace = (b: Beat) => b.spot.id === 'scrub' ? 13 : b.guess ? 8 : b.card || still ? Math.max(3.6, Math.min(7.5, 2 + b.words * 0.13)) : 2.5;
  const setFilm = (v: boolean) => { if (film && !v) jump(filmY); film = v; filmY = scrollY; speed = 0; filmBtn.textContent = v ? 'Pause film' : 'Play as film'; filmBtn.setAttribute('aria-pressed', String(v)); };
  filmBtn.onclick = () => { if (!film && !muted) setMusic(true); if (!film && scrollY >= tops.at(-1)! - 4) jump(0); setFilm(!film); };
  for (const e of ['wheel', 'touchmove']) addEventListener(e, () => film && setFilm(false), { passive: true });
  addEventListener('keydown', e => { if (film && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Escape'].includes(e.key)) setFilm(false); });
  nav.onclick = e => { const i = (e.target as HTMLElement).dataset.go; if (i) { setFilm(false); go(tops[+i]!); } };

  // ---------- music ----------
  // Off until a press. Songs come from Spotify. The generated ambience fills in when no song is playing.
  const sb = $('#sound'), songs = new Map(names.songs.map(s => [s[2], s[0]])), music = new Music($('#player'), id => songs.get(id) ?? ''); let muted = false, beat = -1;
  const setMusic = (v: boolean) => {
    music.on = v; sb.textContent = v ? 'Music on' : 'Music off'; sb.setAttribute('aria-pressed', String(v)); document.querySelectorAll<HTMLElement>('[data-music]').forEach(b => { b.hidden = v; });
    void amb.set(v); if (v) music.cue(songAt(Math.max(0, beat)), 0); else music.stop();
  };
  sb.onclick = () => { muted = music.on; setMusic(!music.on); };
  document.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-play],[data-close],[data-music]'); if (!b) return;
    if ('music' in b.dataset) { muted = false; setMusic(true); return; }
    if ('close' in b.dataset) { muted = true; setMusic(false); return; }
    const id = b.dataset.play!; if (/^[A-Za-z0-9]{22}$/.test(id)) music.cue(id, 0);
  });

  // ---------- guesses ----------
  const answer = (g: HTMLElement, b?: HTMLButtonElement) => {
    if (g.dataset.done) return; g.dataset.done = '1';
    g.querySelectorAll<HTMLButtonElement>('button').forEach(x => { x.setAttribute('aria-disabled', 'true'); if (x.dataset.i === g.dataset.right) x.classList.add('right'); });
    b?.classList.add('chosen'); const r = g.querySelector<HTMLElement>('.reveal')!; r.hidden = false;
    if (b) r.insertAdjacentHTML('afterbegin', b.dataset.i === g.dataset.right ? 'You got it. ' : 'Nope. ');
  };
  document.querySelectorAll<HTMLElement>('.guess').forEach(g => g.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (b) answer(g, b); }));

  // ---------- the record ----------
  const tip = $('#tip'), labels = $('#labels'), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), hit = new THREE.Vector3(), mouse = new THREE.Vector2();
  const marks = ([['midnight', 0, 1], ['6 am', -1, 0], ['noon', 0, -1], ['6 pm', 1, 0]] as const).map(([t, x, z]) => { const s = document.createElement('span'); s.textContent = t; labels.append(s); return { s, v: new THREE.Vector3(x, 0, z).multiplyScalar(R1 + 2) }; });
  let picked: ReturnType<Archive['pick']> = null, open = false, pointed = -1e9, turn = 0, rate = 0;
  /** Turn a point on the record. By -world.spin it goes back to where the clock says it is. */
  const turned = (x: number, z: number, by: number): [number, number] => [x * Math.cos(by) - z * Math.sin(by), z * Math.cos(by) + x * Math.sin(by)];
  const point = (e: PointerEvent) => {
    picked = null;
    if (open && !(e.target as HTMLElement).closest('.panel,#bar,#years,#player')) {
      mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mouse, world.cam);
      if (ray.ray.intersectPlane(plane, hit)) picked = arc.pick(...turned(hit.x, hit.z, -world.spin));
      if (picked) pointed = performance.now();
    }
    tip.className = picked ? 'on' : ''; document.body.style.cursor = picked ? 'crosshair' : '';
    if (picked) { tip.innerHTML = picked.html; tip.style.transform = `translate(${Math.min(e.clientX + 16, Math.max(8, innerWidth - 300))}px,${Math.min(e.clientY + 16, innerHeight - 100)}px)`; }
  };
  addEventListener('pointermove', point); addEventListener('pointerdown', point);
  addEventListener('click', e => { if (picked && !(e.target as HTMLElement).closest('.panel,button,a')) arc.day(picked.day); });

  const dots = new Dots($('#dots'), plays, names, facts, world, still), seen = { q: [] as Element[] };

  // ---------- frame ----------
  const scrub = $('#scrub'), clock = $('#clock'), tally = $('#tally'), tallyw = $('#tallyw'), times: number[] = facts.loop.times;
  const v = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  let y = 0, last = performance.now(), cur = -1, shown = -1, paper = '';
  const loopAt = ch.findIndex(c => c.id === 'loop'), shuf = ch.findIndex(c => c.id === 'shuffle'), arch = ch.length - 1;
  /** A tall screen is narrow, so open the lens until each scene fits across it. */
  const wide = (fov: number, i: number) => innerWidth >= 760 ? fov : Math.atan(Math.tan(fov * Math.PI / 360) * Math.max(1, Math.min(i >= arch - 1 ? 2.6 : 1.45, (i >= arch - 1 ? 0.9 : 0.68) * innerHeight / innerWidth))) * 360 / Math.PI;
  function tick() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (film) {
      const mid = filmY + innerHeight / 2, b = beats.find(b => mid < b.end) ?? beats.at(-1)!;
      speed += ((b.end - b.top) / pace(b) - speed) * (1 - Math.exp(-dt * 2.5)); filmY += speed * dt; if (still || filmY > tops[arch]! - innerHeight) jump(filmY); if (filmY >= tops[arch]!) setFilm(false);
    }
    // Follow the smoothed page, so the camera and the text always move together.
    // Film mode leaves the page where it is until the archive has to slide in, which keeps the bar and player rock steady.
    y = film ? filmY : smoother ? -Number(gsap.getProperty(content, 'y')) : scrollY;
    const vh = innerHeight, c = y + vh / 2, bandAt = (i: number) => Math.min(vh * 0.75, (ends[i + 1]! - tops[i + 1]!) * 0.42);
    const pr = (i: number) => Math.max(0, Math.min(1, (c - tops[i]!) / (ends[i]! - tops[i]!)));
    let i = 0; while (i < arch && c >= ends[i]!) i++;
    let a = i, b = i, m = 0;
    const up = i < arch ? bandAt(i) : 0, dn = i > 0 ? bandAt(i - 1) : 0;
    if (i < arch && c > ends[i]! - up) { b = i + 1; m = (c - ends[i]! + up) / (2 * up); }
    else if (i > 0 && c < tops[i]! + dn) { a = i - 1; m = (c - tops[i]! + dn) / (2 * dn); }
    m = smooth(m);
    let n = beats.findIndex(b => c < b.end); if (n < 0) n = beats.length;
    const B = beats[n], pad = vh * 0.07, live = B && (n === 0 || c > B.top + pad) && c < B.end - pad ? n : -1;
    beats.forEach((b, j) => { if (j !== live) b.card?.leave(); }); if (live >= 0) beats[live]!.card?.enter();
    if (n !== beat) { beat = n; held = 0; seen.q = [...document.querySelectorAll('#screen .card')].length && B?.card ? [...B.card.el.querySelectorAll('.copy, .clock, .tally')] : []; if (music.on && B) music.cue(songAt(n)); }
    held += dt; if (film && B?.guess && held > 3.6) answer(B.guess);
    const [pa, la, f0 = 58] = ch[a]!.cam(pr(a)), [pb, lb, f1 = 58] = ch[b]!.cam(pr(b)), fa = wide(f0, a), fb = wide(f1, b);
    const st = tops[loopAt]! + scrub.offsetTop, sp = Math.max(0, Math.min(1, (y - st) / (scrub.offsetHeight - vh)));
    const hour = times[0]! + (times.at(-1)! - times[0]!) * sp; let count = 0; while (count < times.length && times[count]! <= hour + 1e-6) count++;
    if (count !== shown) { shown = count; tally.textContent = String(count); tallyw.textContent = count === 1 ? 'play' : 'plays'; }
    const hm = Math.floor(hour * 60 + 1e-6), ct = `${String(hm / 60 | 0).padStart(2, '0')}:${String(hm % 60).padStart(2, '0')}`; if (clock.textContent !== ct) clock.textContent = ct;
    // In the archive the record turns once every 45 seconds. It waits while a groove is being pointed at,
    // and scrolling back unwinds it, because the chapter before talks about where midnight is.
    const there = a === arch ? 1 : b === arch ? m : 0, rest = now - pointed < 2500;
    if (there < 1) rate = 0; else rate += ((rest || still ? 0 : Math.PI * 2 / 45) - rate) * (1 - Math.exp(-dt * (rest ? 9 : 1.2)));
    if (there === 1) turn = (turn + rate * dt + Math.PI) % (Math.PI * 2) - Math.PI; world.spin = turn * there;
    if (picked && !rest) { picked = null; tip.className = ''; document.body.style.cursor = ''; }
    const f: Frame = { A: ch[a]!.look, B: ch[b]!.look, m, pos: v(pa).lerp(v(pb), m), look: v(la).lerp(v(lb), m), fov: fa + (fb - fa) * m, count, q: smooth((pr(shuf) - 0.12) / 0.5) };
    if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) Object.assign(window, { __site: { world, f, now: now / 1000, dots, music, beats } }); // for the checks
    world.draw(f, now / 1000, dt); dots.update(f, now / 1000, dt, i === arch || still && film, () => [...seen.q, ...document.querySelectorAll('#player.on')]);
    // Text shading, labels and the top bar take the exact colour behind them, including halfway through a scene change.
    const g = world.bg, page = `rgb(${[g.r, g.g, g.b].map(x => Math.round(x * 255)).join(' ')})`; if (page !== paper) { paper = page; document.documentElement.style.setProperty('--page', page); }
    const k = m > 0.5 ? b : a;
    if (k !== cur) {
      cur = k; const L = ch[k]!; open = k === arch; document.body.className = `${L.look.ink}${open ? ' end' : ''}`; dots.clear(); labels.className = k >= arch - 1 ? 'on' : ''; if (!open) { tip.className = ''; picked = null; document.body.style.cursor = ''; world.select(null); }
      let n = k; while (n && !ch[n]!.nav) n--; nav.querySelectorAll<HTMLElement>('button').forEach(x => x.dataset.go === String(n) ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
    }
    amb.chapter(cur, ch[cur]!.root, ch[cur]!.chord, ch[cur]!.cutoff, music.playing ? 0 : ch[cur]!.level);
    if (k >= arch - 1) for (const { s, v: p } of marks) { const [x, z] = turned(p.x, p.z, world.spin), q = new THREE.Vector3(x, 0, z).project(world.cam); s.style.transform = `translate(${(q.x + 1) / 2 * innerWidth}px,${(1 - q.y) / 2 * vh}px) translate(-50%,-50%)`; }
  }
  gsap.ticker.add(tick);
}
start().catch(e => { console.error(e); $('#story').innerHTML = `<p id="loading" role="alert">The data files are missing. In the site folder, run “npm run data”, then reload.</p>`; });

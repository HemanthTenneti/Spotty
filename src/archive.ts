import { DAY, EPOCH, at, esc, fmtDate, fmtTime, lower, num, type Loose, type Names, type Plays } from './data';
import { DAYS, R0, R1, type World } from './world';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const TABS = ['Find', 'Days', 'Playlists', 'Searches', 'Never played', 'Podcasts', 'Spotify’s notes'] as const;

export class Archive {
  private body!: HTMLElement; private tab = 0;
  private bySong: number[][]; private byArtist: number[][]; private sel = -1;
  constructor(private root: HTMLElement, private p: Plays, private n: Names, private F: Loose, private A: Loose, private world: World) {
    this.bySong = n.songs.map(() => []); this.byArtist = n.artists.map(() => []);
    for (let i = 0; i < p.n; i++) { const s = p.song[i]!; this.bySong[s]!.push(i); this.byArtist[n.songs[s]![1]]!.push(i); }
    root.innerHTML = `<div class="panel"><h2>Find any play</h2><p>Point at the record or search. Click a groove to open that day.</p>
      <div class="tabs" role="tablist" aria-label="Archive">${TABS.map((t, i) => !this.has(i) ? '' : `<button role="tab" type="button" id="tab${i}" aria-controls="tabpanel" data-tab="${i}">${t}</button>`).join('')}</div>
      <div id="tabpanel" role="tabpanel" tabindex="0"></div></div>`;
    this.body = root.querySelector('#tabpanel')!;
    root.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.tab) this.show(+d.tab); else if (d.song) this.song(+d.song); else if (d.artist) this.artist(+d.artist); else if (d.day) this.day(+d.day); else if ('clear' in d) this.show(0);
    });
    root.querySelector('[role=tablist]')!.addEventListener('keydown', e => {
      const k = (e as KeyboardEvent).key, m = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0; if (!m) return;
      e.preventDefault(); let to = this.tab; do to = (to + m + TABS.length) % TABS.length; while (!this.has(to)); this.show(to); root.querySelector<HTMLElement>(`#tab${this.tab}`)!.focus();
    });
    this.show(0);
  }
  /** The shared copy has no playlists or searches. */
  private has(i: number) { return i === 2 ? !!this.A.playlists : i === 3 ? !!this.A.searches : true; }
  private mark(i: number) { this.tab = i; this.root.querySelectorAll<HTMLElement>('[role=tab]').forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; }); this.body.setAttribute('aria-labelledby', `tab${i}`); this.body.scrollTop = 0; }
  private set(h: string) { this.body.innerHTML = h; }
  show(i: number) {
    this.mark(i); this.world.select(null); this.sel = -1; const A = this.A;
    if (i === 0) {
      this.set(`<label class="field">Song or artist<input id="q" type="search" autocomplete="off" placeholder="TOOL, Kiss Land"></label><div id="hits"></div>`);
      const q = this.body.querySelector<HTMLInputElement>('#q')!, hits = this.body.querySelector<HTMLElement>('#hits')!;
      const run = () => {
        const s = norm(q.value.trim());
        const ar = this.n.artists.map((a, k) => k).filter(k => s ? norm(this.n.artists[k]!).includes(s) : k < 6).slice(0, 6);
        const so = this.n.songs.map((_, k) => k).filter(k => s && norm(this.n.songs[k]![0]).includes(s)).sort((a, b) => this.bySong[b]!.length - this.bySong[a]!.length).slice(0, 30);
        hits.innerHTML = (ar.length ? `<h3>Artists</h3><ul>${ar.map(k => `<li><button type="button" data-artist="${k}">${esc(this.n.artists[k])}<small>${num(Math.round(this.hours(this.byArtist[k]!)))} h</small></button></li>`).join('')}</ul>` : '')
          + (so.length ? `<h3>Songs</h3><ul>${so.map(k => this.songRow(k)).join('')}</ul>` : '') || `<p>Nothing by that name in your history.</p>`;
      };
      q.addEventListener('input', run); run();
    } else if (i === 1) this.day(lower(this.p.start, 0) >= 0 ? 1787 : 0);
    else if (i === 2) this.set(A.playlists.map((p: Loose) => `<details><summary>${esc(p.name)}<small>${p.items.length}</small></summary><ul class="plain">${p.items.map((t: string[]) => `<li>${esc(t[0])}<small>${esc(t[1])}${t[2] ? `, added ${esc(t[2])}` : ''}</small></li>`).join('')}</ul></details>`).join(''));
    else if (i === 3) this.set(`<p>${this.F.search.raw} searches on file, or ${A.searches.length} once the half-typed ones are joined up.</p><ul class="plain">${[...A.searches].reverse().map((s: string[]) => `<li>${esc(s[1])}<small>${esc(s[0])}</small></li>`).join('')}</ul>`);
    else if (i === 4) this.set(`<p>${this.F.saved.never} of your ${num(this.F.saved.rows)} saved songs have never played for 30 seconds under that name.</p><ul class="plain">${A.never.map((s: string[]) => `<li>${esc(s[0])}<small>${esc(s[1])}</small></li>`).join('')}</ul>`);
    else if (i === 5) this.set(`<p>${this.F.podHours} hours of podcasts in seven years.</p><ul class="plain">${A.podcasts.map((s: Loose[]) => `<li>${esc(s[1])}<small>${esc(s[0])}, ${s[2]} min</small></li>`).join('')}</ul>`);
    else {
      const w = A.wrapped;
      this.set(`<h3>Your taste, in Spotify’s words</h3><p>${esc(A.taste.musicalIdentity)}</p><p>${esc(A.taste.contentRhythms)}</p>
        <h3>Wrapped 2025</h3><ul class="plain">${[['Minutes', num(w.totalNumListeningMinutes)], ['Days with music', w.totalNumListeningDays], ['Artists discovered', w.numArtistsDiscovered], ['Party tracks', `${Math.round(w.percentPartyTracks)}%`], ['Love tracks', `${Math.round(w.percentLoveTracks)}%`], ['Angry tracks', `${Math.round(w.percentAngryTracks)}%`], ['Chill tracks', `${Math.round(w.percentChillTracks)}%`]].map(([a, b]) => `<li>${a}<small>${b}</small></li>`).join('')}</ul>
        <h3>Sound Capsule 2026</h3>${A.capsule.map((c: Loose) => `<details><summary>${esc(c.date)}<small>${num(c.minutes)} min</small></summary><p>${esc(c.artists.join(', '))}</p><p>${esc(c.tracks.join(', '))}</p></details>`).join('')}
        <h3>How artists see you</h3>${Object.entries(A.marquee as Record<string, string[]>).sort((a, b) => a[1].length - b[1].length).map(([k, v]) => `<details><summary>${esc(k)}<small>${num(v.length)}</small></summary><p>${esc(v.join(', '))}</p></details>`).join('')}
        ${this.F.spotify.followers === undefined ? '' : `<p>You follow ${this.F.spotify.following} people and ${this.F.spotify.followers} follow you.</p>`}`);
    }
  }
  private hours(ix: number[]) { let s = 0; for (const i of ix) s += this.p.dur[i]!; return s / 3.6e6; }
  private songRow(k: number) { const s = this.n.songs[k]!; return `<li><button type="button" data-song="${k}">${esc(s[0])}<small>${esc(this.n.artists[s[1]])}, ${num(this.bySong[k]!.length)}</small></button></li>`; }
  private stats(ix: number[]) {
    const { start } = this.p, days = new Map<number, number>(), yr = new Array(8).fill(0);
    for (const i of ix) { const d = Math.floor(start[i]! / DAY); days.set(d, (days.get(d) ?? 0) + 1); yr[at(start[i]!).getUTCFullYear() - 2019] += this.p.dur[i]! / 3.6e6; }
    const [bd, bc] = [...days].sort((a, b) => b[1] - a[1])[0]!, mx = Math.max(...yr, 0.001);
    return `<dl><div><dt>Plays, including skips</dt><dd>${num(ix.length)}</dd></div><div><dt>Hours</dt><dd>${this.hours(ix).toFixed(1)}</dd></div><div><dt>First</dt><dd>${fmtDate(start[ix[0]!]!)}</dd></div><div><dt>Latest</dt><dd>${fmtDate(start[ix.at(-1)!]!)}</dd></div></dl>
      <button type="button" class="link" data-day="${bd}">Busiest day: ${fmtDate(bd * DAY)}, ${bc} plays</button>
      <ol class="bars" aria-label="Hours by year">${yr.map((h, i) => `<li><i style="transform:scaleY(${h / mx})"></i><b>${h >= 10 ? Math.round(h) : h ? h.toFixed(1) : 0}</b><span>${2019 + i}</span></li>`).join('')}</ol>`;
  }
  song(k: number) {
    const s = this.n.songs[k]!, ix = this.bySong[k]!; this.mark(0); this.world.select(ix);
    this.set(`<button type="button" class="link" data-clear>Back to search</button><h3 class="name">${esc(s[0])}</h3><p><button type="button" class="link" data-artist="${s[1]}">${esc(this.n.artists[s[1]])}</button>${s[3] ? ', in your library' : ''}</p>${s[4] ? '' : `<button class="play" type="button" data-play="${esc(s[2])}" data-title="${esc(s[0])}"><span aria-hidden="true"></span>Play</button>`}${this.stats(ix)}`);
  }
  artist(k: number) {
    const ix = this.byArtist[k]!; this.mark(0); this.world.select(ix);
    const so = [...new Set(ix.map(i => this.p.song[i]!))].sort((a, b) => this.bySong[b]!.length - this.bySong[a]!.length);
    this.set(`<button type="button" class="link" data-clear>Back to search</button><h3 class="name">${esc(this.n.artists[k])}</h3>${this.stats(ix)}<h3>Songs</h3><ul>${so.map(x => this.songRow(x)).join('')}</ul>`);
  }
  day(d: number) {
    d = Math.max(0, Math.min(DAYS - 1, d)); this.mark(1);
    const { start, dur, song } = this.p, a = lower(start, d * DAY), b = lower(start, (d + 1) * DAY), ix = Array.from({ length: b - a }, (_, i) => a + i);
    this.sel = d; this.world.select(ix);
    const iso = at(d * DAY).toISOString().slice(0, 10), last = new Date(EPOCH + (DAYS - 1) * DAY * 1000).toISOString().slice(0, 10);
    this.set(`<label class="field">Day<input id="date" type="date" min="2019-04-06" max="${last}" value="${iso}"></label><p class="step"><button type="button" class="link" data-day="${d - 1}">Day before</button><button type="button" class="link" data-day="${d + 1}">Day after</button></p>
      <p>${ix.length ? `${num(ix.length)} plays, ${this.hours(ix).toFixed(1)} hours.` : 'Nothing played on this day.'}</p><ul>${ix.map(i => { const s = this.n.songs[song[i]!]!; return `<li><button type="button" data-song="${song[i]}">${esc(s[0])}<small>${fmtTime(start[i]!)}, ${esc(this.n.artists[s[1]])}, ${Math.floor(dur[i]! / 60000)}:${String(Math.floor(dur[i]! / 1000) % 60).padStart(2, '0')}</small></button></li>`; }).join('')}</ul>`);
    this.body.querySelector<HTMLInputElement>('#date')!.addEventListener('change', e => { const v = (e.target as HTMLInputElement).valueAsNumber; if (!Number.isNaN(v)) this.day(Math.floor((v - EPOCH) / 864e5)); });
  }
  /** Record position to the nearest play on that groove. */
  pick(x: number, z: number): { day: number; html: string } | null {
    const r = Math.hypot(x, z); if (r < R0 || r > R1 + 0.1) return null;
    const d = Math.min(DAYS - 1, Math.floor((r - R0) / (R1 - R0) * DAYS)), h = ((Math.atan2(-x, z) / (Math.PI * 2)) % 1 + 1) % 1, sec = (d + h) * DAY, { start, song } = this.p;
    let i = lower(start, sec); if (i && (i >= start.length || sec - start[i - 1]! < start[i]! - sec)) i--;
    if (Math.abs(start[i]! - sec) > 2700) return { day: d, html: `<b>${fmtDate(d * DAY)}</b>Silent around ${fmtTime(sec)}` };
    const s = this.n.songs[song[i]!]!; return { day: Math.floor(start[i]! / DAY), html: `<b>${esc(s[0])}</b>${esc(this.n.artists[s[1]])}<br>${fmtDate(start[i]!)}, ${fmtTime(start[i]!)}` };
  }
}

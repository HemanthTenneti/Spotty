export interface Plays { n: number; start: Uint32Array; dur: Uint32Array; song: Uint16Array; flag: Uint8Array }
export type Song = [title: string, artist: number, id: string, saved: 0 | 1, podcast: 0 | 1];
export interface Names { artists: string[]; songs: Song[] }
/* eslint-disable-next-line */
export type Loose = any;

export const EPOCH = Date.UTC(2019, 3, 6);
export const DAY = 86400;

const get = async (f: string) => {
  const r = await fetch(`/data/${f}`);
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  return r;
};

export async function load() {
  const [bin, names, facts, archive] = await Promise.all([
    get('plays.bin').then(r => r.arrayBuffer()),
    get('names.json').then(r => r.json() as Promise<Names>),
    get('facts.json').then(r => r.json() as Promise<Loose>),
    get('archive.json').then(r => r.json() as Promise<Loose>),
  ]);
  const n = new DataView(bin).getUint32(0, true);
  const plays: Plays = {
    n,
    start: new Uint32Array(bin, 4, n),
    dur: new Uint32Array(bin, 4 + 4 * n, n),
    song: new Uint16Array(bin, 4 + 8 * n, n),
    flag: new Uint8Array(bin, 4 + 10 * n, n),
  };
  return { plays, names, facts, archive };
}

/** Times are stored as India-time seconds since 6 April 2019, so read them back as UTC. */
export const at = (sec: number) => new Date(EPOCH + sec * 1000);
export const fmtDate = (sec: number) => at(sec).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const fmtTime = (sec: number) => at(sec).toISOString().slice(11, 16);
export const num = (n: number) => n.toLocaleString('en-US');
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** First index whose start is >= sec. */
export function lower(a: Uint32Array, sec: number) {
  let lo = 0, hi = a.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m]! < sec) lo = m + 1; else hi = m; }
  return lo;
}

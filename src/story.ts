import { COIL, DAYS, DUST, GALAXY, MOON, RECORD, SEA, SEA0, SHUFFLE, STAR, SZ, TUNNEL, TZ, type Look } from './world';
import { esc, num, type Loose, type Names } from './data';

type V = [number, number, number];
export interface Chapter { id: string; nav: string; look: Look; cam: (u: number) => [V, V, number?]; html: string; root: number; chord: number[]; cutoff: number; level: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const tz = (d: number) => -d * TZ, sz = (d: number) => -(d - SEA0) * SZ;

/** On a phone the text sits below the scene, so nothing needs to move aside for it. */
const narrow = () => innerWidth < 760;
/** Smooth path through [progress, value] stops. Used to keep the subject opposite the text. */
const path = (u: number, s: [number, number][]) => { if (narrow()) return 0; for (let i = 1; i < s.length; i++) if (u < s[i]![0]) return mix(s[i - 1]![1], s[i]![1], ease(Math.max(0, (u - s[i - 1]![0]) / (s[i]![0] - s[i - 1]![0])))); return s.at(-1)![1]; };

const beat = (at: string, body: string, cls = '', cue?: string) => `<div class="beat ${at} ${cls}"${cue === undefined ? '' : ` data-cue="${cue}"`}><div class="copy">${body}</div></div>`;
const play = (s: { t: string; a: string; id: string }) => `<button class="play" type="button" data-play="${esc(s.id)}" data-title="${esc(s.t)}"><span aria-hidden="true"></span>Play “${esc(s.t.replace(/ - From.*| \((feat|with).*/, ''))}”</button>`;
const guess = (id: string, q: string, opts: string[], right: number, reveal: string) => `<fieldset class="guess" data-right="${right}"><legend>${q}</legend><div>${opts.map((o, i) => `<button type="button" data-i="${i}">${o}</button>`).join('')}</div><p class="reveal" id="${id}" role="status" hidden>${reveal}</p></fieldset>`;

function line(data: Record<string, number>, label: string) {
  const e = Object.entries(data), W = 560, H = 170, idx = (k: string) => (+k.slice(0, 4) - 2019) * 12 + +k.slice(5) - 4;
  const X = (k: string) => idx(k) / 92 * W, Y = (v: number) => H - v / 100 * H;
  let d = '', prev = -9;
  for (const [k, v] of e) { const i = idx(k); d += `${i - prev > 1 ? 'M' : 'L'}${X(k).toFixed(1)} ${Y(v).toFixed(1)}`; prev = i; }
  return `<figure class="chart"><figcaption>${label}</figcaption><svg viewBox="-34 -10 ${W + 44} ${H + 36}" role="img" aria-label="${label}. Near 0% until 2021, 95% in late 2023, 6% in December 2026.">
  ${[0, 50, 100].map(v => `<line x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="-8" y="${Y(v) + 4}" text-anchor="end">${v}%</text>`).join('')}
  ${[2020, 2021, 2022, 2023, 2024, 2025, 2026].map(y => `<text x="${X(`${y}-01`)}" y="${H + 20}" text-anchor="middle">${y}</text>`).join('')}
  <path pathLength="1" stroke-dasharray="1" d="${d}"/>${e.map(([k, v]) => `<circle cx="${X(k)}" cy="${Y(v)}" r="7"><title>${k}: ${v}%</title></circle>`).join('')}</svg></figure>`;
}

export function chapters(F: Loose, N: Names): Chapter[] {
  const Y = Object.fromEntries(F.years.map((y: Loose) => [y.y, y])), S = F.song, W = F.weeknd.byYear as number[];
  const c418 = F.night.artists[0], back = F.comeback.top as Loose[], find = (t: string) => back.find(b => b.t.startsWith(t));
  const id = (title: string, artist: string) => N.songs.find(s => s[0] === title && N.artists[s[1]] === artist)?.[2] ?? '', short = (s: string) => esc(s.replace(/ - From.*| \((feat|with).*/, ''));
  const autumn = F.comeback.months['2023-08'] + F.comeback.months['2023-09'] + F.comeback.months['2023-10'];
  const all: [number, number] = [-1, DAYS + 9];
  return [
    { id: 'first', nav: '2019', root: 110, chord: [0, 7, 12, 16], cutoff: 420, level: .16,
      look: { form: DUST, bg: '#080a0d', a: '#ffb35c', b: '#7fb6c9', ink: 'light', add: 1, size: 1, gain: .55, fog: 60, win: all, dim: 1 },
      cam: u => { const x = path(u, [[.2, 3], [.45, -2.6], [.6, -2.4], [.85, 1.5]]); return [[x, .3, mix(11, 5.5, ease(u))], [x, 0, 0]]; },
      html: beat('trail', `<h1>Seven years, one record</h1><p>Hemanth, you have played ${num(F.hours)} hours of Spotify since 2019. This is all of it.</p><button class="play start" type="button" data-music><span aria-hidden="true"></span>Turn the music on</button>`, 'title', F.first.id)
        + beat('lead', `<h2>${F.first.when}, ${F.first.time}</h2><p>The first play on file is “${esc(F.first.t)}” by ${esc(F.first.a)}. You gave it ${Math.round(F.first.ms / 1000)} seconds.</p>${play(F.first)}`)
        + beat('trail', `<p class="big">Every dot from here on is one play. There are ${num(F.rows)}, and each one knows its song, its date and its minute. Point at any of them.</p>`) },

    { id: 'signal', nav: '', root: 98, chord: [0, 7, 10, 15], cutoff: 700, level: .17,
      look: { form: TUNNEL, bg: '#04161a', a: '#ffc46b', b: '#59d3c2', ink: 'light', add: 1, size: 2.1, gain: 1.25, fog: 80, win: [0, 568], dim: .12 },
      cam: u => { const d = mix(-40, 535, u); return [[Math.sin(u * 5) * 1.6, 1.5, tz(d)], [0, .5, tz(d + 90)]]; },
      html: beat('lead', `<h2>You are flying through your days</h2><p>Forward is time. The ring around you is a 24-hour clock, with noon above you and midnight below.</p>`)
        + beat('trail', `<h2>${Y[2019].half} artists were half of 2019</h2><p>You listened for ${Y[2019].hours} hours that year, and Eminem got ${Y[2019].topHours} of them.</p>`)
        + beat('lead', `<h2>“I See Love”, ${S.seelove.n} times</h2><p>Yes, the one from Hotel Transylvania 3. You were on ${find('I See Love').before} plays by ${find('I See Love').left}, then dropped it for ${num(find('I See Love').gap)} days.</p>${play(S.seelove)}`)
        + beat('trail', `<h2>Then you stopped</h2><p>“${esc(F.silence.lastT)}” by ${esc(F.silence.lastA)}, on ${F.silence.frm}. The next song is three months away.</p>`, '', id(F.silence.lastT, F.silence.lastA)) },

    { id: 'silence', nav: '2020', root: 98, chord: [0], cutoff: 100, level: 0,
      look: { form: TUNNEL, bg: '#dcd8cf', a: '#2b2a28', b: '#5a4a3c', ink: 'dark', add: 0, size: 1.8, gain: 1, fog: 50, win: [540, 760], dim: .25 },
      cam: u => { const d = mix(572, 640, u); return [[0, .5, tz(d)], [0, .5, tz(d + 90)]]; },
      html: beat('centre', `<h2>${F.silence.days} days</h2>`, 'hush', '') + beat('lead', `<p class="big">No songs. You were barely on Spotify. The dots up ahead are 2021.</p>`)
        + beat('trail', `<p class="big">You came back on ${F.silence.to} with “${esc(F.silence.nextT)}” by ${esc(F.silence.nextA)}.</p>`, '', id(F.silence.nextT, F.silence.nextA)) },

    { id: 'return', nav: '2021', root: 123.5, chord: [0, 4, 7, 14], cutoff: 900, level: .17,
      look: { form: TUNNEL, bg: '#101a33', a: '#ffd166', b: '#7cc4ff', ink: 'light', add: 1, size: 2.1, gain: 1.2, fog: 74, win: [660, 1001], dim: .1 },
      cam: u => { const d = mix(655, 960, u); return [[0, mix(1, 4, u), tz(d)], [0, mix(1, -9, ease(u)), tz(d + mix(80, 34, u))]]; },
      html: beat('lead', `<h2>2021 was louder</h2><p>${Y[2021].hours} hours, across ${Y[2021].active} days. Eminem led again. You found “Godzilla” on ${S.godzilla.first} and have played it ${S.godzilla.n} times since.</p>${play(S.godzilla)}`)
        + beat('trail', guess('g1', `You started ${num(F.night.before2022total)} songs before 2022. How many began between midnight and 5 am?`, ['2', '340', '1,900'], 0, `Only ${F.night.before2022}, in almost three years.`))
        + beat('lead', `<h2>Midnight was empty</h2><p>The first song you played after midnight was “${esc(F.night.t)}” by ${esc(F.night.a)}, at ${F.night.time} on ${F.night.first}. The dark strip below you is midnight to 5 am.</p>${play(F.night)}`) },

    { id: 'loop', nav: '2022', root: 146.8, chord: [0, 3, 7, 10], cutoff: 1100, level: .17,
      look: { form: COIL, bg: '#eab8c2', a: '#6b0f35', b: '#b3123f', ink: 'dark', add: 0, size: .95, gain: .85, fog: 60, win: all, dim: 1 },
      cam: u => { const x = path(u, [[.07, 17], [.24, 0]]), s = path(u, [[.07, 3], [.2, 0], [.58, 0], [.66, -9], [.8, 9], [.93, -9]]); return [[x, x * .4, mix(16, -44, ease(u))], [s, 0, mix(-24, -74, u)]]; },
      html: beat('trail', `<h2>26 February 2022</h2><p>You had found “Long Night - pt. II” by JPB the day before. Watch what you did with it.</p>${play(S.longnight)}`)
        + `<div class="scrub" id="scrub"><div class="stage"><p class="clock" id="clock">10:08</p><p class="tally"><b id="tally">1</b> <span id="tallyw">play</span></p></div></div>`
        + beat('lead', `<h2>${F.loop.n} plays in one day</h2><p>Each ring is one play, placed at the minute it started. You only left it alone in the middle of the afternoon and around dinner.</p>`)
        + beat('trail', `<h2>“7 rings”, ${F.ringsMonth} times</h2><p>You did that in 31 days, starting on 4 February 2022. Ariana Grande took ${Y[2022].topHours} of your ${Y[2022].hours} hours that year.</p>${play(S.rings)}`)
        + beat('lead', guess('g2', `You have played ${F.obsession.songs} songs 40 or more times in a single day. How much less were you playing them a month later?`, ['About a third less', 'Half as much', `${F.obsession.drop}% less`], 2, `${F.obsession.drop}% less. You love a song hard for about a month, then put it down.`)) },

    { id: 'shuffle', nav: '2023', root: 130.8, chord: [0, 5, 7, 12], cutoff: 1000, level: .17,
      look: { form: SHUFFLE, bg: '#0c1f1a', a: '#f2ead7', b: '#e2703a', ink: 'light', add: .75, size: 1.05, gain: .7, fog: 60, win: [1366, 1731], dim: .3 },
      cam: u => [[mix(0, 9, u), mix(7, 2, u), mix(50, 20, u)], [0, 0, mix(0, -30, u)]],
      html: beat('lead', `<h2>In August 2023 you turned on shuffle</h2><p>It ran ${F.shufMonth['2023-07']}% of your plays in July, ${F.shufMonth['2023-08']}% in August and ${F.shufMonth['2023-10']}% in October.</p>`)
        + beat('trail', `<h2>${autumn} old songs came back</h2><p>You had dropped each of them for a year or more. “${short(F.comeback.autumn.t)}” by ${esc(F.comeback.autumn.a)} had been gone since ${F.comeback.autumn.left}, and shuffle played it on ${F.comeback.autumn.back}.</p>`, '', F.comeback.autumn.id)
        + beat('lead', `<h2>Then it got loud</h2><p>You listened for ${F.flood.nov} hours in November and ${F.flood.dec} in December.</p>`) },

    { id: 'flood', nav: '2024', root: 87.3, chord: [0, 3, 7, 12], cutoff: 1500, level: .2,
      look: { form: SEA, bg: '#150306', a: '#ff2e2e', b: '#ff9350', ink: 'light', add: 1, size: 2, gain: .85, fog: 78, win: [1690, 2097], dim: .4 },
      cam: u => { const d = mix(1660, 2010, u); return [[Math.sin(u * 4) * 7, mix(15, 6, ease(Math.min(1, u * 1.5))), sz(d)], [0, mix(2, 5, u), sz(d + 70)]]; },
      html: beat('trail', `<h2>${num(Y[2024].hours)} hours</h2><p>${F.flood.share}% of everything you have played on Spotify is from 2024. The higher the water, the more you listened that week.</p>`, 'huge')
        + beat('lead', `<h2>${F.bigDay.hours} hours in one day</h2><p>That was ${F.bigDay.when}. You passed 20 hours on ${F.days20} different days.</p>`)
        + beat('trail', `<h2>${F.session.n} plays in one sitting</h2><p>You pressed play on ${F.session.frm} and the music ran until ${F.session.to}. That is ${F.session.hours} hours.</p>`)
        + beat('lead', `<h2>“...Like Clockwork”</h2><p>You played it ${S.clock.n} times. June was the peak of the year, with ${F.flood.jun} hours in a month that only has 720.</p>${play(S.clock)}`) },

    { id: 'night', nav: '', root: 82.4, chord: [0, 7, 14, 19], cutoff: 480, level: .15,
      look: { form: MOON, bg: '#050a1c', a: '#f4ead0', b: '#a9c4f0', ink: 'light', add: 1, size: 1.6, gain: .9, fog: 120, win: all, dim: 1 },
      cam: u => [[mix(-6, 8, u), mix(0, 7, u), mix(12, -12, u)], [path(u, [[.25, 17], [.75, -14]]), mix(9, 13, u), -55]],
      html: beat('trail', `<h2>You started staying up</h2><p>This moon is made of every song you started between midnight and 5 am. They were ${Y[2021].night}% of your listening in 2021 and ${Y[2024].night}% in 2024.</p>`)
        + beat('lead', `<h2>Minecraft after midnight</h2><p>C418 wrote the Minecraft music. Since 2024, ${c418.share}% of your hours with him came after midnight, on ${c418.nights} different nights. “Aria Math” is the one you play most then.</p>`, '', id('Aria Math', 'C418')) },

    { id: 'weeknd', nav: '', root: 110, chord: [0, 3, 10, 14], cutoff: 1300, level: .19,
      look: { form: GALAXY, bg: '#0b0909', a: '#ff4b38', b: '#f3d9b1', ink: 'light', add: .9, size: 1.1, gain: .8, fog: 100, win: all, dim: 1 },
      cam: u => { const a = mix(.4, 2.3, u), r = mix(19, 62, ease(u)); return [[Math.sin(a) * r, mix(3, 26, ease(u)), Math.cos(a) * r], [Math.cos(a) * path(u, [[.17, 6], [.5, -9], [.83, 14]]), 0, -Math.sin(a) * path(u, [[.17, 6], [.5, -9], [.83, 14]])]]; },
      html: beat('trail', `<h2>${F.weeknd.hours} hours of The Weeknd</h2><p>That is ${F.weeknd.days} full days. Each sphere is an artist, sized by the hours you gave them. ${esc(F.topAll[1][0])} is second, with ${F.topAll[1][1]}.</p>`, '', id('Starboy', 'The Weeknd'))
        + beat('lead', `<h2>He was there on day one</h2><p>On 6 April 2019 you tried “I Feel It Coming”, “Starboy” and “Party Monster”. Then you gave him ${W[1]} hours in 2020 and almost none in 2021.</p>${play(S.feel)}`)
        + beat('trail', `<h2>It took five years</h2><p>${W[4]} hours in 2023, then ${F.weeknd.h24} in 2024. “Kiss Land” is your most played song of his, at ${S.kissland.n}.</p>${play(S.kissland)}`) },

    { id: 'tide', nav: '2025', root: 116.5, chord: [0, 4, 7, 11], cutoff: 700, level: .16,
      look: { form: SEA, bg: '#0a2329', a: '#ffd9a0', b: '#58b7b0', ink: 'light', add: .9, size: 1.9, gain: .8, fog: 95, win: [2097, 2462], dim: .12 },
      cam: u => { const d = mix(2085, 2380, u); return [[mix(-22, 14, u), mix(17, 11, u), sz(d)], [0, 1, sz(d + 75)]]; },
      html: beat('lead', `<h2>The water goes down</h2><p>${num(Y[2025].hours)} hours in 2025, a little over half of 2024. You still played something every single day from ${F.streak.frm} to ${F.streak.to}.</p>`)
        + beat('trail', `<h2>“Capsize” came back</h2><p>You had played the FRENSHIP song ${find('Capsize').before} times when you dropped it on ${find('Capsize').left}. It came on again on ${find('Capsize').back}, almost six years later.</p>${play(S.capsize)}`)
        + beat('lead', `<h2>${F.tool.first}</h2><p>You played TOOL for the first time.</p>${play(S.pneuma)}`) },

    { id: 'metal', nav: '2026', root: 73.4, chord: [0, 7, 12, 13], cutoff: 2000, level: .15,
      look: { form: STAR, bg: '#101214', a: '#f2f4f5', b: '#d2572b', ink: 'light', add: .8, size: 1, gain: 1.1, fog: 75, win: [2462, 2900], dim: .35 },
      cam: u => { const a = mix(-.5, 2.4, u), r = mix(40, 30, ease(u)), s = path(u, [[.13, -13], [.37, 13], [.62, -12], [.87, 13]]); return [[Math.sin(a) * r, mix(6, -4, u), Math.cos(a) * r], [Math.cos(a) * s, 0, -Math.sin(a) * s]]; },
      html: beat('lead', `<h2>Everything got heavier</h2><p>${F.jan26.hours} hours in January 2026. You played “The Emptiness Machine” ${F.jan26.empt} times on the 3rd. Linkin Park, TOOL, Meshuggah, Deftones, Slipknot and Lamb of God are all in your top seven this year.</p>${play(S.emptiness)}`)
        + beat('trail', `<h2>TOOL ${F.tool.h26}, The Weeknd ${F.tool.wk26}</h2><p>Those are hours in 2026. He had been your number one for three years.</p>`, '', id('Sober', 'TOOL'))
        + beat('lead', guess('g3', `In 2024, ${Y[2024].shuffle}% of your plays were on shuffle. What about 2026?`, [`${Y[2026].shuffle}%`, '55%', '80%'], 0, `${Y[2026].shuffle}%. It fell on your phone, your Mac and your Windows machine.`))
        + beat('trail', `<h2>You pick the songs again</h2>${line(F.shufMonth, 'Share of plays on shuffle, by month')}<p>You listen to a fifth as much as in 2024, and you choose most of it yourself.</p>`, 'wide') },

    { id: 'file', nav: '', root: 98, chord: [0, 5, 12, 17], cutoff: 500, level: .13,
      look: { form: DUST, bg: '#e6e1d6', a: '#22211f', b: '#c4482a', ink: 'dark', add: 0, size: .9, gain: .8, fog: 70, win: all, dim: 1 },
      cam: u => [[0, mix(0, 6, u), mix(30, 18, u)], [0, 0, mix(0, -10, u)]],
      html: beat('trail', `<h2>What Spotify thinks of you</h2><p>Your listening age is ${F.spotify.age}. You are a ${F.spotify.role} in the “${F.spotify.club}”, and you played ${F.spotify.genres} genres in 2025.</p>`)
        + beat('lead', `<h2>${num(F.spotify.segments['Previously Active Listeners'])} artists think you left</h2><p>Spotify lists you as “previously active” for them. ${esc(F.spotify.superL[0])} is the only one that counts you as a super listener.</p>`)
        + beat('trail', `<h2>You never saved this one</h2><p>You have played “Walls Could Talk” by Halsey ${S.walls.n} times and it is still missing from your library. Meanwhile, ${F.saved.never} songs you did save have never played for 30 seconds.</p>${play(S.walls)}`)
        + (F.search ? beat('lead', `<h2>This autumn you searched for</h2><p class="typed">${F.search.top.slice(0, 12).map(([q, n]: [string, number]) => `<span>${esc(q)} <small>${n}</small></span>`).join('')}</p><p>You have also typed one prompt into Spotify’s AI: “${esc(F.spotify.prompt)}”.</p>`, '', id('Cafo', 'Animals As Leaders')) : '') },

    { id: 'record', nav: '', root: 110, chord: [0, 7, 12, 16], cutoff: 1200, level: .18,
      look: { form: RECORD, bg: '#080808', a: '#ffffff', b: '#ffffff', ink: 'light', add: .8, size: .72, gain: 1.15, fog: 400, win: all, dim: 1, era: 1 },
      cam: u => [[path(u, [[.55, 0], [.85, 15]]), mix(9, 70, ease(Math.min(1, u * 1.25))), mix(24, 12, ease(Math.min(1, u * 1.25)))], [path(u, [[.55, 0], [.85, 15]]), 0, mix(6, 0, u)], 50],
      html: beat('lead', `<h2>Here is all of it</h2><p>One groove per day, from 2019 in the middle to December 2026 at the edge. Midnight is at the bottom and noon is at the top.</p>`, '', F.first.id)
        + beat('gap', '')
        + beat('trail', `<h2>Look at the bottom</h2><p>The dark wedge is the nights you played nothing. It closes in 2024. The dark ring near the middle is the ${F.silence.days} days.</p>`) },

    { id: 'archive', nav: 'All', root: 110, chord: [0, 7, 12, 16], cutoff: 800, level: .12,
      look: { form: RECORD, bg: '#080808', a: '#ffffff', b: '#ffffff', ink: 'light', add: .8, size: .72, gain: 1.15, fog: 400, win: all, dim: 1, era: 1 },
      cam: () => narrow() ? [[0, 71, 11], [0, 0, 0], 50] : [[-14, 71, 11], [-14, 0, 0], 50],
      html: `<div id="archive"></div>` },
  ];
}

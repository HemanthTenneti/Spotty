"""Turn the raw Spotify export into the small, clean files the site reads.

Only allowlisted files and fields are opened. IP addresses and location
tags never leave this script. All times are India time, taken at the START of a play.
Run: python3 -I scripts/build_data.py            full copy for this computer (public/, never committed)
     python3 -I scripts/build_data.py --share    copy that is safe to publish (share/, committed)
"""
import glob, json, re, struct, sys
from array import array
from collections import Counter, defaultdict
from datetime import datetime, timedelta, date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHARE = "--share" in sys.argv
OUT = ROOT / ("site/share/data" if SHARE else "site/public/data")
OUT.mkdir(parents=True, exist_ok=True)
IST = timedelta(hours=5, minutes=30)
EPOCH = datetime(2019, 4, 6)
load = lambda n: json.load(open(ROOT / n))

# ---------- load, dedupe ----------
raw, seen = 0, {}
for f in sorted(glob.glob(str(ROOT / "Spotify Extended Streaming History/*.json"))):
    video = "_Video_" in f
    for x in json.load(open(f)):
        raw += 1
        uri = x.get("spotify_track_uri") or x.get("spotify_episode_uri") or ""
        end = datetime.strptime(x["ts"], "%Y-%m-%dT%H:%M:%SZ") + IST
        p = (x["platform"] or "").lower()
        seen[(x["ts"], uri, x["ms_played"])] = dict(
            start=end - timedelta(milliseconds=x["ms_played"]), end=end, ms=x["ms_played"], uri=uri,
            t=x["master_metadata_track_name"] or x["episode_name"] or "Unknown",
            a=x["master_metadata_album_artist_name"] or x["episode_show_name"] or "Unknown",
            pod=not x["master_metadata_track_name"], video=video, shuffle=bool(x["shuffle"]),
            click=x["reason_start"] == "clickrow", fwd=x["reason_end"] == "fwdbtn",
            priv=bool(x["incognito_mode"]),
            plat=1 if "android" in p else 2 if "win" in p else 3 if ("os x" in p or "osx" in p) else 0)
rows = sorted((r for r in seen.values() if not (SHARE and r["priv"])), key=lambda r: (r["start"], r["end"]))
music = [r for r in rows if not r["pod"]]
listens = [r for r in music if r["ms"] >= 30000]
hrs = lambda q: sum(r["ms"] for r in q) / 3.6e6

# ---------- songs and artists ----------
ah = Counter()
for r in rows: ah[r["a"]] += r["ms"]
artists = [a for a, _ in ah.most_common()]
aid = {a: i for i, a in enumerate(artists)}
uris = defaultdict(Counter)
for r in rows: uris[(r["t"], r["a"], r["pod"])][r["uri"]] += 1
songs = list(uris); sid = {k: i for i, k in enumerate(songs)}
assert len(songs) < 65536
lib = load("YourLibrary.json")
libkeys = {(x["track"].lower(), x["artist"].lower()) for x in lib["tracks"]}
libtitles = {t for t, _ in libkeys}
names = dict(artists=artists, songs=[[t, aid[a], uris[(t, a, p)].most_common(1)[0][0].split(":")[-1],
             int((t.lower(), a.lower()) in libkeys), int(p)] for t, a, p in songs])

n = len(rows)
start = array("I", (max(0, int((r["start"] - EPOCH).total_seconds())) for r in rows))
dur = array("I", (r["ms"] for r in rows))
song = array("H", (sid[(r["t"], r["a"], r["pod"])] for r in rows))
flag = array("B", (0 if SHARE else r["shuffle"] | r["click"] << 1 | r["fwd"] << 2 | r["priv"] << 3 | r["video"] << 4 | r["pod"] << 5 | r["plat"] << 6 for r in rows))
with open(OUT / "plays.bin", "wb") as f:
    f.write(struct.pack("<I", n))
    for a in (start, dur, song, flag): a.tofile(f)

# ---------- facts ----------
F = {}
years = range(2019, 2027)
by = {y: [r for r in music if r["start"].year == y] for y in years}
fmt = lambda d: f"{d.day} {d:%B %Y}"
F.update(rows=n, songs=len({(r["t"], r["a"]) for r in music}), artists=len({r["a"] for r in music}),
         hours=round(hrs(rows)), musicHours=round(hrs(music), 1), podHours=round(hrs(rows) - hrs(music), 1), days=round(hrs(rows) / 24))
def top(q): 
    c = Counter()
    for r in q: c[r["a"]] += r["ms"] / 3.6e6
    return c
F["years"] = []
for y in years:
    q = by[y]; c = top(q); h = hrs(q); act = len({r["start"].date() for r in q})
    run = k = 0
    for _, v in c.most_common():
        run += v; k += 1
        if run >= h / 2: break
    F["years"].append(dict(y=y, hours=round(h), active=act, perDay=round(h / act, 1), top=c.most_common(1)[0][0], topHours=round(c.most_common(1)[0][1]),
        night=round(100 * sum(r["ms"] for r in q if r["start"].hour < 5) / 3.6e6 / h, 1),
        shuffle=round(100 * sum(r["shuffle"] for r in q) / len(q)), half=k))
first = music[0]
F["first"] = dict(t=first["t"], a=first["a"], when=fmt(first["start"]), time=f'{first["start"]:%H:%M}', ms=first["ms"], id=first["uri"].split(":")[-1])
F["day1"] = [(r["t"], r["a"], r["ms"]) for r in music if r["start"].date() == first["start"].date()][:40]

P = defaultdict(list)
for r in listens: P[(r["t"], r["a"])].append(r["start"])
def songfact(t, a):
    v = P[(t, a)]; return dict(t=t, a=a, n=len(v), first=fmt(v[0]), last=fmt(v[-1]), id=uris[(t, a, False)].most_common(1)[0][0].split(":")[-1])
F["song"] = {k: songfact(*v) for k, v in dict(
    seelove=("I See Love - From Hotel Transylvania 3", "Jonas Blue"), rise=("Rise", "Far Out"), godzilla=("Godzilla (feat. Juice WRLD)", "Eminem"),
    rings=("7 rings", "Ariana Grande"), longnight=("Long Night - pt. II", "JPB"), kissland=("Kiss Land", "The Weeknd"), feel=("I Feel It Coming", "The Weeknd"),
    walls=("Walls Could Talk", "Halsey"), emptiness=("The Emptiness Machine", "Linkin Park"), pneuma=("Pneuma", "TOOL"), capsize=("Capsize", "FRENSHIP"),
    clock=("...Like Clockwork", "Queens of the Stone Age")).items()}

# silence
gaps = [(b["start"] - a["end"], a, b) for a, b in zip(rows, rows[1:])]
g = max(gaps, key=lambda z: z[0])
F["silence"] = dict(days=round(g[0].total_seconds() / 86400), frm=fmt(g[1]["end"]), to=fmt(g[2]["start"]), lastT=g[1]["t"], lastA=g[1]["a"], nextT=g[2]["t"], nextA=g[2]["a"])

# the 174-loop day
ln = [r["start"] for r in listens if r["t"] == "Long Night - pt. II" and r["a"] == "JPB" and r["start"].date() == date(2022, 2, 26)]
F["loop"] = dict(n=len(ln), times=[round(s.hour + s.minute / 60 + s.second / 3600, 4) for s in ln], first=f"{ln[0]:%H:%M}", last=f"{ln[-1]:%H:%M}",
    len=round(sum(r["ms"] for r in listens if r["t"] == "Long Night - pt. II" and r["start"].date() == date(2022, 2, 26)) / 3.6e6, 1))
# obsession half-life: every song with a first 40+ day, with 180 later days on record
dl = Counter((k, s.date()) for k, v in P.items() for s in v); ob = {}
for (k, d), c in sorted(dl.items(), key=lambda i: i[0][1]):
    if c >= 40 and k not in ob and (date(2026, 12, 22) - d).days >= 180: ob[k] = d
r1 = sum(sum(0 < (s.date() - d).days <= 30 for s in P[k]) for k, d in ob.items()) / 30
r2 = sum(sum(30 < (s.date() - d).days <= 180 for s in P[k]) for k, d in ob.items()) / 150
drops = sorted(1 - (sum(30 < (s.date() - d).days <= 180 for s in P[k]) / 150) / (x / 30) for k, d in ob.items() if (x := sum(0 < (s.date() - d).days <= 30 for s in P[k])))
F["obsession"] = dict(songs=len(ob), drop=round(100 * (1 - r2 / r1)), medianDrop=round(100 * drops[len(drops) // 2]))
F["ringsMonth"] = sum(0 <= (s.date() - date(2022, 2, 4)).days <= 30 for s in P[("7 rings", "Ariana Grande")])

# flood
mon = Counter()
for r in music: mon[r["start"].strftime("%Y-%m")] += r["ms"] / 3.6e6
F["months"] = {k: round(v, 1) for k, v in sorted(mon.items())}
F["flood"] = dict(nov=round(mon["2023-11"]), dec=round(mon["2023-12"]), jun=round(mon["2024-06"]), share=round(100 * hrs(by[2024]) / hrs(music)))
dayh = Counter()
for r in music:
    s, e = r["start"], r["end"]
    while s.date() < e.date():
        m = datetime.combine(s.date() + timedelta(1), datetime.min.time()); dayh[s.date()] += (m - s).total_seconds() / 3600; s = m
    dayh[s.date()] += (e - s).total_seconds() / 3600
bd = dayh.most_common(1)[0]; F["bigDay"] = dict(when=fmt(bd[0]), hours=round(bd[1], 1)); F["days20"] = sum(v >= 20 for v in dayh.values()); F["days12"] = sum(v >= 12 for v in dayh.values())
ses, cur = [], None
for r in music:
    if cur and (r["start"] - cur[1]).total_seconds() <= 1200: cur[1] = max(cur[1], r["end"]); cur[2] += r["ms"]; cur[3] += 1
    else: cur = [r["start"], r["end"], r["ms"], 1]; ses.append(cur)
s = max(ses, key=lambda c: c[2]); F["session"] = dict(hours=round(s[2] / 3.6e6, 1), n=s[3], frm=f"{fmt(s[0])}, {s[0]:%H:%M}", to=f"{fmt(s[1])}, {s[1]:%H:%M}")
D = sorted({r["start"].date() for r in listens}); best = (0,); c = 1; st = D[0]
for a, b in zip(D, D[1:] + [date(2100, 1, 1)]):
    if (b - a).days == 1: c += 1
    else: best = max(best, (c, fmt(st), fmt(a))); c = 1; st = b
F["streak"] = dict(days=best[0], frm=best[1], to=best[2])

# The Weeknd
wk = [r for r in music if r["a"] == "The Weeknd"]
F["weeknd"] = dict(hours=round(hrs(wk)), days=round(hrs(wk) / 24), byYear=[round(hrs([r for r in wk if r["start"].year == y]), 1) for y in years], day1=[r["t"] for r in wk if r["start"].date() == first["start"].date()], h24=round(hrs([r for r in wk if r["start"].year == 2024])))

# night
nt = [r for r in music if r["start"].hour < 5]
fn = next(r for r in nt if r["ms"] >= 30000)
F["night"] = dict(first=fmt(fn["start"]), time=f'{fn["start"]:%H:%M}', t=fn["t"], a=fn["a"], id=fn["uri"].split(":")[-1], before2022=sum(r["start"].year < 2022 for r in nt), before2022total=sum(r["start"].year < 2022 for r in music))
q = [r for r in music if r["start"].year >= 2024]; T, N = top(q), top([r for r in q if r["start"].hour < 5]); base = sum(N.values()) / sum(T.values())
nights = defaultdict(set)
for r in q:
    if r["start"].hour < 5: nights[r["a"]].add(r["start"].date())
F["night"]["artists"] = [dict(a=a, lift=round(N[a] / T[a] / base, 1), hours=round(N[a], 1), nights=len(nights[a]), share=round(100 * N[a] / T[a])) for a in sorted((a for a in T if T[a] >= 15 and len(nights[a]) >= 10), key=lambda a: -N[a] / T[a])[:8]]

# comebacks: 30+ plays, then a year or more of nothing, then back in 2025
cb = []
heard5 = defaultdict(list)
for r in music:
    if r["ms"] > 5000: heard5[(r["t"], r["a"])].append(r["start"])
for k, v in P.items():
    if len(v) >= 30:
        gap, i = max(((b - a).days, i) for i, (a, b) in enumerate(zip(v, v[1:])))
        # A real absence: not even a skip longer than five seconds in between.
        if gap >= 365 and i >= 9 and not any(v[i] + timedelta(1) < q < v[i + 1] - timedelta(1) for q in heard5[k]): cb.append(dict(t=k[0], a=k[1], before=i + 1, gap=gap, left=fmt(v[i]), back=fmt(v[i + 1]), ym=v[i + 1].strftime("%Y-%m"), id=uris[(*k, False)].most_common(1)[0][0].split(":")[-1]))
old = {k for k, v in P.items() if v[0].year <= 2020 and sum(s.year <= 2020 for s in v) >= 20}
F["comeback"] = dict(count=len(cb), top=sorted(cb, key=lambda c: -c["gap"])[:14], months=dict(sorted(Counter(c["ym"] for c in cb).items())),
    oldSongs=len(old), oldByYear={y: sum(s.year == y for k in old for s in P[k]) for y in years}, oldBack25=len({k for k in old for s in P[k] if s.year == 2025}),
    old25Months=dict(sorted(Counter(s.strftime("%m") for k in old for s in P[k] if s.year == 2025).items())))
F["comeback"]["autumn"] = max((c for c in cb if "2023-08" <= c["ym"] <= "2023-10"), key=lambda c: c["before"])
F["comeback"]["old25Click"] = Counter("click" if r["click"] else "shuffle" if r["shuffle"] else "other" for r in listens if (r["t"], r["a"]) in old and r["start"].year == 2025)

# 2026
F["tool"] = dict(first=fmt(P_first) if (P_first := min(r["start"] for r in listens if r["a"] == "TOOL")) else "", h26=round(top(by[2026])["TOOL"]), wk26=round(top(by[2026])["The Weeknd"]))
F["shufMonth"] = {m: round(100 * sum(r["shuffle"] for r in q) / len(q)) for m in F["months"] if len(q := [r for r in music if r["start"].strftime("%Y-%m") == m]) >= 50}
F["top26"] = [(a, round(h, 1)) for a, h in top(by[2026]).most_common(12)]
F["topAll"] = [(a, round(h)) for a, h in top(music).most_common(12)]
jan = [r for r in by[2026] if r["start"].month == 1]; F["jan26"] = dict(hours=round(hrs(jan)), lp=round(top(jan)["Linkin Park"]), empt=dl[(("The Emptiness Machine", "Linkin Park"), date(2026, 1, 3))])
F["unsaved"] = [(t, a, len(v)) for (t, a), v in sorted(P.items(), key=lambda i: -len(i[1])) if t.lower() not in libtitles][:8]
heard = {(t.lower(), a.lower()) for t, a in P}
never = sorted({(x["track"], x["artist"]) for x in lib["tracks"] if (x["track"].lower(), x["artist"].lower()) not in heard})
F["saved"] = dict(rows=len(lib["tracks"]), never=len(never))

# ---------- everything else ----------
def merge(q):
    """Searches log partial typing. Keep the last of each burst."""
    out = []
    for x in sorted(q, key=lambda x: x["searchTime"]):
        t = datetime.fromisoformat(re.sub(r"\[.*\]|Z$", "", x["searchTime"])[:19]) + IST; s = x["searchQuery"].strip()
        if not s: continue
        if out and (t - out[-1][0]).total_seconds() < 20 and (s.lower().startswith(out[-1][1].lower()) or out[-1][1].lower().startswith(s.lower())): out[-1] = (t, max(s, out[-1][1], key=len))
        else: out.append((t, s))
    return [[f"{t.day} {t:%b, %H:%M}", s] for t, s in out]
searches = [] if SHARE else merge(load("SearchQueries.json"))
if not SHARE: F["search"] = dict(raw=len(load("SearchQueries.json")), n=len(searches), top=Counter(s.lower() for _, s in searches).most_common(25))
pls = [] if SHARE else [dict(name=p["name"], items=[[i["track"]["trackName"], i["track"]["artistName"], i.get("addedDate", "")] for i in p["items"] if i.get("track")]) for p in load("Playlist1.json")["playlists"]]
mq = defaultdict(list)
for x in load("Marquee.json"): mq[x["segment"]].append(x["artistName"])
taste = load("TasteProfile.json")["tasteProfile"]; w = load("Wrapped2025.json"); fo = {} if SHARE else load("Follow.json")
F["spotify"] = dict(segments={k: len(v) for k, v in mq.items()}, superL=mq.get("Super Listeners"), age=w["listeningAge"]["listeningAge"], club=w["clubs"]["userClub"].replace("_", " ").title(), role=w["clubs"]["role"].title(),
    genres=w["topGenres"]["totalNumGenres"], **({} if SHARE else dict(prompt=load("UserPrompts.json").get("message"), following=len(fo["userIsFollowing"]), followers=len(fo["userIsFollowedBy"]))))
pods = Counter()
for r in rows:
    if r["pod"]: pods[(r["a"], r["t"])] += r["ms"]
archive = dict(searches=searches, playlists=pls, never=never, marquee=mq, taste={k: v.replace("**", "") for k, v in taste.items() if isinstance(v, str)}, wrapped={k: v for k, v in w["party"].items() if isinstance(v, (int, float))},
    podcasts=[[s, e, round(ms / 60000)] for (s, e), ms in pods.most_common()],
    capsule=[dict(date=s["date"], streams=s["streamCount"], minutes=round(s["secondsPlayed"] / 60), artists=[a.get("name") for a in s["topArtists"][:5]], tracks=[a.get("name") for a in s["topTracks"][:5]]) for s in load("YourSoundCapsule.json")["stats"]])

if SHARE:
    for k in ("searches", "playlists"): del archive[k]
for name, obj in (("names", names), ("facts", F), ("archive", archive)):
    (OUT / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), default=str))

# ---------- checks ----------
assert raw == 195244 and n == 195094 - (sum(r["priv"] for r in seen.values()) if SHARE else 0), (raw, n)
assert abs(sum(dur) / 3.6e6 - hrs(rows)) < .01
for p in OUT.glob("*.json"):
    t = p.read_text()
    assert not re.search(r"\b(?:\d{1,3}\.){3}\d{1,3}\b", t), f"IP-like text in {p.name}"
    for bad in ("ip_addr", "conn_country", "address", "\"email", "birthdate"): assert bad not in t.lower(), (bad, p.name)
if SHARE:  # prove the private parts are absent from the files themselves
    assert not any(flag) and not any(r["priv"] for r in rows)
    assert set(archive) == {"never", "marquee", "taste", "wrapped", "podcasts", "capsule"}, set(archive)
    assert "search" not in F and not {"prompt", "following", "followers"} & set(F["spotify"]), "private facts in the shared copy"
    told = (OUT / "facts.json").read_text() + (OUT / "archive.json").read_text()
    assert load("UserPrompts.json")["message"].lower() not in told.lower(), "prompt in the shared copy"
print("ok", n, "plays;", {p.name: p.stat().st_size for p in OUT.iterdir()})
if "-v" in sys.argv: print(json.dumps({k: v for k, v in F.items() if k not in ("months",)}, ensure_ascii=False, default=str))

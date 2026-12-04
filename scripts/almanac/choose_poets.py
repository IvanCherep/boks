"""
Chooses the poet of each calendar day for the daily letter's almanac and
prepares their portraits. Input: `entities.json`, Wikidata entities of poets
as `harvest_poets.py` saves them (labels, descriptions, P569/P570, P18,
sitelink counts) in a work folder. Output, in this repository:

  scripts/almanac/poets-by-day.json   {"MM-DD": {"ru": {...}, "en": {...}}}
  public/almanac/photos/<Qid>.webp    grayscale, 240 px wide

  python3 -I scripts/almanac/choose_poets.py <work folder>

Rules (2026-12-05): only poets who have died ("poets of days gone by");
the description must call them a poet; Russian side prefers the Russian
tradition (x3), a death counts a little less than a birth, a round
anniversary this year or next a little more. Dates are Gregorian: a Julian
date in Wikidata is converted, as Russian anniversaries are kept by the new
style. A portrait is kept only when Commons says it is public domain, CC0,
CC BY or CC BY-SA; the last two carry their credit.
"""
import html, io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageOps

work = Path(sys.argv[1])
repo = Path(__file__).resolve().parents[2]
photos = repo / "public" / "almanac" / "photos"
photos.mkdir(parents=True, exist_ok=True)
agent = {"User-Agent": "boks-almanac/0.1 (build script)"}

entities = json.loads((work / "entities.json").read_text())
links = json.loads((work / "links.json").read_text())

# The poets who have their own page on boks.
handles = {
    "Сергей Александрович Есенин": "esenin", "Александр Александрович Блок": "blok",
    "Владимир Владимирович Маяковский": "mayakovsky", "Андрей Белый": "bely",
    "Эдуард Георгиевич Багрицкий": "bagritsky", "Максимилиан Александрович Волошин": "voloshin",
}

def julian_to_gregorian(y, m, d):
    a = (14 - m) // 12; yy = y + 4800 - a; mm = m + 12 * a - 3
    jdn = d + (153 * mm + 2) // 5 + 365 * yy + yy // 4 - 32083
    a = jdn + 32044; b = (4 * a + 3) // 146097; c = a - 146097 * b // 4
    d2 = (4 * c + 3) // 1461; e = c - 1461 * d2 // 4; m2 = (5 * e + 2) // 153
    return 100 * b + d2 - 4800 + m2 // 10, m2 + 3 - 12 * (m2 // 10), e - (153 * m2 + 2) // 5 + 1

def when(values):
    chosen = [v for v in values if v["rank"] == "preferred"] or values
    if not chosen: return None
    v = chosen[0]
    match = re.match(r"\+(\d+)-(\d\d)-(\d\d)", v["t"])
    if not match: return None
    y, m, d = map(int, match.groups())
    if v["p"] < 11 or m == 0 or d == 0:
        return {"y": y, "md": None}
    if v["cal"] == "Q1985786": y, m, d = julian_to_gregorian(y, m, d)
    return {"y": y, "md": f"{m:02d}-{d:02d}"}

def tidy_about(text):
    # "русский поэт (1803—1873)": the years are printed beside it already;
    # a long description is cut to its first three roles.
    text = re.sub(r"\s*\([^)]*\d{3,4}[^)]*\)\s*$", "", text or "").strip()
    text = text.split(". ")[0].rstrip(".")
    parts = [part.strip() for part in text.split(",")]
    return ", ".join(parts[:3]) or None

def short_name(name):
    # "Фёдор Иванович Тютчев" -> "Фёдор Тютчев": the patronymic is for documents.
    if "," in name:  # "Кенин-Лопсан, Монгуш Борахович"
        family, given = [part.strip() for part in name.split(",", 1)]
        name = f"{given} {family}"
    parts = name.split()
    if len(parts) == 3 and re.search(r"(вич|вна|ична|чна|ич)$", parts[1]):
        return f"{parts[0]} {parts[2]}"
    return name

russian = re.compile(r"^(русск|советск|российск)", re.I)
events = []
for qid, e in entities.items():
    if not e.get("human") or not e.get("ruwiki"): continue
    born, died = when(e["birth"]), when(e["death"])
    if not died: continue
    for kind, value in (("birth", born), ("death", died)):
        # A day and month before 1400 is mostly a later tradition, not a record.
        if not value or not value["md"] or value["y"] < 1400: continue
        events.append({"id": qid, "kind": kind, "year": value["y"], "md": value["md"],
                       "born": born["y"] if born else None, "died": died["y"],
                       "links": links.get(qid, 0), "e": e})

def score(event, language):
    e = event["e"]
    # Either description may be the one that says "poet" (some say only "writer").
    descs = [(e.get("ruDesc") or "", "поэт"), (e.get("enDesc") or "", "poet")]
    if language == "en": descs = descs[1:]
    if language == "en" and not e.get("enwiki"): return 0
    named = [(text, word) for text, word in descs if word in text.lower()]
    if not named: return 0
    desc = (e.get("ruDesc") if language == "ru" else e.get("enDesc")) or ""
    value = event["links"]
    # A poet first: "poet" among the first two things the description names.
    def first(text, word):
        roles = [part.strip() for part in re.split(r",| и | and |;", text.lower())]
        return any(word in role for role in roles[:2])
    if not any(first(text, word) for text, word in named): value *= .3
    # On the Russian side, a poet only by the English description is a prose writer here.
    if language == "ru" and "поэт" not in (e.get("ruDesc") or "").lower(): value *= .4
    if re.search(r"певец|певица|музыкант|рок-|singer|musician|songwriter|rapper", desc, re.I): value *= .35
    if re.search(r"политик|министр|президент|politician|president|prime minister", desc, re.I): value *= .4
    if language == "ru" and russian.search(desc) and event["links"] >= 15: value *= 3
    if event["kind"] == "death": value *= .8
    for year in (2026, 2027):
        span = year - event["year"]
        if span > 0 and (span % 25 == 0 or (span < 100 and span % 10 == 0)): value *= 1.3
    return value

def fetch(url, binary=False):
    """GET with Wikimedia's rate limits honoured (Retry-After on 429)."""
    for attempt in range(10):
        try:
            body = urllib.request.urlopen(urllib.request.Request(url, headers=agent), timeout=60).read()
            return body if binary else json.loads(body)
        except urllib.error.HTTPError as error:
            wait = int(error.headers.get("retry-after") or 0) if error.code == 429 else 0
            if error.code not in (429, 500, 502, 503, 504): return None
            time.sleep(max(wait, 5 * (attempt + 1)) + 1)
        except Exception:
            time.sleep(5 * (attempt + 1))
    return None

licences = {}

def commons_batch(files):
    """Licence, credit and a thumbnail for up to 50 Commons files in one request."""
    for start in range(0, len(files), 50):
        chunk = files[start:start + 50]
        data = fetch("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query", "titles": "|".join(f"File:{f}" for f in chunk), "prop": "imageinfo",
            "iiprop": "url|extmetadata", "iiurlwidth": 500, "format": "json"}))
        if not data: continue
        names = {n["to"]: n["from"] for n in data["query"].get("normalized", [])}
        for page in data["query"]["pages"].values():
            info = (page.get("imageinfo") or [None])[0]
            title = names.get(page["title"], page["title"]).removeprefix("File:")
            if not info: continue
            meta = info.get("extmetadata", {})
            licence = html.unescape(meta.get("LicenseShortName", {}).get("value", ""))
            artist = re.sub(r"<[^>]+>", "", html.unescape(meta.get("Artist", {}).get("value", ""))).strip()
            artist = re.sub(r"\s+", " ", artist)[:80]
            if re.search(r"public domain|^PD|CC0|no restrictions", licence, re.I):
                credit = None
            elif re.match(r"CC BY(-SA)? [0-9.]+", licence):
                credit = f"{artist or 'unknown'}, {licence}, Wikimedia Commons"
            else:
                continue
            licences[title.replace("_", " ")] = {"thumb": info.get("thumburl") or info["url"], "credit": credit}
        time.sleep(2)

downloading = True

def portrait(event):
    if os.environ.get("ALMANAC_NO_PHOTOS"): return None, None
    images = event["e"].get("img") or []
    if not images: return None, None
    found = licences.get(images[0].replace("_", " "))
    if not found: return None, None
    target = photos / f"{event['id']}.webp"
    if not target.exists() and not downloading: return None, None
    if not target.exists():
        raw = fetch(found["thumb"], binary=True)
        if not raw: return None, None
        image = ImageOps.grayscale(Image.open(io.BytesIO(raw)).convert("RGB"))
        # The letter shows 4:5; crop from the top, where the face is.
        w, h = image.size
        if h / w > 1.25: image = image.crop((0, 0, w, int(w * 1.25)))
        else:
            nw = int(h / 1.25); left = (w - nw) // 2; image = image.crop((left, 0, left + nw, h))
        image = image.resize((240, 300), Image.LANCZOS)
        image.save(target, "WEBP", quality=72, method=6)
        time.sleep(1)
    return f"/almanac/photos/{event['id']}.webp", found["credit"]

def display_name(e, language):
    if language == "ru":
        return short_name(e.get("ru") or re.sub(r"\s*\(.*\)$", "", e["ruwiki"]))
    return e.get("en") or re.sub(r"\s*\(.*\)$", "", e.get("enwiki") or "") or None

def card(event, language):
    e = event["e"]
    name = display_name(e, language)
    about = e.get("ruDesc") if language == "ru" else e.get("enDesc")
    photo, credit = portrait(event)
    return {"id": event["id"], "name": name, "about": tidy_about(about),
            "event": event["kind"], "year": event["year"], "born": event["born"], "died": event["died"],
            "photo": photo, "credit": credit, "handle": handles.get(e.get("ru") or "")}

by_day = {}
for event in events: by_day.setdefault(event["md"], []).append(event)
ranked_by_day = {}
for md, day_events in by_day.items():
    for language in ("ru", "en"):
        ranked = sorted((ev for ev in day_events if score(ev, language) > 0), key=lambda ev: -score(ev, language))
        seen, unique = set(), []
        for ev in ranked:
            if ev["id"] in seen: continue
            seen.add(ev["id"]); unique.append(ev)
        ranked_by_day[(md, language)] = unique
if not os.environ.get("ALMANAC_NO_PHOTOS"):
    wanted = sorted({u[0]["e"]["img"][0] for u in ranked_by_day.values() if u and u[0]["e"].get("img")})
    print("portraits to check", len(wanted), flush=True)
    commons_batch(wanted)
    print("usable licences", len(licences), flush=True)
result = {}
# Nearest days first: Wikimedia allows only a few downloads a minute.
import datetime
today = datetime.date.today().strftime("%m-%d")
order = sorted(by_day, key=lambda md: (md < today, md))
# ALMANAC_PHOTO_DAYS=n downloads portraits for the nearest n days only; the
# rest use portraits already on disk. Without it, every day.
photo_days = int(os.environ.get("ALMANAC_PHOTO_DAYS") or 400)
downloading = True
for number, md in enumerate(order):
    downloading = number < photo_days
    result[md] = {}
    for language in ("ru", "en"):
        unique = ranked_by_day[(md, language)]
        main = card(unique[0], language) if unique else None
        also = [{"name": display_name(ev["e"], language), "event": ev["kind"], "year": ev["year"]} for ev in unique[1:3]]
        result[md][language] = {"main": main, "also": also}
    if number % 30 == 0: print(md, result[md]["ru"]["main"] and result[md]["ru"]["main"]["name"], flush=True)

(repo / "scripts" / "almanac" / "poets-by-day.json").write_text(json.dumps(dict(sorted(result.items())), ensure_ascii=False, indent=1) + "\n")
print("days", len(result), "ru main", sum(1 for d in result.values() if d["ru"]["main"]), "photos", len(list(photos.glob("*.webp"))))

# Portraits no day uses any more.
used = {side["main"]["photo"].rsplit("/", 1)[-1] for day in result.values() for side in day.values() if side["main"] and side["main"]["photo"]}
for file in photos.glob("*.webp"):
    if file.name not in used: file.unlink()

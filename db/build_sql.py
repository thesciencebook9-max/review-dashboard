#!/usr/bin/env python3
"""Turn review files into SQL for the Asli feedback database.

  python3 db/build_sql.py seed
      Writes db/seed/*.sql: sources, place types, checklist questions, the
      sample market listings (home/market-data.js) and the review CSVs in
      spreadsheets/.

  python3 db/build_sql.py csv FILE.csv --place "Name" --area Wanowrie [--type food]
                                   [--category Café] [--sample] [--out out.sql]
      Turns one review CSV (columns: date,rating,platform,name,review,replied,
      the same as spreadsheets/reviews-template.csv) into SQL. Safe to run
      twice: a review already in the database is skipped.

Load a file into the live database with:
  npx wrangler d1 execute asli-feedback --remote --file=db/seed/01_reference.sql
"""
import argparse, csv, hashlib, json, re, sys
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TODAY = date.today().isoformat()

SOURCES = [  # code, name, kind, weight
    ("google", "Google", "platform", 1.0),
    ("zomato", "Zomato", "platform", 1.0),
    ("swiggy", "Swiggy", "platform", 1.0),
    ("justdial", "Justdial", "platform", 1.0),
    ("practo", "Practo", "platform", 1.0),
    ("asli_user", "Asli user review", "asli", 1.0),
    ("survey", "Feedback survey / QR form", "survey", 1.0),
    ("manual", "Entered by our team", "manual", 1.0),
    ("asli_combined", "All platforms combined", "combined", 1.0),
]
TYPES = [("food", "Cafés and restaurants"), ("stall", "Food stands"), ("med", "Medical stores"),
         ("gro", "Grocery"), ("dent", "Dentists"), ("carp", "Carpenters")]

# Same questions as the Asli "add a place" form (home/find.html), with a short code and theme.
CHECKLIST = {
    "food": [("clean", "Tables and washroom were clean", "hygiene"), ("fast", "Food came within 20 minutes", "wait"),
             ("polite", "Staff were polite and helpful", "service"), ("clear_price", "Menu prices were clear, no surprise charges", "price"),
             ("fresh", "Food was fresh and hot", "food"), ("family", "Good for families", "ambience"),
             ("reach", "Parking or easy to reach", "ambience")],
    "stall": [("clean", "Stand and utensils looked clean", "hygiene"), ("fresh", "Ingredients looked fresh", "food"),
              ("fast", "Served within 10 minutes", "wait"), ("fair_price", "Price felt fair for the plate", "price"),
              ("water_bin", "Drinking water or dustbin nearby", "hygiene"), ("again", "Would eat here again", "food")],
    "med": [("in_stock", "They had the medicine I needed", "stock"), ("advice", "Pharmacist gave useful advice", "service"),
            ("bill", "Gave a proper printed bill", "price"), ("discount", "Offered a discount", "price"),
            ("delivery", "Home delivery available", "service"), ("late", "Open late or 24 hours", "service")],
    "gro": [("fresh", "Fruits and vegetables were fresh", "food"), ("in_stock", "Everything I wanted was in stock", "stock"),
            ("quick_bill", "Billing was quick", "wait"), ("delivery", "Home delivery came on time", "wait"),
            ("fair_price", "Prices were fair", "price"), ("upi", "Accepts UPI", "service")],
    "dent": [("on_time", "Seen within 15 minutes of my appointment", "wait"), ("gentle", "Treatment was painless or gentle", "service"),
             ("fees_clear", "Fees were explained before treatment", "price"), ("clean", "Clinic and tools looked clean", "hygiene"),
             ("same_day", "Same-day appointment was possible", "wait"), ("explained", "Doctor explained every step", "service")],
    "carp": [("replied", "Replied within a day", "service"), ("quote", "Gave a written quote", "price"),
             ("quote_kept", "Final bill matched the quote", "price"), ("on_time", "Finished on the promised date", "wait"),
             ("finish", "Neat finish and good material", "quality"), ("cleanup", "Cleaned up after the work", "service")],
}

# Simple keyword rules for themes. 1-3 stars = complaint, 4-5 = praise (same rule as the KPI template).
THEMES = {
    "food": r"food|taste|tasty|tasteless|dish|biryani|coffee|latte|chai|tea|pizza|burger|menu|portion|fresh|cold|stale|spicy|delicious|flavou?r",
    "service": r"service|staff|waiter|rude|polite|friendly|manager|owner|behaviou?r|attitude|helpful",
    "price": r"price|expensive|cheap|costly|overpriced|value|bill|charge|money|rate|affordable",
    "ambience": r"ambien|music|loud|noise|seating|decor|vibe|crowd|parking|view|atmosphere|space",
    "wait": r"wait|slow|late|delay|quick|fast|long time|minutes|took ages|queue",
    "hygiene": r"clean|dirty|hygien|unhygien|washroom|toilet|smell|cockroach|fly|flies|hair|crockery",
}
THEME_RE = {k: re.compile(v, re.I) for k, v in THEMES.items()}


def q(v):
    """SQL literal."""
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def fingerprint(*parts):
    return hashlib.sha1("|".join(str(p or "").strip().lower() for p in parts).encode()).hexdigest()


def parse_date(s):
    s = (s or "").strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%m/%d/%Y", "%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(s, fmt).date().isoformat()
        except ValueError:
            pass
    return None


def yes_no(s):
    s = (s or "").strip().lower()
    return 1 if s in ("yes", "y", "1", "true") else 0 if s in ("no", "n", "0", "false") else None


def themes_for(text, rating):
    if not text or not rating:
        return []
    sent = 1 if rating >= 4 else -1
    return [(t, sent) for t, rx in THEME_RE.items() if rx.search(text)]


def chunks(rows, n):
    for i in range(0, len(rows), n):
        yield rows[i:i + n]


def insert(table, cols, rows, conflict="OR IGNORE", size=200):
    out = []
    for part in chunks(rows, size):
        vals = ",\n".join("(" + ",".join(q(v) for v in r) + ")" for r in part)
        out.append(f"INSERT {conflict} INTO {table} ({','.join(cols)}) VALUES\n{vals};")
    return out


def src(code):
    return str([c for c, *_ in SOURCES].index(code) + 1)  # sources get fixed ids 1..n


def place_ref(slug):
    return f"(SELECT id FROM places WHERE slug={q(slug)})"


def reference_sql():
    out = insert("sources", ["id", "code", "name", "kind", "weight"], [(i + 1, *r) for i, r in enumerate(SOURCES)])
    out += insert("place_types", ["code", "name"], TYPES)
    rows = [(t, c, qn, th) for t, items in CHECKLIST.items() for c, qn, th in items]
    out += insert("checklist_items", ["place_type", "code", "question", "theme"], rows)
    return out


def market_sql():
    """The 390 FICTIONAL listings behind the Asli demo. Loaded with is_sample=1."""
    js = (ROOT / "home" / "market-data.js").read_text(encoding="utf-8")
    data = json.loads(js[js.index("["): js.rindex("]") + 1])
    places, snaps, kpis, ids = [], [], [], {}
    # h / vol hold 12 monthly values, oldest first, ending with the current month.
    end = date.today().replace(day=1)
    months = []
    for i in range(11, -1, -1):
        m = end.month - i
        y = end.year + (m - 1) // 12
        months.append(date(y, (m - 1) % 12 + 1, 1).isoformat())
    for p in data:
        slug = "asli-" + p["tk"].lower()
        price = p.get("two") or p.get("k", {}).get("plate")
        ids[slug] = 1000 + len(ids)  # sample listings get fixed ids 1000-1389
        places.append((ids[slug], slug, p["n"], p["sec"], p.get("c"), p.get("a"), price, "listed", 1, "import"))
        for code, key in (("google", "g"), ("zomato", "z"), ("swiggy", "s")):
            if p.get(key) is not None:
                snaps.append((slug, code, months[-1], p[key], None, None))
        for m, r, v in zip(months, p.get("h", []), p.get("vol", [])):
            snaps.append((slug, "asli_combined", m, r, None, v))
        for k, v in (p.get("k") or {}).items():
            kpis.append((slug, k, months[-1], v, "sample"))
    out = insert("places", ["id", "slug", "name", "type", "category", "area", "price_level", "status", "is_sample", "added_by"], places)
    for part in chunks(snaps, 300):
        vals = ",\n".join(f"({ids[s]},{src(c)},{q(d)},{q(r)},{q(n)},{q(v)})" for s, c, d, r, n, v in part)
        out.append(f"INSERT OR IGNORE INTO rating_snapshots (place_id,source_id,as_of,rating,review_count,new_reviews) VALUES\n{vals};")
    for part in chunks(kpis, 300):
        vals = ",\n".join(f"({ids[s]},{q(k)},{q(d)},{q(v)},{q(m)})" for s, k, d, v, m in part)
        out.append(f"INSERT OR IGNORE INTO kpi_values (place_id,kpi,as_of,value,source) VALUES\n{vals};")
    out.append(f"INSERT INTO imports (label,rows_added,note) VALUES ('market-data.js',{len(places)},'fictional demo listings, is_sample=1');")
    return out


def csv_sql(path, place, area, ptype="food", category=None, sample=False, address=None, snapshot=None):
    slug = slugify(place)
    out = [f"INSERT OR IGNORE INTO places (slug,name,type,category,area,address,status,is_sample,added_by) VALUES "
           f"({q(slug)},{q(place)},{q(ptype)},{q(category)},{q(area)},{q(address)},'listed',{int(sample)},'import');"]
    if snapshot:  # (source, as_of, rating, count)
        s, d, r, n = snapshot
        out.append(f"INSERT OR REPLACE INTO rating_snapshots (place_id,source_id,as_of,rating,review_count) VALUES "
                   f"({place_ref(slug)},{src(s)},{q(d)},{q(r)},{q(n)});")
    n = 0
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            row = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
            try:
                rating = int(float(row.get("rating") or 0)) or None
            except ValueError:
                rating = None
            code = (row.get("platform") or "manual").lower()
            code = code if code in {s[0] for s in SOURCES} else "manual"
            d, body, who = parse_date(row.get("date")), row.get("review") or None, row.get("name") or None
            fp = fingerprint(code, slug, who, d, body, rating)
            out.append(f"INSERT OR IGNORE INTO reviews (place_id,source_id,author,rating,body,review_date,replied,is_sample,fingerprint) VALUES "
                       f"({place_ref(slug)},{src(code)},{q(who)},{q(rating)},{q(body)},{q(d)},{q(yes_no(row.get('replied')))},{int(sample)},{q(fp)});")
            for t, s in themes_for(body, rating):
                out.append(f"INSERT OR IGNORE INTO review_tags (review_id,theme,sentiment) SELECT id,{q(t)},{s} FROM reviews WHERE fingerprint={q(fp)};")
            n += 1
    out.append(f"INSERT INTO imports (label,rows_added,note) VALUES ({q(Path(path).name)},{n},{q('place ' + place)});")
    return out


def write(path, stmts):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(stmts) + "\n", encoding="utf-8")
    print(f"wrote {path} ({len(stmts)} statements)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("seed")
    c = sub.add_parser("csv")
    c.add_argument("file")
    c.add_argument("--place", required=True)
    c.add_argument("--area", required=True)
    c.add_argument("--type", default="food", choices=[t for t, _ in TYPES])
    c.add_argument("--category")
    c.add_argument("--address")
    c.add_argument("--sample", action="store_true", help="mark as made-up demo data")
    c.add_argument("--out")
    a = ap.parse_args()
    seed = ROOT / "db" / "seed"
    if a.cmd == "seed":
        write(seed / "01_reference.sql", reference_sql())
        write(seed / "02_market_sample.sql", market_sql())
        write(seed / "03_green_sampan.sql", csv_sql(
            ROOT / "spreadsheets" / "green-sampan-reviews.csv", "Green SAMPAN Restaurant", "Wanowrie",
            category="Restaurant", address="Jambhulkar Chowk, Wanowrie, Pune",
            snapshot=("google", "2026-11-30", 4.0, 2601)))
        write(seed / "04_example_sample.sql", csv_sql(
            ROOT / "spreadsheets" / "example-reviews.csv", "Sample Bistro", "Example Street",
            category="Café", sample=True))
    else:
        out = Path(a.out) if a.out else Path(a.file).with_suffix(".sql")
        write(out.resolve(), csv_sql(a.file, a.place, a.area, a.type, a.category, a.sample, a.address))


if __name__ == "__main__":
    sys.exit(main())

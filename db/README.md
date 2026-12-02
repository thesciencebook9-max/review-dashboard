# Asli feedback database

One place that collects every review and rating we gather, so we can grade the market later (Asli score, area rank, Market Index).

It is a free Cloudflare D1 database called **asli-feedback** (id `718cd254-66b1-431a-b1be-ef37339c1b07`, Asia region). It is private: only your Cloudflare account and the Asli Worker can read or write it.

## What is stored

| Table | One row per | Example |
|---|---|---|
| `places` | business | Green SAMPAN Restaurant, food, Wanowrie |
| `sources` | where feedback came from | Google, Zomato, Swiggy, Justdial, Practo, Asli user, survey, our team |
| `reviews` | individual review | 1★ "food was tasteless…", Google, 2026-11-27, replied yes |
| `review_tags` | theme found in a review | food −1 (complaint), service +1 (praise) |
| `rating_snapshots` | headline rating on a date | Google 4.0 from 2,601 reviews on 2026-11-30 |
| `checklist_items` / `checklist_answers` | yes/no question, and each customer's tick | "Food came within 20 minutes": yes |
| `kpi_values` | measured number on a date | wait 19 min, reply 47 % |
| `submissions` | thing sent in through the Asli page | new place, ₹50 credit, pending |
| `imports` | each data load | green-sampan-reviews.csv, 130 rows |

Made-up demo data is marked `is_sample = 1` and left out of the real scores.

## Ready-made scores (views)

- `v_asli_score`: each place's Asli score (platform ratings weighted by review count, plus checked Asli user reviews).
- `v_area_rank`: rank of each place inside its area and type.
- `v_market_grade_all`: average score, lowest and highest for each area and type (the market grade).
- `v_review_stats`: reviews in the last 90 days, share of 1–2★, reply rate.
- `v_theme_mix`: complaints and praise per theme for an area.
- `v_checklist_rate`: how often customers tick each checklist question.
- `v_suspicious_reviews`: the same text posted more than once at one place (possible fake reviews).

Views ending in `_all` include sample data; the others are real data only.

## Everyday jobs

Add a review CSV (same columns as `spreadsheets/reviews-template.csv`):

```bash
python3 db/build_sql.py csv my-cafe.csv --place "My Cafe" --area Wanowrie --category Café
npx wrangler d1 execute asli-feedback --remote --file=my-cafe.sql
```

Loading the same file twice is safe: reviews already in the database are skipped.

Record this week's headline ratings (do it every Sunday so trends build up):

```sql
INSERT OR REPLACE INTO rating_snapshots (place_id, source_id, as_of, rating, review_count)
VALUES ((SELECT id FROM places WHERE slug='green-sampan-restaurant'), 1, '2026-12-06', 4.0, 2610);
```

See new places waiting for a check, then approve one:

```sql
SELECT s.id, p.name, p.area, p.address, r.rating, r.body, s.submitter, s.mobile, s.credit
FROM submissions s JOIN places p ON p.id = s.place_id LEFT JOIN reviews r ON r.id = s.review_id
WHERE s.status = 'pending' ORDER BY s.created_at;

-- approve submission 12
UPDATE submissions SET status='approved', decided_at=datetime('now') WHERE id=12;
UPDATE reviews SET status='ok' WHERE id=(SELECT review_id FROM submissions WHERE id=12);
UPDATE places SET status='listed' WHERE id=(SELECT place_id FROM submissions WHERE id=12);
```

Run any query with `npx wrangler d1 execute asli-feedback --remote --command="SELECT * FROM v_area_rank"`, or in the Cloudflare dashboard under Storage & Databases → D1 → asli-feedback → Console.

## Turning on the Asli form

The Asli "add a place" and "write a review" forms already send to the database, but only once the Worker is live:

1. Deploy the Worker (steps in `asli-worker/README.md`). `wrangler.toml` already connects it to the database.
2. In `home/guide-lib.js` set `G.DB_API = 'https://asli.<you>.workers.dev/feedback'` and push.

Until then the forms keep saving in the visitor's browser only, as before.

What the Worker does with a submission: checks the fields (same rules as the form), limits each visitor to 10 a day and each mobile number to 5 new places a month, gives no credit if the place already exists, saves the place as `pending`, the review, the checklist ticks and the credit claim. Mobile numbers are stored only in `submissions`, for paying credit.

## Rebuilding from scratch

```bash
python3 db/build_sql.py seed            # writes db/seed/*.sql from the files in this repo
npx wrangler d1 execute asli-feedback --remote --file=db/schema.sql
npx wrangler d1 execute asli-feedback --remote --file=db/seed/01_reference.sql
npx wrangler d1 execute asli-feedback --remote --file=db/seed/03_green_sampan.sql
```

`02_market_sample.sql` (the 390 made-up Asli listings) and `04_example_sample.sql` are for testing only. The live database does not include them.

# Give each prospect their own review dashboard (free, no login)

This repository is your whole website. It's hosted free with GitHub Pages at **https://thesciencebook9-max.github.io/review-dashboard/** once Pages is turned on (Settings > Pages > Branch `main`, `/ (root)` > Save).

Files:

- `index.html`: the dashboard
- `make.html`: your page for adding a prospect
- `prospects/`: one small file per prospect, holding their reviews

Nobody needs a Claude account to open it.

## Set up the site once (Netlify Drop, about 2 minutes)
1. Download the `export` folder to your computer.
2. Go to **app.netlify.com/drop** and sign up for free.
3. Drag the `export` folder onto the page. You get a link like `https://random-name-123.netlify.app`.
4. Optional: go to Site configuration > Change site name, for example `cafe-reviews-demo`.

Check that it works: `https://thesciencebook9-max.github.io/review-dashboard/?p=example` shows a fictional "Sample Bistro".

**GitHub Pages instead:** make a public repository, upload everything inside `export` (keeping the `prospects` folder), then go to Settings > Pages > Branch `main`, `/ (root)`, and Save. Your site will be at `https://YOUR-USERNAME.github.io/REPO-NAME/`.

## Add a prospect (about 5 minutes each)
1. **Collect their reviews** in a spreadsheet with these columns: `date, rating, platform, name, review, replied`. Start from `spreadsheets/reviews-template.csv`, or see `spreadsheets/example-reviews.csv` for an example. Only date and rating are required. Aim for 30 or more reviews from the last 3 months so the charts fill out.
2. Open **`https://thesciencebook9-max.github.io/review-dashboard/make.html`**. Type the café's name, select the spreadsheet table including the headings, copy it, and paste it in.
3. Click **Preview dashboard** to check it, then click **Download file**.
4. Upload the downloaded file (for example `blue-door-cafe.json`) to the `prospects` folder: on GitHub open `prospects`, click Add file > Upload files, then Commit. (On Netlify: put it in `prospects/` on your computer.)
5. Wait about a minute for GitHub Pages to update. (On Netlify: open your site > **Deploys** and drag the folder in again.)
6. Send the link the page shows you, for example `https://thesciencebook9-max.github.io/review-dashboard/?p=blue-door-cafe`.

Each prospect only sees their own link. Surnames are shortened by default (Priya Sharma becomes Priya S.).

## Good to know
- Themes like "Wait time" or "Coffee" are picked up from English keywords in the review text. Reviews in other languages still count toward ratings and charts.
- "Today" on the dashboard means the date of the newest review in the file, so a dashboard still makes sense if the prospect opens it a week later.
- Without `?p=`, the page shows the fictional Copper Kettle Café. `?cafe=Some+Name` still works for a quick demo with sample data.

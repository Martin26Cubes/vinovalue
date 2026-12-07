# Vino Value

A mobile-first web app prototype for researching, tracking and managing fine wine as an investment,
for people putting a few thousand euros into wine.

**Prototype.** All prices, price histories, projections, blogs, posts, groups and members are invented sample
data (as of Dec 2026). Nothing here is real market data or financial advice. Accounts live only in the
visitor's browser (localStorage); there is no server and no money moves.

## Features

- **Accounts**: sign up, log in, log out, delete account, a one-tap demo account, and a 6-step investor
  profile (budget, horizon, goal, storage, experience, optional sample cellar).
- **Home**: an introduction to wine investing, an illustrative Fine Wine Index (5–50 years), regional
  10-year performance, how it works, costs, and short "learn" articles.
- **Search**: 45 investment-grade wines, filter by region, grape, vintage and type, free-text search,
  sort, and price change over 1/5/10/20 years. Wine pages chart prices over 1Y–50Y, Max, or any
  custom from/to years, with a 10-year outlook, watchlist and a simulated buy request.
- **Cellar**: catalogue wines you own (from the catalogue or by hand) with quantity, price paid, date,
  location (bonded warehouse, merchant storage, home), bin, rating and tasting note. Request delivery
  of stored bottles, follow the delivery and move received bottles to the home cellar.
- **Portfolio**: estimated value and gain, value history up to 50 years back, a 10-year projected
  range (cautious/central/optimistic), allocation by region, and a Sell button per holding with a
  broker or auction sell request, a simulated offer and acceptance.
- **Community**: follow blogs, read a feed of their posts, join and leave chat groups, post messages,
  and create your own group.

## Tech

Plain HTML, CSS and JavaScript. No build step, no dependencies at runtime (Google Fonts only).
Hash routing (`#home`, `#wine-lb16`, ...), so it works on any static host without rewrite rules.

```
index.html               app entry
assets/css/app.css       styles (light and dark)
assets/js/data.js        mock data and price-series generator
assets/js/store.js       front-end accounts and per-user data (localStorage)
assets/js/charts.js      SVG line chart with projection band and tooltips
assets/js/app.js         screens, routing and interactions
.htaccess                HTTPS redirect, security headers, caching (Apache / Hostinger)
manifest.webmanifest     add-to-home-screen support
tests/                   Playwright walk-through as an iPhone 16 user, and regression checks
```

## Run locally

```
npx http-server -p 8080 .
# open http://localhost:8080
```

## Tests

```
npm i -D playwright && npx playwright install chromium
npx http-server -p 8080 . &
node tests/e2e.cjs http://127.0.0.1:8080/
node tests/regressions.cjs http://127.0.0.1:8080/
```

Deployment: see [DEPLOY.md](DEPLOY.md).

# Vital — Fitness, Hydration & Vitamins

A mobile-first web app that runs entirely in the browser — no backend, no build step.
All data is stored on your device (localStorage), with export/import backup.

**Fitness** — log workouts from a built-in exercise database (or create your own).
An interactive body map (male/female, front/back) heats up the muscles you've
trained this week, and tapping any muscle shows its training history. Calorie
and step tracking with weekly charts included.

**Hydration** — a glass that fills with an animated water wave as you log drinks
throughout the day, with quick-add buttons and a 7-day chart.

**Vitamins** — a daily supplement checklist with streaks and a 7-day history grid.

## Setting it up on GitHub Pages

1. Merge this branch into `main`.
2. In the repo go to **Settings → Pages** and under **Build and deployment**
   set **Source** to **GitHub Actions**.
3. Push to `main` (or re-run the "Deploy to GitHub Pages" workflow). The site
   will be live at `https://<username>.github.io/fitness/`.

## Install it on your iPhone

1. Open the site in **Safari**.
2. Tap the **Share** button → **Add to Home Screen** → **Add**.
3. It launches full-screen like a native app, with its own icon, and works
   offline after the first visit (service worker cache).

Since data lives in the browser, use **Settings (gear) → Export data** now and
then to save a backup file, and **Import data** to restore it.

## Development

It's a static site — serve the folder and open it:

```
python3 -m http.server 8000
# → http://localhost:8000
```

- `index.html` — app shell (three pages + bottom tabs)
- `css/style.css` — styles, light & dark theme
- `js/body.js` — parameterized SVG body map (male/female × front/back)
- `js/exercises.js` — muscle groups + exercise database
- `js/charts.js` — small SVG bar-chart helper
- `js/app.js` — state, storage, pages, sheets
- `sw.js`, `manifest.webmanifest`, `icons/` — PWA install & offline support

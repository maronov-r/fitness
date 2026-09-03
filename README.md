# CHIMERA — Avatar-Centric Fitness Tracker (prototype)

Single-file, gamified fitness tracker prototype built around **Avatar-Centric Progression and Home Base Gym Mapping**.
Every logged set immediately fuels a holographic avatar and lights up the station it was performed at.

## Run

Open `index.html` in a browser. No build step. Tailwind CSS and fonts load from CDN; all logic is vanilla JS.
Progress is persisted in `localStorage`.

## Features

- **Home Base Grid** — isometric blueprint grid. Arm a station from the tray and tap a tile, or drag a tray item onto the grid. Drag placed stations to rearrange. Logged stations turn molten orange and pulse.
- **Digital Chimera avatar** — male / female parametric SVG silhouette with front / back views and 12 muscle groups (chest, traps, lats, delts, biceps, triceps, abs, obliques, quads, hamstrings, glutes, calves).
- **Tiered activation** — L1 Genesis (cyan) → L2 Activated (molten orange) → L3 Sustained (solar gold, 3+ sessions) → L4 Elite (obsidian crimson, 6+ sessions).
- **Decay** — each day of inactivity cools muscle heat; tiers regress toward Genesis. Use **+1 Day** to simulate.
- **Energy transfer** — logging a workout fires an animated particle arc from the station to each target muscle, with impact bursts, screen flash, WebAudio sound, vibration haptics and an animated XP counter.
- **Header / dock** — level, XP bar, streak, total volume, gender switch, Log Set button, station tray and activity feed.

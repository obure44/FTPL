# FTPL — Fantasy Team Premier League

A modern, interactive fantasy football web platform built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Lucide Icons**, and **Recharts**.

FTPL takes inspiration from the visual language of classic fantasy football platforms and introduces a **Group-Based Scoring System** where every player in a 15-man squad belongs to a 2- or 3-player group with dynamic grading multipliers and post-grading captaincy.

---

## Key Features

- **Dashboard (Home):** Live Gameweek deadline countdown, Total Points, Overall & Gameweek Rank, Team Value, Bank Balance, Group Performance Summary, Recent Performance chart, and Upcoming Fixtures.
- **My Team:** Interactive mowed-grass football pitch with custom SVG club kits, formation switcher (`3-4-3`, `3-5-2`, `4-3-3`, `4-4-2`, `4-5-1`, `5-3-2`, `5-4-1`), click-to-swap pitch/bench substitutions, Captain (`C`) & Vice-Captain (`VC`) selection, and Pitch/List view toggle.
- **FTPL Groups System:**
  - Organises the 15-man squad into groups of **2 or 3 players** (no individual players outside groups).
  - Enforces **max 3 players per club** in the squad and **no duplicate clubs** inside any group.
  - Assigns each group a distinctive colour and creation-order number, with **reusable group numbers** when a group is disbanded in the Group Studio.
  - Calculates **Group Grade** (`S` to `D`) from average member points, applies the grading multiplier, and adds **Group Captaincy** (`+25%` of raw pre-grading points) post-grading—with automatic **Vice-Captain Group takeover** if the Captain Group records 0 points.
- **Transfers:** Player search, club/position filters, sorting, budget tracking, transfer history, and group-preserving player replacements.
- **Leagues:** Global, Private (create & join via invite code), and Public leagues with an Active vs. Completed Gameweek points display toggle.
- **Fixtures & Statistics:** Matchweek schedule with Fixture Difficulty Ratings (FDR 1–5), expandable match events, player analytics charts, and the 2026/27 Premier League standings table.
- **Points, History & Profile:** Gameweek-by-gameweek group scoring ledger, season progression charts, Medals & Hall of Fame, and a Team Badge & Kit Customiser with a once-per-season cooldown.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite
- **Styling:** Tailwind CSS
- **Icons & Charts:** Lucide React, Recharts

---

## Project Structure

```text
ftpl-website/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx
    ├── index.css
    └── main.tsx
```

---

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Run the development server:**
   ```bash
   npm run dev
   ```

3. **Build for production:**
   ```bash
   npm run build
   ```

---

## Deployment

Deploy the repository directly to **Vercel**, **Netlify**, or **Cloudflare Pages** (build command: `npm run build`, output directory: `dist`).

# Maybelle Cookie Crush

A Candy Crush–style Match-3 browser game built with TanStack Start and deployed on Netlify.

## What It Is

Maybelle Cookie Crush is a fully interactive, client-side Match-3 puzzle game featuring five cookie types, cascading combos, power-ups, and six progressively harder levels across three themed worlds.

## Key Technologies

| Layer | Technology |
|-------|------------|
| Framework | TanStack Start (SSR + file-based routing) |
| Frontend | React 19, TypeScript 5.7 (strict) |
| Styling | Tailwind CSS 4 |
| Build | Vite 7 |
| Deployment | Netlify |

## Gameplay

- **8×8 grid** — swap adjacent cookies to match 3 or more of the same type
- **Five cookie types**: Chocolate Chip 🍪, Oat 🌾, Peanut Butter 🥜, Double Chocolate 🍫, Energy ⚡
- **Gravity & cascades** — cleared cookies fall and refill, triggering combo chains
- **Power-ups**:
  - Match 4 → 💥 Cookie Crumble (clears a full row or column)
  - Match 5 → ⭐ Super Cookie (clears 3×3 area)
  - L/T/Plus shape → 🌟 Energy Blast (clears cross pattern)
- **Six levels** across three themes: 2PM Office Slump, School Pickup Rush, Evening Sofa Cravings
- Score targets increase with each level; Level 3 and 6 are timed

## Running Locally

```bash
npm install
npm run dev
```

The dev server runs on [http://localhost:3000](http://localhost:3000).

## Building for Production

```bash
npm run build
```

Output goes to `dist/client/` and is served via Netlify's CDN.

# CrapsCount — Craps Payout Trainer

A mobile-first PWA for learning every craps payout cold, in both standard and crapless craps. Runs in any browser and installs to an iOS/Android home screen as a standalone app. Sister app to [CardCount](https://github.com/MMusto/CardCount).

**Live app: <https://mmusto.github.io/CrapsCount/>** — deployed automatically from `main` via GitHub Actions (`.github/workflows/deploy.yml`).

## Modes

- **Payout Drill** — flashcard reps. You're shown a bet, its amount, the puck (come-out or point) and the dice. Enter what the dealer pays on a numpad. Instant grading with the dealer's mental math ("$30 ÷ 6 × 7 = $35"), streaks, per-answer timing, and a miss review. Choose which bet families to drill, bet sizes (table min / mid / high roller / mixed), and whether losing or no-action rolls are mixed in (answer "No pay").
- **Table Practice** — a full craps layout. Place bets on the pass line, don'ts, come/don't come with odds, place/buy/lay, field, hardways and every one-roll prop, then roll. With **Quiz payouts** on, every winning bet pauses the game and asks what the dealer owes before it's paid. Bets are sized to proper units so wins always pay whole dollars; come bets travel, odds obey the table's max, place/buy/hardways sit out the come-out.
- **Cheat Sheets** — Line & odds, Numbers (place/buy/lay with units and house edge), Props (field, hardways, one-roll props, net-pay tables for horn / horn high / world / C&E), Math (dealer shortcuts, proper units, pay tables), Rules (game flow, dice odds, a best-to-worst house-edge ranking, stickman calls). Also available mid-drill and mid-game from the 📖 button.
- **Settings** — standard or crapless, max odds (2x, 3-4-5x, 5x, 10x, 20x, 100x), table minimum, which field number pays triple, vig on wins only vs up front, 30:1 vs "30 for 1" props, and whether place/buy/hardways work on the come-out. Lifetime per-family accuracy lives here too (the drill setup flags your weakest family).

## What's modeled

Every payout comes from one engine, `src/lib/craps.ts`. Cheat sheets, drill grading and table play all call the same `resolveBet()`, so they can never disagree.

- Pass / don't pass / come / don't come (bar 12), free odds and lay odds at true odds
- Place bets (9:5, 7:5, 7:6; crapless 11:2 on 2/12 and 11:4 on 3/11)
- Buy and lay with a 5% vig (min $1, rounded down), charged up front or on wins
- Field with configurable 2/12 multipliers; Big 6/8
- Hardways (7:1 / 9:1), any 7, any craps, 2, 3, 11, 12, C&E, horn, horn high, world, hop bets
- Multi-part bets are paid net of their losing parts, exactly as a dealer pays them
- Crapless: 2, 3, 11, 12 become points with 6:1 / 3:1 odds; no don't bets; 11 is not a come-out winner
- House edge per bet, computed from the payout tables for the current configuration

Payouts are the **net winnings** — the original bet is never included in the answer.

## Development

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # production build + service worker in dist/
npm run preview  # serve the production build
```

Deploys to GitHub Pages from `main` via `.github/workflows/deploy.yml` (Vite `base` is `/CrapsCount/` for builds, `/` in dev).

## Using on iOS

Open <https://mmusto.github.io/CrapsCount/> in Safari, then **Share → Add to Home Screen**. It launches fullscreen with its own icon and works offline after the first load.

## Code layout

```
src/lib/dice.ts        dice, ways, stickman calls
src/lib/craps.ts       config, payout ratios, resolveBet() engine, house edge (single source of truth)
src/lib/drill.ts       question generator for the payout drill
src/lib/storage.ts     localStorage for config, lifetime stats, drill settings
src/components/        Dice, NumPad, Puck, cheat-sheet content + bottom sheet
src/views/             PayoutDrill, TablePlay, Settings
```

## Ideas for later

- Dealer mode: pay several players' bets on one roll, with a total-owed question
- Press / same-bet / take-down shortcuts and "buy the 4 and 10" auto-conversion
- Side bets (Fire bet, All-Tall-Small, Repeater) as a reference tab
- Speed mode with a per-question shot clock
- Export / share lifetime stats

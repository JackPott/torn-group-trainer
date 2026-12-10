# Group Attack Trainer

Personal project. A single web page that lets one person practise a group attack from the web game Torn (torn.com) by playing three attackers at once against one defender. The point is to get a hands-on feel for sequencing and timing, above all the Distraction mechanic.

Unofficial practice tool. The visuals are a stylised approximation of Torn's attack screen, not a copy.

## Technical

- Next.js 16 (App Router), React 19, TypeScript. See @AGENTS.md: this Next.js version has breaking changes, so read the bundled docs before using framework APIs.
- Entirely client side. No backend, no persistence, no API calls.
- Node 24 (`.nvmrc`). The machine's old default was Node 12, which breaks npm outright; run `nvm use` first if npm crashes on startup.
- Hosted on Vercel. All testing and debugging is local.
- Desktop only. The three-column layout has a 1180px minimum width by design.
- No test framework. `npm run simulate` is the check on game balance; `npx tsc --noEmit` and `npm run build` are the checks on code.

Commands: `npm run dev`, `npm run build`, `npm run simulate [defenderLife]`.

## Layout

- `lib/config.ts`: every tunable number. Fighters, loadouts, weapon stats, temp effects, body parts and armour coverage, turn and timer limits.
- `lib/engine.ts`: the whole fight model as pure functions over an immutable `FightState`. Time (`now`, ms) and the random source are passed in, so it runs identically in the browser and in the simulator. No React in here.
- `scripts/simulate.ts`: Monte Carlo runs of scripted sequences, reporting win rate and assistants lost.
- `app/page.tsx`: owns config, fight state and the 100ms clock tick.
- `components/AttackScreen.tsx`: one attacker's view of the fight. `Debrief.tsx`: post-fight coaching. `FightLog.tsx`: combined log. `Settings.tsx`: stats and life overrides.
- `wiki/`: local, gitignored copies of Torn wiki pages, forum threads and the TornStats calculator source. This is the source of truth for mechanics; the live wiki and forums refuse automated fetches.

## Game model

Change mechanics only with a source in `wiki/` or an instruction from the user, and re-run the simulation afterwards.

### Distraction (`wiki/distraction.md`)

- Personal to each attacker: the number of *other unique players* who made an aggressive action in the last 30 seconds, since this attacker's own last aggressive action. Capped at 25.
- Any aggressive action by an attacker resets that attacker's level to 0. Throwing a temp counts. Reloading does not count and does not reset.
- Suppression: defender Defense and Dexterity are multiplied by 1 / 2^level, from that attacker's point of view.
- Aggression: the defender gets a turn back with probability 1 / (level + 1). It is not a Strength or Speed reduction.
- The level used for both effects is the one in force before the action resets it.

### Turns and fight limits (`wiki/attack.md`)

- 25 turns per attacker, one-second cooldown between an attacker's turns, five-minute fight limit (timeout counts as a loss).
- Every turn invites a reply from the defender, temps included (confirmed by the user). A temp's debuff is already in play for the reply to that throw.
- The defender only ever uses their primary weapon.
- Any attacker can start the fight; the others then join.
- Outcome hangs on the Main Attacker: lost when Main dies, stalemate when Main runs out of turns, won when the defender reaches 0 life. Assistants dying does not end the fight, and their debuffs and distraction ticks persist.

### Hit chance and damage (`wiki/forum_attack_guide.md`, `wiki/proxiquality.html`)

- Hit chance from the speed to dexterity ratio, then modified by weapon accuracy. Mitigation from the defense to strength ratio. Both match the TornStats calculator source and the 40-row table in `wiki/forum_damage.md`.
- Base damage `7 * log10(STR/10)^2 + 27 * log10(STR/10) + 30` is a **head-shot** value. Other locations scale down from it: critical 3.5, chest/stomach/groin 2, arms/legs 1, hands/feet 0.7, each divided by 3.5.
- Weapon multiplier is displayed damage / 10.
- 12% critical rate. Criticals split head/throat/heart 80/10/10; other hits split chest 25, stomach 20, legs 20, arms 10, hands 10, feet 10, groin 5.
- Armour applies per body part with the Combat set's coverage (`wiki/armour.md`): throat uncovered, head about 67%, arms about 23%, everything else 100%. Rating 40.5.
- Weapon damage and accuracy are midpoints of the ranges in `wiki/weapons.md`.

### Temps (`wiki/temps.md`)

- Smoke Grenade: Smoked, Speed to 1/3 for 120-180s.
- Tear Gas: Gassed, Dexterity to 1/3 for 120-180s.
- Flash Grenade: Blinded, Speed to 1/5 for 15-20s.
- Effects multiply with each other and with Distraction. Temps always land.

### Not sourced

- ±5% random damage variance per hit. Variance exists in the game but no source gives its size.
- All life values are nominal.
- Fists and kick are not implemented.

## Scenario

Everyone wears a full Combat armour set. Stats are split evenly across the four battle stats.

| | Total stats | Life | Primary | Secondary | Melee | Temp |
| --- | --- | --- | --- | --- | --- | --- |
| Defender | 1b | 2,000 | M4A1 Colt Carbine | Beretta 92FS | Diamond Bladed Knife | none |
| Main Attacker | 250m | 5,000 | 9mm Uzi | Beretta 92FS | Diamond Bladed Knife | Flash Grenade |
| Assistant 1 | 1m | 350 | Ithaca 37 | Beretta 92FS | Diamond Bladed Knife | Smoke Grenade |
| Assistant 2 | 1m | 350 | P90 | Beretta 92FS | Diamond Bladed Knife | Tear Gas |

Two life values are tuned, not realistic:

- Defender life is 2,000 so the happy path wins about half the time. At a realistic 7,500 nothing wins.
- Assistant life is 350 so any reply from the defender kills them, whatever the hit location.

### What the simulation shows

4,000 fights per sequence, Main using the knife once a second afterwards:

| Sequence | Main wins | Assistants lost (of 2) |
| --- | --- | --- |
| Flash, smoke, gas, Main attacks | 86% | 0.8 |
| Smoke, gas, flash, Main attacks | 84% | 1.5 |
| Smoke, gas, Main attacks (happy path) | 50% | 1.5 |
| Smoke's distraction expires before gas | 42% | 2.0 |
| Smoke only | 7% | 1.0 |
| No temps | 1% | 0 |

Lessons the trainer should keep teaching:

- Distraction only boosts the first strike after it builds; Main's own action resets it. After that the fight is carried by Smoked and Gassed.
- Spending built-up distraction on a temp wastes it. Main's Flash belongs before the assistants act, or not at all. The debrief flags a Flash thrown at a non-zero level.
- The first assistant to throw has no distraction, so the defender always replies and kills them. Later throwers are protected by the 1 / (level + 1) reply chance.
- An assistant using a normal weapon dies.

## UI behaviour

- Three columns: Main Attacker, Assistant 1, Assistant 2, each showing the defender from that attacker's point of view.
- Start Fight shows on every screen until someone starts; the rest then show Join Fight.
- The distraction badge (blue dotted circle, left of the arena) shows the level and a countdown to when it next drops.
- Trainer aids that the real game does not show: per-weapon chance to hit, the defender's reply chance, and debuff countdowns.
- When the fight ends the clock and all timers freeze. On a win, surviving attackers see "DEFENDER WAS TAKEN DOWN"; dead attackers see "YOU WERE TAKEN DOWN".
- Settings can override total stats and life for defender, Main and assistants. Applying resets the fight.

## Ideas not built

- Alternating-hits scenario: two or three attackers of similar size trading hits to keep distraction up. It would make a lapsed distraction window cost more than it does today.

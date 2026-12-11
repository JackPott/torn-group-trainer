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

Commands: `npm run dev`, `npm run build`, `npm run simulate`. The simulator reads `lib/config.ts`; override values for one run with `npm run simulate -- defStats=750e6 mainLife=5000` (keys: `defStats`, `defLife`, `mainStats`, `mainLife`, `assistStats`, `assistLife`, `trials`).

## Layout

- `lib/config.ts`: every tunable number. Fighters, loadouts, weapon stats, temp effects, body parts and armour coverage, turn and timer limits.
- `lib/engine.ts`: the whole fight model as pure functions over an immutable `FightState`. Time (`now`, ms) and the random source are passed in, so it runs identically in the browser and in the simulator. No React in here.
- `scripts/simulate.ts`: Monte Carlo runs of scripted sequences at the configured values, reporting outcomes and assistants lost.
- `app/page.tsx`: owns config, fight state and the 100ms clock tick.
- `components/AttackScreen.tsx`: one attacker's view of the fight. `Debrief.tsx`: post-fight coaching. `FightLog.tsx`: combined log. `Settings.tsx`: stats and life overrides.
- `wiki/`: local, gitignored copies of Torn wiki pages, forum threads and the TornStats calculator source. This is the source of truth for mechanics; the live wiki and forums refuse automated fetches. `wiki/levelstats.csv` lists real faction members' levels and stats (it names real players: keep it local and out of anything published).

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

### Life (`wiki/life.md`)

- Life runs from 100 at level 1 to 5,000 at level 100; merits raise the cap to 7,500.
- Life values in the scenario are meant to be realistic. Tune balance through stats, not life.

### Not sourced

- ±5% random damage variance per hit. Variance exists in the game but no source gives its size.
- Fists and kick are not implemented.

## Scenario

Everyone wears a full Combat armour set. Stats are split evenly across the four battle stats.

| | Total stats | Life | Primary | Secondary | Melee | Temp |
| --- | --- | --- | --- | --- | --- | --- |
| Defender | 1b | 5,200 | M4A1 Colt Carbine | Beretta 92FS | Diamond Bladed Knife | none |
| Main Attacker | 380m | 4,000 | 9mm Uzi | Beretta 92FS | Diamond Bladed Knife | Flash Grenade |
| Assistant 1 | 1m | 2,500 | Ithaca 37 | Beretta 92FS | Diamond Bladed Knife | Smoke Grenade |
| Assistant 2 | 1m | 2,500 | P90 | Beretta 92FS | Diamond Bladed Knife | Tear Gas |

- Life values are realistic for the levels involved (`wiki/life.md`). The stat totals sit inside the spread in `wiki/levelstats.csv`.
- Main's 360m is the one tuned number: it puts the target sequence at about an 83% win rate (target band 80-85%), leaving room for human error. At 250m (where two distraction stacks bring the defender's Defense and Dexterity level with Main's) it wins 37%; at 300m, 60%; at 375m, 85%.
- A reply from the defender always hits an assistant, usually for 1,200 to 2,100. An assistant survives one reply about 96% of the time and rarely survives two.

### What the simulation shows

4,000 fights per sequence. After the opening Main uses the knife once a second. "Keep attacking" means both assistants knife the defender between each of Main's strikes, which holds Main's distraction at 2.

| Sequence | Main wins | Assistants lost (of 2) |
| --- | --- | --- |
| Flash, smoke, gas, assistants keep attacking (target) | 83% | 1.7 |
| Same, assistants attack every 3s | 81% | 0.8 |
| Flash last, assistants keep attacking | 82% | 1.8 |
| No flash: smoke, gas, assistants keep attacking | 56% | 1.8 |
| Flash, smoke, gas, assistants then idle | 39% | 0.0 |
| Flash only, assistants attack instead of throwing temps | 35% | 1.8 |
| No flash: smoke, gas, assistants then idle | 10% | 0.1 |
| Smoke only | 0% | 0.0 |
| No temps | 0% | 0 |

Lessons the trainer should keep teaching:

- Main's Flash goes first. It blinds the defender for the opening and gives the assistants distraction to throw behind. Skipping it drops the win rate from 83% to 56%.
- An assistant's first action is their temp, thrown under distraction (ideally from Main's Flash). Thrown at level 0 the defender is certain to reply. The temp button warns about this and the debrief flags it.
- Distraction only boosts one strike: an attacker's own action resets it. So after the temps the assistants keep attacking between Main's strikes, even though they cannot hit, to hold Main's counter up. This is the biggest single effect: 83% against 39% when they go idle.
- Assistants attack when their own counter is up, not at level 0. Attacking is survivable, not safe: constant attacking loses nearly both assistants, while attacking every third second loses about one for almost the same win rate.
- Throwing the Flash at a non-zero level spends those stacks on a temp. With assistants keeping the counter up it costs little (82% against 83%), but it leaves the assistants throwing without cover. The debrief still flags it.

## UI behaviour

- Three columns: Main Attacker, Assistant 1, Assistant 2, each showing the defender from that attacker's point of view.
- Start Fight shows on every screen until someone starts; the rest then show Join Fight.
- The distraction badge (blue dotted circle, left of the arena) shows the level and a countdown to when it next drops.
- Trainer aids that the real game does not show: per-weapon chance to hit, the defender's reply chance, debuff countdowns, and a note on each assistant's temp button saying whether it is safe to throw (red warning at distraction 0).
- The debrief checks: Main's Flash thrown, and at level 0; each assistant's temp was their first action and thrown under distraction; Smoked and Gassed at Main's first strike; how many of Main's strikes landed at distraction 2; assistant attacks made at level 0; assistants lost.
- When the fight ends the clock and all timers freeze. On a win, surviving attackers see "DEFENDER WAS TAKEN DOWN"; dead attackers see "YOU WERE TAKEN DOWN".
- Settings can override total stats and life for defender, Main and assistants. Applying resets the fight.

## Ideas not built

- Alternating-hits scenario: two or three attackers of similar size trading hits to keep distraction up, each doing real damage. Today's scenario covers the assistants-as-distraction half of this.

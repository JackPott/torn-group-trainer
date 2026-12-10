// Monte Carlo check of the scenarios in CLAUDE.md. Run: npm run simulate [defenderLife]
import { Config, DEFAULT_CONFIG, Slot } from "../lib/config";
import { act, createFight, join } from "../lib/engine";

type Step = [who: number, slot: Slot, atSec: number];

const scenarios: Record<string, Step[]> = {
  "happy: smoke, gas, main attacks": [[1, "temp", 1], [2, "temp", 3]],
  "best: flash, smoke, gas, main attacks": [[0, "temp", 1], [1, "temp", 2], [2, "temp", 3]],
  "flash last (resets main's distraction)": [[1, "temp", 1], [2, "temp", 2], [0, "temp", 3]],
  "gas first, then smoke": [[2, "temp", 1], [1, "temp", 3]],
  "flash, gas, smoke": [[0, "temp", 1], [2, "temp", 2], [1, "temp", 3]],
  "smoke only": [[1, "temp", 1]],
  "smoke expired before gas (35s gap)": [[1, "temp", 1], [2, "temp", 36]],
  "no temps": [],
};

let assistDeaths = 0;

function run(cfg: Config, steps: Step[], trials: number) {
  let wins = 0;
  assistDeaths = 0;
  for (let i = 0; i < trials; i++) {
    let s = createFight(cfg);
    for (const id of [0, 1, 2]) s = join(s, cfg, id, 0);
    let t = 0;
    for (const [who, slot, at] of steps) {
      t = at * 1000;
      s = act(s, cfg, who, slot, t);
    }
    // Main attacks with the knife once a second until the fight ends.
    while (!s.outcome) {
      t += 1000;
      s = act(s, cfg, 0, "melee", t);
    }
    if (s.outcome === "won") wins++;
    assistDeaths += s.attackers.filter((x, i) => i > 0 && x.life <= 0).length;
  }
  return wins / trials;
}

const lives = process.argv[2] ? [Number(process.argv[2])] : [1000, 1500, 2000, 2500, 3000, 4000, 7500];
console.log("Main attacks with the knife every second after the listed steps.");
for (const life of lives) {
  const cfg: Config = { ...DEFAULT_CONFIG, defender: { ...DEFAULT_CONFIG.defender, life } };
  console.log(`\nDefender life ${life}`);
  for (const [name, steps] of Object.entries(scenarios)) {
    const win = run(cfg, steps, 4000);
    console.log(`  ${(win * 100).toFixed(0).padStart(3)}% win, ${(assistDeaths / 4000).toFixed(2)} assistants lost  ${name}`);
  }
}

// Assistant using a normal weapon should die to the reply.
{
  const cfg = DEFAULT_CONFIG;
  let dead = 0;
  for (let i = 0; i < 2000; i++) {
    let s = createFight(cfg);
    for (const id of [0, 1, 2]) s = join(s, cfg, id, 0);
    s = act(s, cfg, 1, "primary", 1000);
    if (s.attackers[1].life <= 0) dead++;
  }
  console.log(`\nAssistant dies after a normal weapon attack: ${(dead / 20).toFixed(0)}%`);
}

// Monte Carlo check of the scenarios in CLAUDE.md.
// Run: npm run simulate [-- key=value ...]
// Keys override lib/config.ts for one run: defStats, defLife, mainStats, mainLife, assistStats, assistLife, trials.
// Example: npm run simulate -- defStats=750e6 mainLife=5000
import { Config, DEFAULT_CONFIG, Slot } from "../lib/config";
import { act, createFight, FightState, join } from "../lib/engine";

type Step = [who: number, slot: Slot, atSec: number];

interface Scenario {
  name: string;
  /** Scripted opening. Main then attacks with the knife once a second. */
  opening: Step[];
  /** Assistants keep attacking with the knife every this many seconds, to hold Main's distraction up. */
  supportEverySec?: number;
}

const FLASH_FIRST: Step[] = [[0, "temp", 1], [1, "temp", 2], [2, "temp", 3]];

const scenarios: Scenario[] = [
  { name: "target: flash, smoke, gas, then assistants keep attacking", opening: FLASH_FIRST, supportEverySec: 1 },
  { name: "as target, assistants attack every 3s", opening: FLASH_FIRST, supportEverySec: 3 },
  { name: "flash, smoke, gas, assistants then idle", opening: FLASH_FIRST },
  { name: "no flash: smoke, gas, assistants keep attacking", opening: [[1, "temp", 1], [2, "temp", 3]], supportEverySec: 1 },
  { name: "no flash: smoke, gas, assistants then idle", opening: [[1, "temp", 1], [2, "temp", 3]] },
  { name: "flash last (spends Main's distraction on a temp)", opening: [[1, "temp", 1], [2, "temp", 2], [0, "temp", 3]], supportEverySec: 1 },
  { name: "assistants attack instead of throwing temps", opening: [[0, "temp", 1]], supportEverySec: 1 },
  { name: "smoke only", opening: [[1, "temp", 1]] },
  { name: "no temps, Main alone", opening: [] },
];

interface Result {
  outcomes: Record<string, number>;
  assistDeaths: number;
  /** Assistants killed by the reply to their own temp throw. */
  tempDeaths: number;
}

function start(cfg: Config): FightState {
  let s = createFight(cfg);
  for (const id of [0, 1, 2]) s = join(s, cfg, id, 0);
  return s;
}

function run(cfg: Config, sc: Scenario, trials: number): Result {
  const r: Result = { outcomes: {}, assistDeaths: 0, tempDeaths: 0 };
  for (let i = 0; i < trials; i++) {
    let s = start(cfg);
    let t = 0;
    for (const [who, slot, at] of sc.opening) {
      t = at * 1000;
      s = act(s, cfg, who, slot, t);
      if (who > 0 && s.attackers[who].life <= 0) r.tempDeaths++;
    }
    for (let round = 1; !s.outcome; round++) {
      if (sc.supportEverySec && round % sc.supportEverySec === 0) {
        s = act(s, cfg, 1, "melee", t + 400);
        s = act(s, cfg, 2, "melee", t + 700);
      }
      t += 1000;
      s = act(s, cfg, 0, "melee", t);
    }
    r.outcomes[s.outcome!] = (r.outcomes[s.outcome!] ?? 0) + 1;
    r.assistDeaths += s.attackers.filter((x, id) => id > 0 && x.life <= 0).length;
  }
  return r;
}

const overrides = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.split("=");
    return [k, Number(v)];
  }),
);
for (const [k, v] of Object.entries(overrides)) {
  if (!Number.isFinite(v)) throw new Error(`Bad override "${k}": use key=number, for example defStats=750e6`);
}
const d = DEFAULT_CONFIG;
const pick = (key: string, fallback: number) => overrides[key] ?? fallback;
const assist = (i: 1 | 2) => ({
  ...d.attackers[i],
  totalStats: pick("assistStats", d.attackers[i].totalStats),
  life: pick("assistLife", d.attackers[i].life),
});
const cfg: Config = {
  ...d,
  defender: { ...d.defender, totalStats: pick("defStats", d.defender.totalStats), life: pick("defLife", d.defender.life) },
  attackers: [
    { ...d.attackers[0], totalStats: pick("mainStats", d.attackers[0].totalStats), life: pick("mainLife", d.attackers[0].life) },
    assist(1),
    assist(2),
  ],
};
const trials = pick("trials", 4000);

const m = (n: number) => `${(n / 1e6).toLocaleString()}m`;
console.log(
  `Defender ${m(cfg.defender.totalStats)} / ${cfg.defender.life} life. Main ${m(cfg.attackers[0].totalStats)} / ${cfg.attackers[0].life}. ` +
    `Assistants ${m(cfg.attackers[1].totalStats)} / ${cfg.attackers[1].life}. ${trials} fights each.`,
);
console.log("Main attacks with the knife every second after the opening.\n");
console.log(" win  lost  stale  assists lost  lost to own temp throw");
const pct = (n: number | undefined) => `${Math.round(((n ?? 0) / trials) * 100)}%`.padStart(4);
for (const sc of scenarios) {
  const r = run(cfg, sc, trials);
  console.log(
    `${pct(r.outcomes.won)}  ${pct(r.outcomes.lost)}  ${pct(r.outcomes.stalemate)}   ${(r.assistDeaths / trials).toFixed(2).padStart(11)}  ${(r.tempDeaths / trials).toFixed(2).padStart(22)}  ${sc.name}`,
  );
}

// How dangerous is one more action for an assistant? Chance the reply kills
// them, by their distraction level, from full life and after one hit taken.
{
  console.log("\nAssistant attacks once: chance the defender replies, and chance that reply kills them");
  const n = 4000;
  for (const level of [0, 1, 2]) {
    let replies = 0;
    let deadFull = 0;
    let deadHurt = 0;
    for (let i = 0; i < n; i++) {
      let s = start(cfg);
      // Build assistant 1's distraction with actions from the others. Their replies do not touch assistant 1.
      if (level >= 1) s = act(s, cfg, 0, "melee", 1000);
      if (level >= 2) s = act(s, cfg, 2, "melee", 1000);
      if (s.outcome) continue;
      const after = act(s, cfg, 1, "melee", 2000);
      const lost = cfg.attackers[1].life - after.attackers[1].life;
      if (after.attackers[1].taken?.kind !== "info") replies++;
      if (after.attackers[1].life <= 0) deadFull++;
      // Same reply landing on an assistant who has already taken an average body hit.
      if (lost > 0 && lost >= cfg.attackers[1].life / 2) deadHurt++;
    }
    console.log(
      `  distraction ${level}: reply ${Math.round((replies / n) * 100)}%, dies from full life ${Math.round((deadFull / n) * 100)}%, dies from half life ${Math.round((deadHurt / n) * 100)}%`,
    );
  }
}

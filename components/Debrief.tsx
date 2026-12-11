import { Config } from "@/lib/config";
import { FightState } from "@/lib/engine";

const TITLES = { won: "Defender defeated", lost: "Main Attacker was taken down", stalemate: "Stalemate: out of turns", timeout: "Timed out: the fight lasted five minutes" };

interface Check {
  ok: boolean;
  text: string;
}

export default function Debrief({ fight, cfg, onReset }: { fight: FightState; cfg: Config; onReset: () => void }) {
  const first = fight.mainFirstStrike;
  const target = cfg.attackers.length - 1;
  const checks: Check[] = [];

  // Main's Flash: first, before anyone has built distraction for Main.
  const flashAt = fight.mainTempDistraction;
  if (flashAt === null) {
    checks.push({
      ok: false,
      text: "Main never threw the Flash Grenade. Thrown first, it blinds the defender for the opening and gives the assistants distraction to throw behind.",
    });
  } else if (flashAt > 0) {
    checks.push({
      ok: false,
      text: `Main threw the Flash Grenade at distraction ${flashAt}. Any action resets your counter, so those stacks were spent on a temp instead of a damaging hit. Throw it before the assistants act.`,
    });
  } else {
    checks.push({ ok: true, text: "Main threw the Flash Grenade at distraction 0, so no stacks were wasted on it." });
  }

  // Assistants: temp as the first action, thrown under distraction.
  cfg.attackers.forEach((def, id) => {
    if (id === 0 || !def.temp) return;
    const mine = fight.actions.filter((a) => a.by === id);
    const temp = mine.find((a) => a.slot === "temp");
    if (!temp) {
      checks.push({
        ok: false,
        text: mine.length
          ? `${def.name} attacked but never threw their ${def.temp.name}. Temps always land; the throw should be an assistant's first action.`
          : `${def.name} never threw their ${def.temp.name}.`,
      });
      return;
    }
    if (mine[0] !== temp) {
      checks.push({
        ok: false,
        text: `${def.name} attacked before throwing their ${def.temp.name}. The temp should be an assistant's first action: it always lands, and every turn before it risks a reply.`,
      });
    }
    checks.push(
      temp.level === 0
        ? {
            ok: false,
            text: `${def.name} threw their ${def.temp.name} at distraction 0, so the defender was certain to reply. Throw after Main's Flash (or another attacker's action) and the reply chance drops to 1 in ${target} or better.`,
          }
        : {
            ok: true,
            text: `${def.name} threw their ${def.temp.name} at distraction ${temp.level}: ${Math.round(100 / (temp.level + 1))}% chance of a reply.`,
          },
    );
  });

  // Main's strikes: the first one, then how well the assistants kept the counter up.
  if (first) {
    checks.push(
      { ok: first.smoked, text: `Defender ${first.smoked ? "was" : "was not"} Smoked when Main first struck (speed ÷3: fewer hits taken).` },
      { ok: first.gassed, text: `Defender ${first.gassed ? "was" : "was not"} Gassed when Main first struck (dexterity ÷3: more hits landed).` },
    );
    const strikes = fight.actions.filter((a) => a.by === 0 && a.slot !== "temp");
    const atTarget = strikes.filter((a) => a.level >= target).length;
    const atZero = strikes.filter((a) => a.level === 0).length;
    const ok = atTarget * 2 >= strikes.length;
    checks.push({
      ok,
      text: `Main struck ${strikes.length} time${strikes.length === 1 ? "" : "s"}: ${atTarget} at distraction ${target} (defender defense and dexterity x${(1 / 2 ** target).toFixed(2)}, ${Math.round(100 / (target + 1))}% reply chance) and ${atZero} at distraction 0.${
        ok ? "" : " Each strike resets Main's counter, so the assistants need to act again between Main's strikes. Even an attack that cannot hit counts."
      }`,
    });
  } else {
    checks.push({ ok: false, text: "Main never used a weapon." });
  }

  // Assistant attacks: useful under distraction, a free hit for the defender without it.
  const exposed = cfg.attackers
    .map((def, id) => ({ def, n: fight.actions.filter((a) => a.by === id && id > 0 && a.slot !== "temp" && a.level === 0).length }))
    .filter((x) => x.n > 0);
  if (exposed.length) {
    checks.push({
      ok: false,
      text: `${exposed.map((x) => `${x.def.name} attacked ${x.n} time${x.n === 1 ? "" : "s"}`).join(" and ")} at distraction 0. That guarantees a reply. Attack when your own counter is up, right after the other two have acted.`,
    });
  }

  const deadAssists = cfg.attackers.filter((_, i) => i > 0 && fight.attackers[i].life <= 0);
  checks.push({
    ok: deadAssists.length === 0,
    text: deadAssists.length
      ? `${deadAssists.map((d) => d.name).join(" and ")} died. A reply almost always hits an assistant and they can't take many hits. Once hurt, only attack at the highest count of Distraction, or stop.`
      : "Both assistants survived.",
  });

  return (
    <section className={`debrief debrief-${fight.outcome}`}>
      <div className="debrief-head">
        <h2>{TITLES[fight.outcome!]}</h2>
        <button className="btn primary" onClick={onReset}>
          Try again
        </button>
      </div>
      <ul>
        {checks.map((c, i) => (
          <li key={i} className={c.ok ? "ok" : "no"}>
            <span>{c.ok ? "✓" : "✗"}</span> {c.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

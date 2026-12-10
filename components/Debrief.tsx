import { Config } from "@/lib/config";
import { FightState } from "@/lib/engine";

const TITLES = { won: "Defender defeated", lost: "Main Attacker was taken down", stalemate: "Stalemate: out of turns", timeout: "Timed out: the fight lasted five minutes" };

export default function Debrief({ fight, cfg, onReset }: { fight: FightState; cfg: Config; onReset: () => void }) {
  const first = fight.mainFirstStrike;
  const target = cfg.attackers.length - 1;
  const deadAssists = cfg.attackers.filter((_, i) => i > 0 && fight.attackers[i].life <= 0);

  const checks: { ok: boolean; text: string }[] = first
    ? [
        {
          ok: first.distraction >= target,
          text: `Main's first strike was at distraction ${first.distraction} (target ${target}): defender defense and dexterity x${(1 / 2 ** first.distraction).toFixed(2)}, ${Math.round(first.replyChance * 100)}% chance to reply. ${
            first.distraction >= target
              ? ""
              : "Each assistant's action only counts for 30s, and any action by Main (including the Flash Grenade) resets Main's counter."
          }`,
        },
        { ok: first.smoked, text: `Defender ${first.smoked ? "was" : "was not"} Smoked when Main first struck (speed ÷3: fewer hits taken).` },
        { ok: first.gassed, text: `Defender ${first.gassed ? "was" : "was not"} Gassed when Main first struck (dexterity ÷3: more hits landed).` },
      ]
    : [{ ok: false, text: "Main never used a weapon." }];

  const flashAt = fight.mainTempDistraction;
  if (flashAt !== null && flashAt > 0) {
    checks.push({
      ok: false,
      text: `Main threw the Flash Grenade at distraction ${flashAt}. Any action resets your counter, so those stacks were spent on a temp instead of a damaging hit. Throw it before the assistants act, or not at all.`,
    });
  } else if (flashAt === 0) {
    checks.push({ ok: true, text: "Main threw the Flash Grenade at distraction 0, so no stacks were wasted on it." });
  }

  checks.push({
    ok: deadAssists.length === 0,
    text: deadAssists.length
      ? `${deadAssists.map((d) => d.name).join(" and ")} died. Any action invites a reply. Throw temps when your own distraction counter is up (reply chance is 1 in counter + 1), and never use a normal weapon as an assistant.`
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

import { Config } from "@/lib/config";
import { FightState } from "@/lib/engine";

export default function FightLog({ fight, cfg }: { fight: FightState; cfg: Config }) {
  const start = fight.startedAt ?? 0;
  return (
    <section className="log">
      <h2>Fight log</h2>
      {fight.log.length === 0 ? (
        <p className="log-empty">Nothing yet. Press Start Fight on any attacker's screen.</p>
      ) : (
        <ol>
          {[...fight.log].reverse().map((e, i) => (
            <li key={fight.log.length - i} className={`log-${e.tone}`}>
              <span className="log-time">{((e.at - start) / 1000).toFixed(1)}s</span>
              <span className={`log-who who-${e.who}`}>{e.who === "defender" ? cfg.defender.name : cfg.attackers[e.who].name}</span>
              <span>{e.text}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

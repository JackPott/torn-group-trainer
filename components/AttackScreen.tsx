import { Config, EFFECTS, Slot, Stat } from "@/lib/config";
import {
  activeEffects,
  canAct,
  canJoin,
  defenderMultipliers,
  distraction,
  distractionExpiresIn,
  FightState,
  Flash,
  previewHitChance,
  replyChance,
  cooldownLeft,
  WeaponSlot,
} from "@/lib/engine";

interface Props {
  id: number;
  fight: FightState;
  cfg: Config;
  now: number;
  onJoin: (id: number) => void;
  onAct: (id: number, slot: Slot) => void;
}

const STATS: Stat[] = ["strength", "speed", "dexterity", "defense"];
const WEAPON_SLOTS: WeaponSlot[] = ["primary", "secondary", "melee"];
const FLASH_MS = 2500;

const fresh = (f: Flash | null, now: number) => (f && now - f.at < FLASH_MS ? f : null);

export default function AttackScreen({ id, fight, cfg, now, onJoin, onAct }: Props) {
  const me = cfg.attackers[id];
  const a = fight.attackers[id];
  const dead = a.life <= 0;
  const level = a.joined ? distraction(fight, cfg, id, now) : 0;
  const levelLeft = a.joined ? distractionExpiresIn(fight, cfg, id, now) : null;
  const mult = defenderMultipliers(fight, cfg, id, now);
  const effects = activeEffects(fight, now);
  const dealt = fresh(a.dealt, now);
  const taken = fresh(a.taken, now);
  const cooling = cooldownLeft(fight, cfg, id, now) > 0;
  const lifePct = (fight.defenderLife / cfg.defender.life) * 100;

  return (
    <article className={`screen ${dead ? "is-dead" : ""}`}>
      <div className="you">
        <span className="you-name">{me.name}</span>
        <span className="you-meta">
          {(me.totalStats / 1e6).toLocaleString()}m stats · turn {a.turns}/{cfg.maxTurns}
        </span>
      </div>

      <div className="panel">
        <div className="panel-head">
          <span className="target-name">{cfg.defender.name}</span>
          <span className="target-meta">
            Battle Stats: {(cfg.defender.totalStats / 1e6).toLocaleString()}m &nbsp;♥ {fight.defenderLife.toLocaleString()}{" "}
            / {cfg.defender.life.toLocaleString()}
          </span>
        </div>
        <div className="lifebar">
          <div className="lifebar-fill" style={{ width: `${lifePct}%` }} />
        </div>

        <div className="panel-body">
          <div className={`arena ${effects.map((e) => `fx-${e}`).join(" ")}`}>
            <Silhouette />

            {a.joined && level > 0 && (
              <div className="distraction" title="Distraction: actions by other attackers since your last action">
                <span className="distraction-line" />
                <span className="distraction-badge">{level}</span>
                {levelLeft !== null && <span className="distraction-timer">{levelLeft.toFixed(1)}s</span>}
              </div>
            )}

            <div className="effects">
              {effects.map((e) => (
                <div key={e} className={`effect effect-${e}`}>
                  <span className="effect-name">{EFFECTS[e].label}</span>
                  <span className="effect-timer">{Math.ceil(((fight.effects[e] ?? 0) - now) / 1000)}s</span>
                </div>
              ))}
            </div>

            {!a.joined && (
              <div className="join-overlay">
                <button className="join-btn" disabled={!canJoin(fight, id)} onClick={() => onJoin(id)}>
                  {fight.startedAt === null ? "START FIGHT" : "JOIN FIGHT"}
                </button>
              </div>
            )}

            {dead && <div className="dead-overlay">YOU WERE TAKEN DOWN</div>}
            {fight.outcome === "won" && a.joined && !dead && <div className="win-overlay">DEFENDER WAS TAKEN DOWN</div>}

            <div className="mods">
              {STATS.map((s) => {
                const pct = Math.round((mult[s] - 1) * 100);
                return (
                  <div key={s} className={`mod ${pct < 0 ? "down" : ""}`}>
                    <span className="mod-val">{pct < 0 ? `▼ ${pct}%` : "—"}</span>
                    <span className="mod-name">{s}</span>
                  </div>
                );
              })}
            </div>

            <div className={`result ${dealt ? `result-${dealt.kind}` : ""}`}>{dealt?.text ?? ""}</div>
          </div>

          <div className="weapons">
            {WEAPON_SLOTS.map((slot) => {
              const w = me[slot];
              const ammo = a.ammo[slot];
              const enabled = !cooling && canAct(fight, cfg, id, slot);
              const needsReload = ammo && ammo.loaded === 0 && ammo.spareClips > 0;
              return (
                <button key={slot} className="weapon" disabled={!enabled} onClick={() => onAct(id, slot)}>
                  <span className="weapon-slot">{slot}</span>
                  <span className="weapon-name">{w.name}</span>
                  <span className="weapon-stats">
                    <span>✸ {w.damage}</span>
                    <span>{ammo ? (needsReload ? "reload" : `${ammo.loaded}/${w.clip} (${ammo.spareClips})`) : "∞"}</span>
                    <span>⌖ {w.accuracy}</span>
                  </span>
                  {a.joined && !dead && (
                    <span className="weapon-chance">{Math.round(previewHitChance(fight, cfg, id, slot, now) * 100)}% to hit</span>
                  )}
                </button>
              );
            })}
            <button className="weapon temp" disabled={cooling || !canAct(fight, cfg, id, "temp")} onClick={() => onAct(id, "temp")}>
              <span className="weapon-slot">temporary</span>
              <span className="weapon-name">{me.temp?.name ?? "None"}</span>
              <span className="weapon-stats">
                <span>{me.temp ? EFFECTS[me.temp.effect].label : ""}</span>
                <span>{a.tempUsed ? 0 : 1}</span>
              </span>
              {id > 0 && a.joined && !dead && !a.tempUsed && !fight.outcome && (
                <span className={`weapon-chance ${level === 0 ? "warn" : ""}`}>
                  {level === 0 ? "No distraction: the defender will reply. Wait for Main's Flash." : `Distraction ${level}: safe to throw`}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="own">
        <div className="own-row">
          <span>
            Your life{a.joined && !dead && ` · defender reply chance ${Math.round(replyChance(fight, cfg, id, now) * 100)}%`}
          </span>
          <span>
            {a.life.toLocaleString()} / {me.life.toLocaleString()}
          </span>
        </div>
        <div className="lifebar own-life">
          <div className="lifebar-fill" style={{ width: `${(a.life / me.life) * 100}%` }} />
        </div>
        <div className={`taken ${taken ? `taken-${taken.kind}` : ""}`}>
          {taken ? `Defender: ${taken.text}` : " "}
        </div>
      </div>
    </article>
  );
}

function Silhouette() {
  return (
    <svg className="silhouette" viewBox="0 0 120 260" aria-hidden="true">
      <circle cx="60" cy="28" r="18" />
      <path d="M38 52 h44 q16 2 18 20 l6 62 q1 8 -6 9 t-9 -7 l-7 -48 v38 l4 82 q0 10 -9 10 t-10 -9 l-7 -70 h-4 l-7 70 q-1 9 -10 9 t-9 -10 l4 -82 v-38 l-7 48 q-2 8 -9 7 t-6 -9 l6 -62 q2 -18 18 -20z" />
    </svg>
  );
}

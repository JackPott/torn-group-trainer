import { BODY_PARTS, BodyPart, Config, EFFECTS, EffectKind, FighterDef, Slot, Stat, WeaponDef } from "./config";

export type Rng = () => number;
export type Outcome = "won" | "lost" | "stalemate" | "timeout";
export type WeaponSlot = Exclude<Slot, "temp">;

export interface AmmoState {
  loaded: number;
  spareClips: number;
}

export interface Flash {
  text: string;
  kind: "hit" | "miss" | "temp" | "info";
  at: number;
}

export interface AttackerState {
  joined: boolean;
  life: number;
  turns: number;
  /** Last aggressive action (resets distraction). Reloads do not count. */
  lastActionAt: number | null;
  /** Last turn of any kind, for the turn cooldown. */
  lastTurnAt: number | null;
  tempUsed: boolean;
  ammo: Record<WeaponSlot, AmmoState | null>;
  /** Result of this attacker's last action. */
  dealt: Flash | null;
  /** Result of the defender's last reply to this attacker. */
  taken: Flash | null;
}

export interface LogEntry {
  at: number;
  who: number | "defender";
  text: string;
  tone: "good" | "bad" | "neutral";
}

export interface ActionRecord {
  at: number;
  by: number;
  slot: Slot;
  /** The actor's distraction level in force for this action, before it reset. */
  level: number;
}

export interface FirstStrike {
  distraction: number;
  replyChance: number;
  smoked: boolean;
  gassed: boolean;
  blinded: boolean;
}

export interface FightState {
  startedAt: number | null;
  /** When the outcome was decided; the clock and all timers stop here. */
  endedAt: number | null;
  defenderLife: number;
  /** Expiry timestamp (ms) per active effect on the defender. */
  effects: Partial<Record<EffectKind, number>>;
  attackers: AttackerState[];
  /** Every aggressive action, used to derive per-attacker distraction and the debrief. */
  actions: ActionRecord[];
  log: LogEntry[];
  outcome: Outcome | null;
  /** Conditions at the moment the main attacker first used a weapon. */
  mainFirstStrike: FirstStrike | null;
  /** Main's distraction level when they threw their temp (those stacks are spent on it). */
  mainTempDistraction: number | null;
}

// ---- Formulas ---------------------------------------------------------------

/** Chance to hit (0..1) from the attacker's speed vs the target's dexterity. */
export function hitChance(speed: number, dexterity: number, accuracy: number): number {
  const r = speed / dexterity;
  let base: number;
  if (r < 1 / 64) base = 0;
  else if (r < 1) base = (50 / 7) * (8 * Math.sqrt(r) - 1);
  else if (r < 64) base = 100 - (50 / 7) * (8 * Math.sqrt(1 / r) - 1);
  else base = 100;
  const acc = (accuracy - 50) / 50;
  const final = base > 50 ? base + acc * (100 - base) : base + acc * base;
  return Math.min(100, Math.max(0, final)) / 100;
}

/** Fraction of damage (0..1) removed by the target's defense vs the attacker's strength. */
export function mitigation(defense: number, strength: number): number {
  const r = defense / strength;
  if (r < 1 / 32) return 0;
  if (r > 14) return 1;
  const m = r < 1 ? (50 / Math.log(32)) * Math.log(r) + 50 : (50 / Math.log(14)) * Math.log(r) + 50;
  return m / 100;
}

export function baseDamage(strength: number): number {
  const l = Math.log10(Math.max(strength, 10) / 10);
  return 7 * l * l + 27 * l + 30;
}

// ---- Derived state ----------------------------------------------------------

const stat = (f: FighterDef) => f.totalStats / 4;

/** Latest counting action per other attacker: inside the window and after this attacker last acted. */
function distractors(s: FightState, cfg: Config, id: number, now: number): Map<number, number> {
  const since = s.attackers[id].lastActionAt ?? -Infinity;
  const windowMs = cfg.distractionWindowSec * 1000;
  const latest = new Map<number, number>();
  for (const a of s.actions) {
    if (a.by !== id && a.at > since && now - a.at < windowMs) latest.set(a.by, Math.max(latest.get(a.by) ?? 0, a.at));
  }
  return latest;
}

/**
 * Distraction is personal to each attacker: the number of other players who
 * have made an aggressive action inside the window since this attacker last did.
 */
export function distraction(s: FightState, cfg: Config, id: number, now: number): number {
  return Math.min(distractors(s, cfg, id, now).size, cfg.maxDistraction);
}

/** Seconds until this attacker's distraction level next drops, or null. */
export function distractionExpiresIn(s: FightState, cfg: Config, id: number, now: number): number | null {
  const times = [...distractors(s, cfg, id, now).values()];
  if (!times.length) return null;
  return (Math.min(...times) + cfg.distractionWindowSec * 1000 - now) / 1000;
}

/** Aggression debuff: chance the defender gets a turn back against this attacker. */
export function replyChance(s: FightState, cfg: Config, id: number, now: number): number {
  return 1 / (distraction(s, cfg, id, now) + 1);
}

/** Seconds until this attacker may take another turn. */
export function cooldownLeft(s: FightState, cfg: Config, id: number, now: number): number {
  const last = s.attackers[id].lastTurnAt;
  return last === null ? 0 : Math.max(0, (last + cfg.turnCooldownSec * 1000 - now) / 1000);
}

export function activeEffects(s: FightState, now: number): EffectKind[] {
  return (Object.keys(s.effects) as EffectKind[]).filter((k) => (s.effects[k] ?? 0) > now);
}

/** Multiplier on each defender stat as seen by one attacker (temp effects x suppression). */
export function defenderMultipliers(s: FightState, cfg: Config, id: number, now: number): Record<Stat, number> {
  const d = distraction(s, cfg, id, now);
  const suppression = 1 / 2 ** d;
  const m: Record<Stat, number> = {
    strength: 1,
    speed: 1,
    defense: suppression,
    dexterity: suppression,
  };
  for (const k of activeEffects(s, now)) m[EFFECTS[k].stat] *= EFFECTS[k].multiplier;
  return m;
}

export function weaponFor(f: FighterDef, slot: WeaponSlot): WeaponDef {
  return f[slot];
}

/** Hit chance preview for the UI: this attacker using this weapon right now. */
export function previewHitChance(s: FightState, cfg: Config, id: number, slot: WeaponSlot, now: number): number {
  const m = defenderMultipliers(s, cfg, id, now);
  const me = cfg.attackers[id];
  return hitChance(stat(me), stat(cfg.defender) * m.dexterity, weaponFor(me, slot).accuracy);
}

// ---- State transitions ------------------------------------------------------

function initialAmmo(w: WeaponDef): AmmoState | null {
  return w.clip ? { loaded: w.clip, spareClips: w.spareClips ?? 0 } : null;
}

export function createFight(cfg: Config): FightState {
  return {
    startedAt: null,
    endedAt: null,
    defenderLife: cfg.defender.life,
    effects: {},
    attackers: cfg.attackers.map((f) => ({
      joined: false,
      life: f.life,
      turns: 0,
      lastActionAt: null,
      lastTurnAt: null,
      tempUsed: false,
      ammo: { primary: initialAmmo(f.primary), secondary: initialAmmo(f.secondary), melee: initialAmmo(f.melee) },
      dealt: null,
      taken: null,
    })),
    actions: [],
    log: [],
    outcome: null,
    mainFirstStrike: null,
    mainTempDistraction: null,
  };
}

export function canJoin(s: FightState, id: number): boolean {
  return !s.outcome && !s.attackers[id].joined;
}

export function join(s: FightState, cfg: Config, id: number, now: number): FightState {
  if (!canJoin(s, id)) return s;
  const n = structuredClone(s);
  n.attackers[id].joined = true;
  const first = n.startedAt === null;
  if (first) n.startedAt = now;
  n.log.push({ at: now, who: id, text: first ? "started the fight" : "joined the fight", tone: "neutral" });
  return n;
}

/** Ends the fight as a loss once the time limit passes. */
export function tick(s: FightState, cfg: Config, now: number): FightState {
  if (s.outcome || s.startedAt === null || now - s.startedAt < cfg.fightTimeoutSec * 1000) return s;
  const n = structuredClone(s);
  n.outcome = "timeout";
  n.endedAt = now;
  n.log.push({ at: now, who: 0, text: "ran out of time: the fight timed out", tone: "bad" });
  return n;
}

export function canAct(s: FightState, cfg: Config, id: number, slot: Slot): boolean {
  const a = s.attackers[id];
  if (s.outcome || !a.joined || a.life <= 0 || a.turns >= cfg.maxTurns) return false;
  if (slot === "temp") return !!cfg.attackers[id].temp && !a.tempUsed;
  const ammo = a.ammo[slot];
  return !ammo || ammo.loaded > 0 || ammo.spareClips > 0;
}

const between = (rng: Rng, [lo, hi]: [number, number]) => lo + rng() * (hi - lo);

function rollBodyPart(cfg: Config, rng: Rng): BodyPart {
  const critical = rng() < cfg.critRate;
  const pool = BODY_PARTS.filter((p) => p.critical === critical);
  let r = rng();
  for (const p of pool) {
    if ((r -= p.share) < 0) return p;
  }
  return pool[pool.length - 1];
}

function rollDamage(strength: number, defense: number, w: WeaponDef, cfg: Config, rng: Rng): { dmg: number; part: BodyPart } {
  const part = rollBodyPart(cfg, rng);
  const armour = rng() < part.coverage ? cfg.armourRating / 100 : 0;
  const raw = baseDamage(strength) * (w.damage / 10) * (part.multiplier / 3.5);
  const dmg = raw * (1 - mitigation(defense, strength)) * (1 - armour) * between(rng, [0.95, 1.05]);
  return { dmg: Math.max(1, Math.round(dmg)), part };
}

export function act(s: FightState, cfg: Config, id: number, slot: Slot, now: number, rng: Rng = Math.random): FightState {
  if (!canAct(s, cfg, id, slot) || cooldownLeft(s, cfg, id, now) > 0) return s;
  const n = structuredClone(s);
  const a = n.attackers[id];
  const me = cfg.attackers[id];
  const def = cfg.defender;
  // Distraction is read before this action resets it, and that level also
  // decides whether the defender gets a turn back.
  const level = distraction(n, cfg, id, now);
  let m = defenderMultipliers(n, cfg, id, now);
  let aggressive = true;

  if (slot === "temp") {
    const temp = me.temp!;
    const e = EFFECTS[temp.effect];
    const secs = between(rng, e.duration);
    a.tempUsed = true;
    if (id === 0) n.mainTempDistraction = level;
    n.effects[temp.effect] = Math.max(n.effects[temp.effect] ?? 0, now + secs * 1000);
    a.dealt = { text: e.label.toUpperCase(), kind: "temp", at: now };
    n.log.push({
      at: now,
      who: id,
      text: `threw a ${temp.name}: defender ${e.label} (${e.stat} x${e.multiplier.toFixed(2)}) for ${Math.round(secs)}s`,
      tone: "good",
    });
    // The new debuff is already in play for the defender's reply.
    m = defenderMultipliers(n, cfg, id, now);
  } else {
    const w = weaponFor(me, slot);
    const ammo = a.ammo[slot];
    if (ammo && ammo.loaded === 0) {
      aggressive = false;
      ammo.spareClips--;
      ammo.loaded = w.clip!;
      a.dealt = { text: "RELOAD", kind: "info", at: now };
      n.log.push({ at: now, who: id, text: `reloaded their ${w.name}`, tone: "neutral" });
    } else {
      if (id === 0 && !n.mainFirstStrike) {
        const fx = activeEffects(n, now);
        n.mainFirstStrike = {
          distraction: level,
          replyChance: 1 / (level + 1),
          smoked: fx.includes("smoked"),
          gassed: fx.includes("gassed"),
          blinded: fx.includes("blinded"),
        };
      }
      if (ammo) ammo.loaded -= Math.min(ammo.loaded, Math.round(between(rng, w.rounds ?? [1, 1])));
      const p = hitChance(stat(me), stat(def) * m.dexterity, w.accuracy);
      const pct = `${Math.round(p * 100)}%`;
      if (rng() < p) {
        const { dmg, part } = rollDamage(stat(me), stat(def) * m.defense, w, cfg, rng);
        n.defenderLife = Math.max(0, n.defenderLife - dmg);
        a.dealt = { text: `HIT ${dmg.toLocaleString()}`, kind: "hit", at: now };
        n.log.push({
          at: now,
          who: id,
          text: `hit the defender in the ${part.name} with their ${w.name} for ${dmg.toLocaleString()} (${pct} to hit, distraction ${level})`,
          tone: "good",
        });
      } else {
        a.dealt = { text: "MISS", kind: "miss", at: now };
        n.log.push({ at: now, who: id, text: `missed with their ${w.name} (${pct} to hit, distraction ${level})`, tone: "neutral" });
      }
    }
  }

  a.turns++;
  a.lastTurnAt = now;
  if (aggressive) {
    a.lastActionAt = now;
    n.actions.push({ at: now, by: id, slot, level });
  }

  if (n.defenderLife <= 0) {
    n.outcome = "won";
    n.endedAt = now;
    n.log.push({ at: now, who: id, text: "defeated the defender", tone: "good" });
    return n;
  }

  if (rng() >= 1 / (level + 1)) {
    a.taken = { text: "DISTRACTED", kind: "info", at: now };
    n.log.push({ at: now, who: "defender", text: `was too distracted to respond to ${me.name} (distraction ${level})`, tone: "good" });
  } else {
    const w = def.primary;
    const p = hitChance(stat(def) * m.speed, stat(me), w.accuracy);
    if (rng() < p) {
      const { dmg, part } = rollDamage(stat(def) * m.strength, stat(me), w, cfg, rng);
      a.life = Math.max(0, a.life - dmg);
      a.taken = { text: `HIT ${dmg.toLocaleString()}`, kind: "hit", at: now };
      n.log.push({
        at: now,
        who: "defender",
        text: `hit ${me.name} in the ${part.name} with their ${w.name} for ${dmg.toLocaleString()} (${Math.round(p * 100)}% to hit)`,
        tone: "bad",
      });
      if (a.life <= 0) {
        n.log.push({ at: now, who: "defender", text: `took down ${me.name}`, tone: "bad" });
        if (id === 0) n.outcome = "lost";
      }
    } else {
      a.taken = { text: "MISS", kind: "miss", at: now };
      n.log.push({ at: now, who: "defender", text: `missed ${me.name} (${Math.round(p * 100)}% to hit)`, tone: "neutral" });
    }
  }

  if (!n.outcome && n.attackers[0].turns >= cfg.maxTurns) {
    n.outcome = "stalemate";
    n.log.push({ at: now, who: 0, text: "ran out of turns: stalemate", tone: "bad" });
  }
  if (n.outcome) n.endedAt = now;
  return n;
}

// All tunable numbers live here. Weapon and armour values are the midpoints of
// the ranges in wiki/weapons.md and wiki/armour.md. Life values are nominal.

export type EffectKind = "smoked" | "gassed" | "blinded";
export type Stat = "strength" | "speed" | "defense" | "dexterity";
export type Slot = "primary" | "secondary" | "melee" | "temp";

export interface WeaponDef {
  name: string;
  damage: number;
  accuracy: number;
  /** Rounds per clip. Omit for melee (unlimited). */
  clip?: number;
  /** Spare clips carried in addition to the loaded one. */
  spareClips?: number;
  /** Rounds fired per turn [min, max]. */
  rounds?: [number, number];
}

export interface TempDef {
  name: string;
  effect: EffectKind;
}

export interface EffectDef {
  label: string;
  stat: Stat;
  /** Multiplier applied to the defender's stat while active. */
  multiplier: number;
  /** Duration range in seconds; rolled when the temp lands. */
  duration: [number, number];
}

export interface FighterDef {
  name: string;
  role: string;
  /** Total battle stats, split evenly across the four stats. */
  totalStats: number;
  life: number;
  primary: WeaponDef;
  secondary: WeaponDef;
  melee: WeaponDef;
  temp?: TempDef;
}

export interface Config {
  defender: FighterDef;
  attackers: [FighterDef, FighterDef, FighterDef];
  /** Armour rating (% damage reduction) of the Combat set everyone wears. */
  armourRating: number;
  critRate: number;
  maxTurns: number;
  /** Minimum gap between one attacker's turns. */
  turnCooldownSec: number;
  /** The fight times out (a loss) this long after it starts. */
  fightTimeoutSec: number;
  /** How long one attacker's action counts as distraction for the others. */
  distractionWindowSec: number;
  maxDistraction: number;
}

export const EFFECTS: Record<EffectKind, EffectDef> = {
  smoked: { label: "Smoked", stat: "speed", multiplier: 1 / 3, duration: [120, 180] },
  gassed: { label: "Gassed", stat: "dexterity", multiplier: 1 / 3, duration: [120, 180] },
  blinded: { label: "Blinded", stat: "speed", multiplier: 1 / 5, duration: [15, 20] },
};

export interface BodyPart {
  name: string;
  critical: boolean;
  /** Share of critical or of non-critical hits landing here. */
  share: number;
  /** Damage multiplier; the base damage formula is for a 3.5x critical. */
  multiplier: number;
  /** Fraction of this part covered by the full Combat set (wiki/armour.md). */
  coverage: number;
}

export const BODY_PARTS: BodyPart[] = [
  { name: "head", critical: true, share: 0.8, multiplier: 3.5, coverage: 0.6749 },
  { name: "throat", critical: true, share: 0.1, multiplier: 3.5, coverage: 0 },
  { name: "heart", critical: true, share: 0.1, multiplier: 3.5, coverage: 1 },
  { name: "chest", critical: false, share: 0.25, multiplier: 2, coverage: 1 },
  { name: "stomach", critical: false, share: 0.2, multiplier: 2, coverage: 1 },
  { name: "groin", critical: false, share: 0.05, multiplier: 2, coverage: 1 },
  { name: "leg", critical: false, share: 0.2, multiplier: 1, coverage: 1 },
  { name: "arm", critical: false, share: 0.1, multiplier: 1, coverage: 0.235 },
  { name: "hand", critical: false, share: 0.1, multiplier: 0.7, coverage: 1 },
  { name: "foot", critical: false, share: 0.1, multiplier: 0.7, coverage: 1 },
];

const BERETTA: WeaponDef = { name: "Beretta 92FS", damage: 50.5, accuracy: 53.5, clip: 15, spareClips: 2, rounds: [1, 2] };
const KNIFE: WeaponDef = { name: "Diamond Bladed Knife", damage: 62.5, accuracy: 64.5 };

export const DEFAULT_CONFIG: Config = {
  defender: {
    name: "Defender",
    role: "Defender",
    totalStats: 1_000_000_000,
    // Life values are realistic for the levels involved (wiki/life.md). Balance is tuned through stats instead.
    life: 5_200,
    primary: { name: "M4A1 Colt Carbine", damage: 57.5, accuracy: 49.5, clip: 30, spareClips: 2, rounds: [3, 5] },
    secondary: BERETTA,
    melee: KNIFE,
  },
  attackers: [
    {
      name: "Main Attacker",
      role: "Main",
      // Tuned so the target sequence wins about 83% of the time (npm run simulate).
      totalStats: 380_000_000,
      life: 4_000,
      primary: { name: "9mm Uzi", damage: 67.5, accuracy: 45.5, clip: 30, spareClips: 2, rounds: [3, 5] },
      secondary: BERETTA,
      melee: KNIFE,
      temp: { name: "Flash Grenade", effect: "blinded" },
    },
    {
      name: "Assistant 1",
      role: "Assist",
      totalStats: 1_000_000,
      life: 2_500,
      primary: { name: "Ithaca 37", damage: 51.5, accuracy: 64.5, clip: 4, spareClips: 2, rounds: [1, 1] },
      secondary: BERETTA,
      melee: KNIFE,
      temp: { name: "Smoke Grenade", effect: "smoked" },
    },
    {
      name: "Assistant 2",
      role: "Assist",
      totalStats: 1_000_000,
      life: 2_500,
      primary: { name: "P90", damage: 50.5, accuracy: 53.5, clip: 50, spareClips: 2, rounds: [4, 6] },
      secondary: BERETTA,
      melee: KNIFE,
      temp: { name: "Tear Gas", effect: "gassed" },
    },
  ],
  armourRating: 40.5,
  critRate: 0.12,
  maxTurns: 25,
  turnCooldownSec: 1,
  fightTimeoutSec: 300,
  distractionWindowSec: 30,
  maxDistraction: 25,
};

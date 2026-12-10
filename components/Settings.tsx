import { useState } from "react";
import { Config, DEFAULT_CONFIG } from "@/lib/config";

interface Form {
  defStats: number;
  defLife: number;
  mainStats: number;
  mainLife: number;
  assistStats: number;
  assistLife: number;
}

const toForm = (c: Config): Form => ({
  defStats: c.defender.totalStats,
  defLife: c.defender.life,
  mainStats: c.attackers[0].totalStats,
  mainLife: c.attackers[0].life,
  assistStats: c.attackers[1].totalStats,
  assistLife: c.attackers[1].life,
});

const toConfig = (c: Config, f: Form): Config => ({
  ...c,
  defender: { ...c.defender, totalStats: f.defStats, life: f.defLife },
  attackers: [
    { ...c.attackers[0], totalStats: f.mainStats, life: f.mainLife },
    { ...c.attackers[1], totalStats: f.assistStats, life: f.assistLife },
    { ...c.attackers[2], totalStats: f.assistStats, life: f.assistLife },
  ],
});

const FIELDS: [keyof Form, string][] = [
  ["defStats", "Defender total stats"],
  ["defLife", "Defender life"],
  ["mainStats", "Main total stats"],
  ["mainLife", "Main life"],
  ["assistStats", "Assistant total stats"],
  ["assistLife", "Assistant life"],
];

export default function Settings({ cfg, onApply }: { cfg: Config; onApply: (c: Config) => void }) {
  const [form, setForm] = useState<Form>(() => toForm(cfg));

  return (
    <section className="settings">
      <div className="settings-grid">
        {FIELDS.map(([key, label]) => (
          <label key={key}>
            <span>{label}</span>
            <input
              type="number"
              min={1}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: Math.max(1, Number(e.target.value) || 1) })}
            />
          </label>
        ))}
      </div>
      <div className="settings-actions">
        <button className="btn primary" onClick={() => onApply(toConfig(cfg, form))}>
          Apply and reset fight
        </button>
        <button
          className="btn"
          onClick={() => {
            setForm(toForm(DEFAULT_CONFIG));
            onApply(DEFAULT_CONFIG);
          }}
        >
          Restore defaults
        </button>
      </div>
    </section>
  );
}

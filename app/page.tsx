"use client";

import { useCallback, useEffect, useState } from "react";
import { Config, DEFAULT_CONFIG, Slot } from "@/lib/config";
import { act, createFight, FightState, join, tick } from "@/lib/engine";
import AttackScreen from "@/components/AttackScreen";
import Debrief from "@/components/Debrief";
import FightLog from "@/components/FightLog";
import SequenceDiagram from "@/components/SequenceDiagram";
import Settings from "@/components/Settings";

export default function Page() {
  const [cfg, setCfg] = useState<Config>(DEFAULT_CONFIG);
  const [fight, setFight] = useState<FightState>(() => createFight(DEFAULT_CONFIG));
  const [now, setNow] = useState(0);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setFight((f) => tick(f, cfg, now));
  }, [now, cfg]);

  const reset = useCallback((c: Config) => setFight(createFight(c)), []);

  const applyConfig = (c: Config) => {
    setCfg(c);
    reset(c);
  };

  const onJoin = (id: number) => setFight((f) => join(f, cfg, id, Date.now()));
  const onAct = (id: number, slot: Slot) => setFight((f) => act(f, cfg, id, slot, Date.now()));

  // Once the fight is decided the clock and every on-screen timer freeze.
  const viewNow = fight.endedAt ?? now;
  const elapsed = fight.startedAt ? Math.max(0, (viewNow - fight.startedAt) / 1000) : 0;

  return (
    <main>
      <header className="topbar">
        <div>
          <h1>Group Attack Trainer</h1>
          <div className="intro">
            <p>
              You control all three attackers. Start the fight with any attacker and join with the other two. Main throws the
              Flash first, the assistants throw their temps behind it, then everyone keeps attacking so each strike lands while
              that attacker's distraction counter is up. Unofficial practice tool; numbers are approximations.
            </p>
            <SequenceDiagram />
          </div>
        </div>
        <div className="topbar-actions">
          <span className="clock">{elapsed.toFixed(1)}s</span>
          <button className="btn" onClick={() => setShowSettings((v) => !v)}>
            {showSettings ? "Hide settings" : "Settings"}
          </button>
          <button className="btn primary" onClick={() => reset(cfg)}>
            Reset fight
          </button>
        </div>
      </header>

      {showSettings && <Settings cfg={cfg} onApply={applyConfig} />}

      {fight.outcome && <Debrief fight={fight} cfg={cfg} onReset={() => reset(cfg)} />}

      <section className="screens">
        {cfg.attackers.map((_, id) => (
          <AttackScreen key={id} id={id} fight={fight} cfg={cfg} now={viewNow} onJoin={onJoin} onAct={onAct} />
        ))}
      </section>

      <FightLog fight={fight} cfg={cfg} />
    </main>
  );
}

// The target sequence from the simulation, drawn as one lane per attacker.
// Each step shows the distraction level that attacker has when they act.

const LANES = ["Main Attacker", "Assistant 1", "Assistant 2"];

const STEPS: { lane: number; action: string; level: number }[] = [
  { lane: 0, action: "Flash", level: 0 },
  { lane: 1, action: "Smoke", level: 1 },
  { lane: 2, action: "Tear Gas", level: 2 },
  { lane: 0, action: "Attack", level: 2 },
  { lane: 1, action: "Melee", level: 2 },
  { lane: 2, action: "Melee", level: 2 },
];

const OPENING_STEPS = 3;

export default function SequenceDiagram() {
  const loopStart = OPENING_STEPS + 2;
  const end = STEPS.length + 2;
  return (
    <div className="seq" role="img" aria-label="Ideal sequence: Main throws the Flash, Assistant 1 throws Smoke, Assistant 2 throws Tear Gas, then Main attacks, Assistant 1 melees and Assistant 2 melees, repeating so Main always strikes with 2 distraction.">
      <span className="seq-phase" style={{ gridColumn: `2 / ${loopStart}` }}>
        Opening
      </span>
      <span className="seq-phase seq-phase-loop" style={{ gridColumn: `${loopStart} / ${end}` }}>
        ↻ Repeat
      </span>
      <div className="seq-loop" style={{ gridColumn: `${loopStart} / ${end}`, gridRow: `2 / ${LANES.length + 2}` }} />

      {LANES.map((name, lane) => (
        <span key={name} className={`seq-label seq-lane-${lane}`} style={{ gridRow: lane + 2 }}>
          {name}
        </span>
      ))}
      {LANES.map((name, lane) => (
        <div key={name} className="seq-track" style={{ gridColumn: `2 / ${end}`, gridRow: lane + 2 }} />
      ))}

      {STEPS.map((s, i) => (
        <div key={i} className={`seq-step seq-lane-${s.lane}`} style={{ gridColumn: i + 2, gridRow: s.lane + 2 }}>
          <span className="seq-num">{i + 1}</span>
          {s.action}
          <span className="seq-level" title="Distraction level when this action is taken">
            {s.level}
          </span>
        </div>
      ))}

      <span className="seq-key" style={{ gridColumn: `1 / ${end}` }}>
        <span className="seq-level">2</span> distraction that attacker has as they act. Each action resets their own counter and
        raises the other two.
      </span>
    </div>
  );
}

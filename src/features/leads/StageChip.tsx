import { stageColors } from './leadStages';

/** A lead's stage as a coloured chip. */
export function StageChip({ stage }: { stage: string }) {
  const c = stageColors(stage);
  return <span className="lp-chip" style={{ background: c.bg, color: c.text }}>{stage}</span>;
}


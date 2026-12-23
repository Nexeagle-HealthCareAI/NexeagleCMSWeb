import { dayName, dayNum, pillarOf, statusOf, voiceLabel } from './plannerRules';
import type { PlannerCard, PlannerWeek } from './types';

// The week as a grid: a row per platform, a column per day. A piece is a card in its pillar's colour; a slot of the
// weekly rhythm that nothing fills is a dashed box that starts a new piece at that platform and time.

interface Props {
  week: PlannerWeek;
  canEdit: boolean;
  selected: string | null;
  onOpen: (contentId: string) => void;
  onFill: (platform: string, when: string) => void;
}

function Card({ c, selected, onOpen }: { c: PlannerCard; selected: boolean; onOpen: (id: string) => void }) {
  const p = pillarOf(c.pillar);
  const st = statusOf(c.status ?? undefined);
  return (
    <button type="button" className={`cp-card${selected ? ' on' : ''}`} style={{ background: p?.tint ?? '#F2F4F7' }} aria-pressed={selected} onClick={() => onOpen(c.contentId)}>
      <span className="cp-card-top" style={{ color: p?.color ?? '#475467' }}>{[c.time, c.format].filter(Boolean).join(' · ') || 'Not scheduled'}</span>
      <span className="cp-card-title">{c.title}</span>
      <span className="cp-card-foot">
        <span className={`cp-pill cp-${st?.tone ?? 'wait'}`}>{st?.label ?? c.stage}</span>
        {c.mode === 'hand' && c.status !== 'posted' && <span className="cp-tag">By hand</span>}
      </span>
    </button>
  );
}

export default function WeekGrid({ week, canEdit, selected, onOpen, onFill }: Props) {
  return (
    <div className="cp-gridwrap">
      <div className="cp-grid" role="table" aria-label={`Pieces by platform and day, week of ${week.weekStart}`}>
        <div className="cp-gr cp-ghead" role="row">
          <div role="columnheader">Platform</div>
          {week.days.map(d => <div key={d} role="columnheader">{dayName(d)} <span className="cp-muted">{dayNum(d)}</span></div>)}
        </div>
        {week.rows.map(r => (
          <div key={r.platform} className="cp-gr" role="row">
            <div role="rowheader" className="cp-plat">{r.label}</div>
            {r.cells.map(cell => (
              <div key={cell.day} role="cell" className="cp-cell">
                {cell.pieces.map(c => <Card key={`${c.contentId}-${c.channelId}`} c={c} selected={selected === c.contentId} onOpen={onOpen} />)}
                {cell.emptySlots.map(s => canEdit ? (
                  <button key={s.slotId} type="button" className="cp-slot" onClick={() => onFill(r.platform, `${cell.day}T${s.time}`)}>
                    {s.time} · {s.format}{s.voice ? <span className="cp-muted"> · {voiceLabel(s.voice)}</span> : null}
                    <b>+ Fill slot</b>
                  </button>
                ) : (
                  <div key={s.slotId} className="cp-slot">{s.time} · {s.format}</div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      {week.unscheduled.length > 0 && (
        <div className="cp-unsched">
          <h2 className="cp-h2">This week, no time yet</h2>
          <div className="cp-row cp-wrap">
            {week.unscheduled.map(c => <Card key={c.contentId} c={c} selected={selected === c.contentId} onOpen={onOpen} />)}
          </div>
        </div>
      )}
    </div>
  );
}

import { PERM, unclaimedService, type TodayItem } from './unclaimedService';

// What a person can do with each kind of work in Today, as at most three outcomes (keys 1 to 3). An outcome either saves at once
// (with 10 seconds to undo), asks for one more thing first (a time, or a note), or opens the full screen for work that needs it.

export type Ask = 'none' | 'when' | 'note';

export interface TodayInput { date?: string; time?: string; tokenNote?: string; note?: string }

export interface TodayAction {
  key: '1' | '2' | '3' | '4';
  label: string;
  ask: Ask;
  /** Required note (rejecting a claim). */
  noteRequired?: boolean;
  /** Opens another screen instead of saving here. */
  open?: string;
  /** Saves the outcome. */
  run?: (input: TodayInput) => Promise<void>;
  /** What the toast says after it is saved. */
  done: string;
  /** The permission it needs; without it the button is shown but disabled. */
  perm: string;
}

export const TYPE_LABEL: Record<TodayItem['type'], string> = {
  request: 'Request', help: 'Help call', follow: 'Follow-up', claim: 'Claim', recheck: 'Recheck', flag: 'Flagged',
};

/** The script to read out, with the names filled in. */
/** A request whose patient gave a number without the WhatsApp code: the team calls the patient before the clinic. */
export const unverified = (i: TodayItem) => i.type === 'request' && i.callWho === 'the patient';

export function scriptFor(i: TodayItem): string {
  const doctor = i.title.split(' → ')[1] ?? i.title.split(':')[0];
  switch (i.type) {
    case 'request':
      if (unverified(i)) {
        const first = i.facts.find((f) => f.k === 'Patient')?.v.split(' ')[0];
        return `“Namaste, I’m calling from Doctor Dekho. Is this ${first ?? 'the patient'}? You asked to see ${doctor} on ${i.facts.find((f) => f.k === 'Wants')?.v ?? 'the day you chose'}. I’ll check with the clinic and call you back.” Then call the clinic.`;
      }
      return `“Namaste, I’m calling from Doctor Dekho. A patient would like to see ${doctor} on ${i.facts.find((f) => f.k === 'Wants')?.v ?? 'the day they asked for'}. Can you give them a token?”`;
    case 'help': return '“I can help you find the right doctor, but I can’t give medical advice. If it is severe or sudden, please call 108 now.”';
    case 'follow': return '“This is Doctor Dekho, following up on your visit. Would you like another day, another doctor nearby, or is everything fine?”';
    case 'claim': return `“Doctor Dekho here. ${i.title.split(':')[0]}’s profile was claimed today. I’m only checking it was done by the clinic before we mark it as claimed.”`;
    case 'recheck': return `“Doctor Dekho here, checking ${i.title.split(',')[0]}’s days, timings and fee are still as on our page.”`;
    case 'flag':
      if (i.why.startsWith('Doctor asked to be removed')) return `“Doctor Dekho here. We had a request to take ${i.title.replace(/ asked to be removed$/, '')}’s page off our site. Is that what the doctor wants?”`;
      if (i.why.startsWith('Reported as incorrect')) return `“Doctor Dekho here. A patient told us something on ${i.title.replace(/: a patient reported a problem$/, '')}’s page may be wrong. Could we check the days, timings and fee?”`;
      return '“Doctor Dekho here. A few patients couldn’t see the doctor recently. Are the timings on our page still right?”';
  }
}

export function actionsFor(i: TodayItem): TodayAction[] {
  const id = i.refId;
  switch (i.type) {
    case 'request':
      return [
        { key: '1', label: 'Clinic confirmed', ask: 'when', perm: PERM.handle, done: 'Confirmed. The patient has the time on WhatsApp.',
          run: (x) => unclaimedService.outcome(id, { status: 'confirmed', date: x.date, time: x.time || undefined, tokenNote: x.tokenNote || undefined }) },
        { key: '2', label: 'Other time', ask: 'when', perm: PERM.handle, done: 'Other time offered to the patient.',
          run: (x) => unclaimedService.outcome(id, { status: 'suggested', date: x.date, time: x.time || undefined }) },
        { key: '3', label: 'Can’t see them', ask: 'none', perm: PERM.handle, done: 'Declined. Partner doctors offered to the patient.',
          run: () => unclaimedService.outcome(id, { status: 'declined' }) },
        ...(unverified(i) ? [{ key: '4' as const, label: 'Wrong number', ask: 'none' as const, perm: PERM.handle, done: 'Cancelled. Nothing was sent to that number.',
          run: () => unclaimedService.outcome(id, { status: 'cancelled', note: 'Wrong number, or the patient did not ask' }) }] : []),
      ];
    case 'help':
      return [
        { key: '1', label: 'Book or request for them', ask: 'none', perm: PERM.handle, done: '', open: '/doctors/help-calls' },
        { key: '2', label: 'No answer', ask: 'none', perm: PERM.handle, done: 'Noted. It comes back for one more try.',
          run: () => unclaimedService.helpCallOutcome(id, { status: 'no_answer' }) },
        { key: '3', label: 'Nothing needed', ask: 'note', perm: PERM.handle, done: 'Help call closed.',
          run: (x) => unclaimedService.helpCallOutcome(id, { status: 'closed', note: x.note || undefined }) },
      ];
    case 'follow':
      return [
        { key: '1', label: 'Done', ask: 'note', perm: PERM.handle, done: 'Follow-up done.', run: (x) => unclaimedService.handled(id, x.note) },
        { key: '2', label: 'No answer', ask: 'none', perm: PERM.handle, done: 'Closed as no answer.', run: () => unclaimedService.handled(id, 'No answer') },
        { key: '3', label: 'Make a new request', ask: 'none', perm: PERM.handle, done: '', open: '/doctors/follow-ups' },
      ];
    case 'claim':
      return [
        { key: '1', label: 'Approve', ask: 'note', perm: PERM.publish, done: 'Approved. The clinic got the 1HMS offer on WhatsApp.', run: (x) => unclaimedService.approveClaim(id, x.note ?? '') },
        { key: '2', label: 'Approve and fix details', ask: 'note', perm: PERM.publish, done: 'Approved. Make the corrections on the profile.',
          run: (x) => unclaimedService.approveClaim(id, x.note ?? ''), open: i.doctorId ? `/doctors/unclaimed/${i.doctorId}` : undefined },
        { key: '3', label: 'Not genuine', ask: 'note', noteRequired: true, perm: PERM.publish, done: 'Marked as not genuine.', run: (x) => unclaimedService.rejectClaim(id, x.note ?? '') },
      ];
    case 'recheck':
      return [
        { key: '1', label: 'All still right', ask: 'none', perm: PERM.edit, done: 'Marked as checked today.', run: () => unclaimedService.verified(id) },
        { key: '2', label: 'Something changed', ask: 'none', perm: PERM.edit, done: '', open: `/doctors/unclaimed/${id}` },
        { key: '3', label: 'Clinic closed', ask: 'none', perm: PERM.publish, done: 'Taken off Doctor Dekho.', run: () => unclaimedService.delist(id, 'wrong_data') },
      ];
    case 'flag':
      return [
        { key: '1', label: 'Checked, all fine', ask: 'none', perm: PERM.publish, done: 'Flag cleared.', run: () => unclaimedService.clearFlag(id) },
        { key: '2', label: 'Fix the profile', ask: 'none', perm: PERM.edit, done: '', open: `/doctors/unclaimed/${id}` },
        { key: '3', label: 'Take it off', ask: 'none', perm: PERM.publish, done: 'Taken off Doctor Dekho.', run: () => unclaimedService.delist(id, 'repeated_failures') },
      ];
  }
}

/** The patient's preferred slot as a likely time: the default answer when the clinic confirms. */
export function slotTime(slot?: string | null): string {
  return slot === 'morning' ? '10:00' : slot === 'afternoon' ? '14:00' : slot === 'evening' ? '17:30' : '';
}

/** Items still to show: everything not finished here, optionally of one type. */
export function visible(items: TodayItem[], hidden: string[], type: string): TodayItem[] {
  return items.filter((i) => !hidden.includes(i.key) && (type === 'all' || i.type === type || (type === 'recheck' && i.type === 'flag')));
}

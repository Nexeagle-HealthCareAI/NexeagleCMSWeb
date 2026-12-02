import type { Overview } from './unclaimedService';

/** Kept share of the step before, as a whole percent ("" for the first step or after an empty one). */
export function keptShare(funnel: Overview['funnel'], i: number): string {
  if (i === 0 || funnel[i - 1].count === 0) return '';
  return `${Math.round((funnel[i].count / funnel[i - 1].count) * 100)}%`;
}

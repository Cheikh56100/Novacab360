import { isDateOnlyBefore } from '../strategic/dateOnly.js';

/** A mission is late only while it is still actionable. */
export function isMissionLate(mission, today) {
  if (!mission?.due_date) return false;
  if (['completed', 'cancelled', 'archived'].includes(mission.status)) return false;
  return isDateOnlyBefore(mission.due_date, today);
}

export function summarizeMissions(rows = [], today) {
  return {
    all: rows.length,
    active: rows.filter(row => ['planned', 'in_progress'].includes(row.status)).length,
    late: rows.filter(row => isMissionLate(row, today)).length,
    done: rows.filter(row => row.status === 'completed').length,
  };
}

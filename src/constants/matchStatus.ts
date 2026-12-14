export const LIVE_STATUSES = new Set([
  'IN_PLAY',
  'LIVE',
  'PAUSED',
  'HALFTIME',
  '1H',
  '2H',
  'HT',
]);

export const UPCOMING_STATUSES = new Set([
  'SCHEDULED',
  'TIMED',
  'NS',
  'NOT_STARTED',
]);

export const FINISHED_STATUSES = new Set([
  'FINISHED',
  'FT',
  'AET',
  'PEN',
]);

export const CANCELLED_OR_POSTPONED_STATUSES = new Set([
  'POSTPONED',
  'CANCELLED',
  'CANCELED',
  'SUSPENDED',
  'ABANDONED',
]);

export function normalizeMatchStatus(status?: string | null): string {
  return String(status || '').trim().toUpperCase();
}

export function isLiveStatus(status?: string | null): boolean {
  return LIVE_STATUSES.has(normalizeMatchStatus(status));
}

export function isUpcomingStatus(status?: string | null): boolean {
  return UPCOMING_STATUSES.has(normalizeMatchStatus(status));
}

export function isFinishedStatus(status?: string | null): boolean {
  return FINISHED_STATUSES.has(normalizeMatchStatus(status));
}

export function isCancelledOrPostponedStatus(status?: string | null): boolean {
  return CANCELLED_OR_POSTPONED_STATUSES.has(normalizeMatchStatus(status));
}

export function formatMatchStatusLabel(status?: string | null): string {
  const normalized = normalizeMatchStatus(status);
  switch (normalized) {
    case 'IN_PLAY':
    case 'LIVE':
    case '1H':
    case '2H':
      return 'LIVE';
    case 'PAUSED':
    case 'HALFTIME':
    case 'HT':
      return 'HT';
    case 'FINISHED':
    case 'FT':
    case 'AET':
    case 'PEN':
      return 'FT';
    case 'POSTPONED':
      return 'HOÃN';
    case 'CANCELLED':
    case 'CANCELED':
      return 'HỦY';
    case 'SUSPENDED':
      return 'TẠM DỪNG';
    case 'ABANDONED':
      return 'BỎ DỞ';
    default:
      return normalized;
  }
}

function isValidTimeZone(tz) {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function safeTimeZone(tz) {
  return isValidTimeZone(tz) ? tz : 'UTC';
}

function getPartsInTimezone(date = new Date(), timezone = 'UTC') {
  const tz = safeTimeZone(timezone);
  const d = date instanceof Date ? date : new Date(date);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = {};
  for (const part of formatter.formatToParts(d)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour,
    minute: parts.minute,
    second: parts.second,
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    monthKey: `${parts.year}-${parts.month}`,
    timeKey: `${hour}:${parts.minute}`,
  };
}

function getDateKeyInTimezone(date = new Date(), timezone = 'UTC') {
  return getPartsInTimezone(date, timezone).dateKey;
}

function getMonthKeyInTimezone(date = new Date(), timezone = 'UTC') {
  return getPartsInTimezone(date, timezone).monthKey;
}

function parseDateKeyUTC(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatDateKeyUTC(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToDateKey(dateKey, deltaDays) {
  const dt = parseDateKeyUTC(dateKey);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatDateKeyUTC(dt);
}

function diffDateKeysInDays(fromDateKey, toDateKey) {
  const a = parseDateKeyUTC(fromDateKey).getTime();
  const b = parseDateKeyUTC(toDateKey).getTime();
  return Math.round((b - a) / 86400000);
}

function getDayOfWeekFromDateKey(dateKey) {
  return parseDateKeyUTC(dateKey).getUTCDay(); // 0 (Sun) - 6 (Sat)
}

function computeNextRecurrenceDate(currentDate, recurrence) {
  if (!recurrence || !recurrence.frequency || recurrence.frequency === 'NONE') {
    return null;
  }
  const base = currentDate ? new Date(currentDate) : new Date();
  const interval = Math.max(1, Number(recurrence.interval) || 1);
  const next = new Date(base);

  switch (recurrence.frequency) {
    case 'DAILY':
      next.setUTCDate(next.getUTCDate() + interval);
      break;
    case 'WEEKLY':
      next.setUTCDate(next.getUTCDate() + 7 * interval);
      break;
    case 'MONTHLY':
      next.setUTCMonth(next.getUTCMonth() + interval);
      break;
    case 'YEARLY':
      next.setUTCFullYear(next.getUTCFullYear() + interval);
      break;
    case 'CUSTOM':
      next.setUTCDate(next.getUTCDate() + interval);
      break;
    default:
      return null;
  }

  if (recurrence.endDate && next > new Date(recurrence.endDate)) {
    return null;
  }
  return next;
}

module.exports = {
  isValidTimeZone,
  safeTimeZone,
  getPartsInTimezone,
  getDateKeyInTimezone,
  getMonthKeyInTimezone,
  parseDateKeyUTC,
  formatDateKeyUTC,
  addDaysToDateKey,
  diffDateKeysInDays,
  getDayOfWeekFromDateKey,
  computeNextRecurrenceDate,
};

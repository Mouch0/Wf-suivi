// Utilitaires de dates : tout est calculé en UTC, comme les resets de Warframe
// (reset quotidien à 00:00 UTC, reset hebdomadaire le lundi à 00:00 UTC).
export const DAY = 86400000;
export const pad = (n) => String(n).padStart(2, '0');

export const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const parseYmd = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const today = () => ymd(new Date());
export const addDays = (s, n) => ymd(new Date(parseYmd(s).getTime() + n * DAY));
/** Lundi (UTC) de la semaine contenant la date `s`. */
export const weekStart = (s) => addDays(s, -((parseYmd(s).getUTCDay() + 6) % 7));

export const nextDailyReset = (now = Date.now()) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
};
export const nextWeeklyReset = (now = Date.now()) =>
  parseYmd(weekStart(ymd(new Date(now)))).getTime() + 7 * DAY;

export function fmtCountdown(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d) return `${d} j ${h} h`;
  if (h) return `${h} h ${pad(mm)}`;
  return `${mm} min`;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const fShort = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const fmtLong = (s) => cap(fLong.format(parseYmd(s)));
export const fmtShort = (s) => fShort.format(parseYmd(s));

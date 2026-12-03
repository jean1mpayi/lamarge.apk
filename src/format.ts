const weekdays = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const months = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];
const shortMonths = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

const shortWeekdays = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];

const pad = (value: number) => value.toString().padStart(2, "0");

/** « 2026-12-01 » → « Mar. 1 déc. 2026 » (ticket de réservation). */
export function shortDateLabel(value: string) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return `${shortWeekdays[date.getDay()]} ${date.getDate()} ${shortMonths[date.getMonth()]} ${date.getFullYear()}`;
}

/** « 12345.5 » → « 12 345,50 » ; les montants ronds restent sans décimales. */
export function formatMoney(value: string | number) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  const isWhole = Number.isInteger(amount);
  const [integerPart, decimals] = Math.abs(amount)
    .toFixed(isWhole ? 0 : 2)
    .split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${amount < 0 ? "−" : ""}${grouped}${decimals ? `,${decimals}` : ""}`;
}

/** Date locale au format de l'API : « 2026-11-05 ». */
export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** « 2026-11-05 » → Date à midi (évite les décalages de fuseau). */
export function fromIsoDate(value: string) {
  return new Date(`${value}T12:00:00`);
}

export function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** « Jeudi 5 novembre » */
export function longDayLabel(date: Date) {
  const day = weekdays[date.getDay()];
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} ${date.getDate()} ${months[date.getMonth()]}`;
}

/** Pastille de jour : { weekday: "JEU", day: "6" } */
export function dayChip(date: Date) {
  return {
    weekday: weekdays[date.getDay()].slice(0, 3).toUpperCase(),
    day: String(date.getDate()),
  };
}

/** « 14:30:00 » → « 14:30 » */
export function shortTime(value: string | null | undefined) {
  return value ? value.slice(0, 5) : "";
}

/** « Aujourd’hui · 14:05 », « Hier · 09:12 » ou « 3 nov. » */
export function relativeDayLabel(value: string, now: Date) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (toIsoDate(date) === toIsoDate(now)) return `Aujourd’hui · ${time}`;
  if (toIsoDate(date) === toIsoDate(addDays(now, -1))) return `Hier · ${time}`;
  return `${date.getDate()} ${shortMonths[date.getMonth()]}`;
}

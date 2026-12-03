/**
 * Événements (concerts, spectacles, festivals…) — calqué sur `events.models.Event` côté Django.
 *
 * Contrat d'API attendu (pas encore exposé par le backend, qui n'a que les pages HTML /evenements/) :
 *   GET  api/events/?periode=a_venir|passes&type=<catégorie>   → liste (tableau ou { results, next })
 *   GET  api/events/<slug>/                                    → fiche
 *   POST api/events/  (multipart, utilisateur authentifié)      → création, renvoie l'événement créé
 * Les champs sont ceux du modèle ; les valeurs calculées (libellé « Dans 12 jours », prix affiché,
 * réservable…) sont recalculées ici à partir des champs bruts.
 */
import { isAxiosError } from "axios";

import api from "@/api";
import { getApiErrorMessage } from "@/components/toast";

export const EVENTS_ENDPOINT = "events/";

export type EventCategory =
  | "concert"
  | "spectacle"
  | "festival"
  | "conference"
  | "projection"
  | "exposition"
  | "autre";

export type EventStatus = "scheduled" | "sold_out" | "postponed" | "cancelled";

export type EventCurrency = "USD" | "CDF";

export type EventPeriod = "a_venir" | "passes";

export type Evenement = {
  id: number;
  slug: string;
  title: string;
  category: EventCategory | string;
  summary?: string;
  description?: string;
  image?: string | null;
  artists?: string;
  starts_at: string;
  ends_at?: string | null;
  doors_open_at?: string | null;
  venue_name: string;
  address?: string;
  city?: string;
  map_url?: string;
  is_free?: boolean;
  price_from?: string | number | null;
  currency?: EventCurrency | string;
  booking_url?: string;
  booking_label?: string;
  status?: EventStatus | string;
  organizer?: string;
  contact_phone?: string;
  contact_email?: string;
  age_restriction?: number | null;
  is_featured?: boolean;
  is_published?: boolean;
  created_at?: string;
};

export type EventListResponse =
  | Evenement[]
  | { results: Evenement[]; next?: string | null };

export const eventCategories: { value: EventCategory; label: string }[] = [
  { value: "concert", label: "Concert" },
  { value: "spectacle", label: "Spectacle" },
  { value: "festival", label: "Festival" },
  { value: "conference", label: "Conférence" },
  { value: "projection", label: "Projection" },
  { value: "exposition", label: "Exposition" },
  { value: "autre", label: "Autre" },
];

export const eventStatuses: {
  value: EventStatus;
  label: string;
  background: string;
  text: string;
}[] = [
  {
    value: "scheduled",
    label: "Prévu",
    background: "bg-emerald-400/15",
    text: "text-emerald-300",
  },
  {
    value: "sold_out",
    label: "Complet",
    background: "bg-amber-400/15",
    text: "text-amber-300",
  },
  {
    value: "postponed",
    label: "Reporté",
    background: "bg-sky-400/15",
    text: "text-sky-300",
  },
  {
    value: "cancelled",
    label: "Annulé",
    background: "bg-rose-400/15",
    text: "text-rose-300",
  },
];

export const eventCurrencies: { value: EventCurrency; label: string }[] = [
  { value: "USD", label: "USD" },
  { value: "CDF", label: "CDF" },
];

export function eventList(data: EventListResponse) {
  if (Array.isArray(data)) return { items: data, next: null };
  return { items: data.results ?? [], next: data.next ?? null };
}

export function categoryLabel(category: Evenement["category"]) {
  return (
    eventCategories.find((item) => item.value === category)?.label ??
    String(category ?? "")
  );
}

export function statusInfo(status: Evenement["status"]) {
  return eventStatuses.find((item) => item.value === status) ?? eventStatuses[0];
}

// --- État dans le temps (miroir des propriétés du modèle) -------------------

function toDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function startDate(event: Evenement) {
  return toDate(event.starts_at);
}

export function endDate(event: Evenement) {
  return toDate(event.ends_at);
}

function endOrStart(event: Evenement) {
  return endDate(event) ?? startDate(event);
}

export function isPast(event: Evenement, now = new Date()) {
  const end = endOrStart(event);
  return end ? end.getTime() < now.getTime() : false;
}

export function isOngoing(event: Evenement, now = new Date()) {
  const start = startDate(event);
  const end = endOrStart(event);
  if (!start || !end) return false;
  return start.getTime() <= now.getTime() && now.getTime() <= end.getTime();
}

export function isUpcoming(event: Evenement, now = new Date()) {
  const start = startDate(event);
  return start ? start.getTime() > now.getTime() : false;
}

function calendarDaysBetween(from: Date, to: Date) {
  const fromDay = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const toDay = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toDay.getTime() - fromDay.getTime()) / 86_400_000);
}

/** « En cours », « Terminé », « Aujourd'hui », « Demain », « Dans 12 jours ». */
export function whenLabel(event: Evenement, now = new Date()) {
  if (isOngoing(event, now)) return "En cours";
  if (isPast(event, now)) return "Terminé";
  const start = startDate(event);
  if (!start) return "";
  const days = calendarDaysBetween(now, start);
  if (days <= 0) return "Aujourd’hui";
  if (days === 1) return "Demain";
  return `Dans ${days} jours`;
}

export function countdown(event: Evenement, now = new Date()) {
  const start = startDate(event);
  let remaining = start
    ? Math.max(0, Math.floor((start.getTime() - now.getTime()) / 1000))
    : 0;
  const days = Math.floor(remaining / 86_400);
  remaining -= days * 86_400;
  const hours = Math.floor(remaining / 3600);
  remaining -= hours * 3600;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining - minutes * 60;
  return { days, hours, minutes, seconds };
}

export function isBookable(event: Evenement, now = new Date()) {
  return (
    Boolean(event.booking_url) &&
    (event.status === "scheduled" ||
      event.status === "postponed" ||
      event.status == null) &&
    !isPast(event, now)
  );
}

// --- Affichage ---------------------------------------------------------------

function formatAmount(value: number) {
  const fixed = Number.isInteger(value) ? value.toFixed(0) : value.toFixed(2);
  const [integerPart, decimals] = fixed.split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return decimals ? `${grouped},${decimals}` : grouped;
}

export function priceLabel(event: Evenement) {
  if (event.is_free) return "Gratuit";
  if (event.price_from == null || event.price_from === "") return "";
  const amount = Number(event.price_from);
  if (!Number.isFinite(amount)) return "";
  return `À partir de ${formatAmount(amount)} ${event.currency ?? "USD"}`;
}

export function artistList(event: Evenement) {
  return (event.artists ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

const weekdays = [
  "dimanche",
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
];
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

const pad = (value: number) => value.toString().padStart(2, "0");

/** « samedi 14 novembre 2026 » */
export function formatLongDate(date: Date) {
  return `${weekdays[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/** « 14/11/2026 » */
export function formatShortDate(date: Date) {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** « 20:00 » */
export function formatTime(date: Date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Pastille de date des cartes : { day: "14", month: "NOV." } */
export function dateBadge(event: Evenement) {
  const start = startDate(event);
  if (!start) return null;
  return {
    day: String(start.getDate()),
    month: shortMonths[start.getMonth()].toUpperCase(),
  };
}

function isSameDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

/** Ligne de date des cartes : « sam. 14 nov. · 20:00 » */
export function shortSchedule(event: Evenement) {
  const start = startDate(event);
  if (!start) return "";
  const day = weekdays[start.getDay()].slice(0, 3);
  return `${day}. ${start.getDate()} ${shortMonths[start.getMonth()]} · ${formatTime(start)}`;
}

/** Lignes de date de la fiche (début, et fin si elle existe). */
export function scheduleLines(event: Evenement) {
  const start = startDate(event);
  const end = endDate(event);
  if (!start) return [];
  const startLine = `${formatLongDate(start)} · ${formatTime(start)}`;
  if (!end) return [startLine];
  if (isSameDay(start, end)) return [`${startLine} – ${formatTime(end)}`];
  return [
    `Du ${startLine}`,
    `Au ${formatLongDate(end)} · ${formatTime(end)}`,
  ];
}

/** « 19:00:00 » → « 19:00 » */
export function doorsLabel(value: string | null | undefined) {
  if (!value) return "";
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  return match ? `${pad(Number(match[1]))}:${match[2]}` : value;
}

export function locationLine(event: Evenement) {
  return [event.venue_name, event.city].filter(Boolean).join(" · ");
}

export function fullAddress(event: Evenement) {
  return [event.venue_name, event.address, event.city]
    .filter(Boolean)
    .join(", ");
}

/** Texte Markdown → texte lisible (titres, gras, liens). */
export function stripMarkdown(text: string) {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1$2")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .trim();
}

// --- Liens vers le site --------------------------------------------------------

function siteBaseUrl() {
  const apiBase = String(api.defaults.baseURL ?? "https://www.lamargerdc.com/api/");
  return apiBase.replace(/api\/?$/, "");
}

export function eventPageUrl(slug: string) {
  return `${siteBaseUrl()}evenements/${encodeURIComponent(slug)}/`;
}

export function eventCalendarUrl(slug: string) {
  return `${siteBaseUrl()}evenements/${encodeURIComponent(slug)}/calendrier.ics`;
}

export function mapsUrl(event: Evenement) {
  if (event.map_url) return event.map_url;
  const query = fullAddress(event);
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

// --- Erreurs -------------------------------------------------------------------

/** Tant que l'API n'est pas déployée, la liste et la création répondent 404. */
export function eventsApiErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error) && error.response?.status === 404) {
    return "Les événements ne sont pas encore disponibles sur le serveur.";
  }
  return getApiErrorMessage(error, fallback);
}

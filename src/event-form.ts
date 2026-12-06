/**
 * Formulaire de création d'un événement (src/app/create/Evenement.tsx) : valeurs de départ, contrôle des
 * champs avant envoi et corps multipart attendu par `POST api/events/` (voir src/events.ts).
 */
import type { ImagePickerAsset } from "expo-image-picker";
import { Platform } from "react-native";

import {
  type EventCategory,
  type EventCurrency,
  type EventStatus,
  formatTime,
} from "@/events";

export type EventForm = {
  title: string;
  category: EventCategory;
  summary: string;
  description: string;
  artists: string;
  venue_name: string;
  address: string;
  city: string;
  map_url: string;
  is_free: boolean;
  price_from: string;
  currency: EventCurrency;
  booking_url: string;
  booking_label: string;
  status: EventStatus;
  organizer: string;
  contact_phone: string;
  contact_email: string;
  age_restriction: string;
  is_published: boolean;
  is_featured: boolean;
};

/** Dates choisies hors du formulaire texte (sélecteurs de date et d'heure). */
export type EventDates = {
  startsAt: Date | null;
  endsAt: Date | null;
  doorsOpenAt: Date | null;
};

export const initialForm: EventForm = {
  title: "",
  category: "concert",
  summary: "",
  description: "",
  artists: "",
  venue_name: "",
  address: "",
  city: "Kinshasa",
  map_url: "",
  is_free: false,
  price_from: "",
  currency: "USD",
  booking_url: "",
  booking_label: "Réserver",
  status: "scheduled",
  organizer: "",
  contact_phone: "",
  contact_email: "",
  age_restriction: "",
  is_published: true,
  is_featured: false,
};

export const SUMMARY_MAX = 300;
const urlPattern = /^https?:\/\/\S+\.\S+$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const pricePattern = /^\d{1,8}(\.\d{1,2})?$/;

/** Début proposé par défaut : dans une semaine, à 20 h. */
export function defaultStart(now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + 7);
  date.setHours(20, 0, 0, 0);
  return date;
}

export function addHours(date: Date, hours: number) {
  return new Date(date.getTime() + hours * 3_600_000);
}

/** Remplace la date OU l'heure de `base` par celle choisie. */
export function combine(base: Date, picked: Date, mode: "date" | "time") {
  const result = new Date(base);
  if (mode === "date") {
    result.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
  } else {
    result.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
  }
  return result;
}

/** « a, b et c » */
export function joinWithEt(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
}

/** Prix saisi, virgule décimale acceptée. */
export function normalizedPrice(form: EventForm) {
  return form.price_from.trim().replace(",", ".");
}

export type FormProblem = { title: string; message: string };

/** Les quatre étapes de la création (src/app/create/Evenement.tsx). */
export const ETAPES_EVENEMENT = {
  1: { titre: "Présentation", aide: "Titre, type, texte et image." },
  2: { titre: "Date et lieu", aide: "Quand et où se passe l’événement." },
  3: { titre: "Billetterie et contact", aide: "Prix, réservation et organisateur. Tout est facultatif." },
  4: { titre: "Publication", aide: "Vérifiez, puis créez l’événement." },
} as const;

export type EtapeEvenement = keyof typeof ETAPES_EVENEMENT;
export const NOMBRE_ETAPES = 4;

function manquants(items: (string | false)[]): FormProblem | null {
  const missing = items.filter((item): item is string => Boolean(item));
  return missing.length > 0
    ? { title: "Formulaire incomplet", message: `Ajoutez ${joinWithEt(missing)}.` }
    : null;
}

function problemeDates({ startsAt, endsAt }: EventDates): FormProblem | null {
  if (startsAt && endsAt && endsAt.getTime() < startsAt.getTime()) {
    return { title: "Dates incohérentes", message: "La fin doit être après le début." };
  }
  return null;
}

function problemePrix(form: EventForm): FormProblem | null {
  const price = normalizedPrice(form);
  if (!form.is_free && price && !pricePattern.test(price)) {
    return {
      title: "Prix invalide",
      message: "Saisissez un montant positif, par ex. 15 ou 12.50.",
    };
  }
  return null;
}

function problemeLien(value: string, label: string): FormProblem | null {
  if (value.trim() && !urlPattern.test(value.trim())) {
    return { title: "Lien invalide", message: `${label} : commencez par https://` };
  }
  return null;
}

function problemeContact(form: EventForm): FormProblem | null {
  if (form.contact_email.trim() && !emailPattern.test(form.contact_email.trim())) {
    return { title: "E-mail invalide", message: "Vérifiez l’adresse e-mail de contact." };
  }
  const age = form.age_restriction.trim();
  if (age && !/^\d{1,2}$/.test(age)) {
    return { title: "Âge invalide", message: "Saisissez un âge minimum entre 0 et 99." };
  }
  return null;
}

/**
 * Ce qui empêche de passer à l'étape suivante, ou null. À la dernière étape, le contrôle complet avant envoi
 * (`eventFormProblem`).
 */
export function problemeEtape(
  etape: EtapeEvenement,
  form: EventForm,
  hasImage: boolean,
  dates: EventDates,
): FormProblem | null {
  switch (etape) {
    case 1:
      return manquants([!form.title.trim() && "le titre", !hasImage && "l’image"]);
    case 2:
      return (
        manquants([!dates.startsAt && "la date de début", !form.venue_name.trim() && "le lieu"]) ??
        problemeDates(dates) ??
        problemeLien(form.map_url, "Lien de la carte")
      );
    case 3:
      return (
        problemePrix(form) ??
        problemeLien(form.booking_url, "Lien de réservation") ??
        problemeContact(form)
      );
    case 4:
      return eventFormProblem(form, hasImage, dates);
  }
}

/** Première étape où se trouve un problème du formulaire complet (pour y renvoyer), ou null. */
export function etapeAReprendre(
  form: EventForm,
  hasImage: boolean,
  dates: EventDates,
): EtapeEvenement | null {
  for (const etape of [1, 2, 3] as const) {
    if (problemeEtape(etape, form, hasImage, dates)) return etape;
  }
  return null;
}

/**
 * Premier problème qui empêche l'envoi, ou null si le formulaire peut partir. Les champs obligatoires
 * manquants sont tous cités dans un seul message.
 */
export function eventFormProblem(
  form: EventForm,
  hasImage: boolean,
  dates: EventDates,
): FormProblem | null {
  return (
    manquants([
      !form.title.trim() && "le titre",
      !hasImage && "l’image",
      !dates.startsAt && "la date de début",
      !form.venue_name.trim() && "le lieu",
    ]) ??
    problemeDates(dates) ??
    problemePrix(form) ??
    problemeLien(form.map_url, "Lien de la carte") ??
    problemeLien(form.booking_url, "Lien de réservation") ??
    problemeContact(form)
  );
}

function appendImage(formData: FormData, field: string, asset: ImagePickerAsset) {
  const filename = asset.fileName ?? `${field}.jpg`;
  if (Platform.OS === "web" && asset.file) {
    formData.append(field, asset.file, filename);
    return;
  }

  formData.append(field, {
    uri: asset.uri,
    name: filename,
    type: asset.mimeType ?? "image/jpeg",
  } as unknown as Blob);
}

/** Corps multipart de `POST api/events/`, à n'appeler qu'une fois `eventFormProblem` à null. */
export function buildEventFormData(
  form: EventForm,
  image: ImagePickerAsset,
  startsAt: Date,
  { endsAt, doorsOpenAt }: Omit<EventDates, "startsAt">,
) {
  const price = normalizedPrice(form);
  const age = form.age_restriction.trim();
  const formData = new FormData();
  formData.append("title", form.title.trim());
  formData.append("category", form.category);
  formData.append("summary", form.summary.trim());
  formData.append("description", form.description.trim());
  formData.append("artists", form.artists.trim());
  appendImage(formData, "image", image);
  formData.append("starts_at", startsAt.toISOString());
  if (endsAt) formData.append("ends_at", endsAt.toISOString());
  if (doorsOpenAt) formData.append("doors_open_at", formatTime(doorsOpenAt));
  formData.append("venue_name", form.venue_name.trim());
  formData.append("address", form.address.trim());
  formData.append("city", form.city.trim() || "Kinshasa");
  formData.append("map_url", form.map_url.trim());
  formData.append("is_free", String(form.is_free));
  if (!form.is_free && price) formData.append("price_from", price);
  formData.append("currency", form.currency);
  formData.append("booking_url", form.booking_url.trim());
  formData.append("booking_label", form.booking_label.trim() || "Réserver");
  formData.append("status", form.status);
  formData.append("organizer", form.organizer.trim());
  formData.append("contact_phone", form.contact_phone.trim());
  formData.append("contact_email", form.contact_email.trim());
  if (age) formData.append("age_restriction", age);
  formData.append("is_published", String(form.is_published));
  formData.append("is_featured", String(form.is_featured));
  return formData;
}

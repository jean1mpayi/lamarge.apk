/**
 * Liste des réservations (src/app/(tabs)/reservation.tsx) : types, filtres et tri, sans rien d'affiché. La recherche, le
 * tri et le filtre par pack sont ignorés par le serveur pour qui ne voit pas les finances (rôle Production) ; l'app
 * ne les envoie donc pas.
 *
 * Par défaut (docs/PLAN_ROLES.md du backend, D19), la liste montre le mois affiché par le calendrier, sans les
 * tournages publiés ou annulés : ils n'apparaissent que si on choisit leur statut, ou « Tous les statuts ». Une
 * recherche porte sur toutes les dates et tous les statuts (on cherche souvent un ancien tournage) ; une date de
 * tournage précise remplace le mois.
 */
import type { ChoiceOption } from "@/choices";
import { STATUTS } from "@/statuts-reservation";

export type ReservationListItem = {
  id: string;
  name: string;
  domain: string;
  reservation_type?: string | null;
  // Absents pour un compte qui ne voit pas les finances (rôle Production).
  amount?: string;
  devise?: string;
  devise_label?: string;
  pack?: string;
  payment_method?: string;
  phone_number: string;
  date_of_shooting: string;
  date_of_publication: string;
  time: string;
  status: string;
};

export type ReservationFilters = {
  reservationType: string;
  category: string;
  /** "" : en cours (sans publiés ni annulés) ; TOUS_LES_STATUTS ; sinon un statut précis. */
  status: string;
  shootingDate: Date | null;
  /** "mois" : le mois du calendrier ; "toutes" : toutes les dates. */
  period: Periode;
  ordering: string;
};

export type Periode = "mois" | "toutes";

export const TOUS_LES_STATUTS = "tous";
/** Statuts masqués tant qu'on ne les choisit pas : le tournage n'appelle plus rien. */
export const STATUTS_MASQUES = ["publié", "annulé"];

export const initialFilters: ReservationFilters = {
  reservationType: "",
  category: "",
  status: "",
  shootingDate: null,
  period: "mois",
  ordering: "date_of_shooting",
};

export const statusFilterOptions: ChoiceOption[] = [
  { label: "En cours", value: "" },
  { label: "Tous les statuts", value: TOUS_LES_STATUTS },
  ...STATUTS.map((statut) => ({ label: statut.label, value: statut.value })),
];

export const periodOptions: { label: string; value: Periode }[] = [
  { label: "Mois du calendrier", value: "mois" },
  { label: "Toutes les dates", value: "toutes" },
];

export const MOIS = [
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

/** Premier jour du mois de `date` (le mois affiché par le calendrier et la liste). */
export function premierDuMois(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function moisLabel(month: Date) {
  return `${MOIS[month.getMonth()]} ${month.getFullYear()}`;
}

/** Bornes `du` et `au` (incluses) du mois, au format AAAA-MM-JJ. */
export function bornesDuMois(month: Date) {
  return {
    du: formatDate(new Date(month.getFullYear(), month.getMonth(), 1, 12)),
    au: formatDate(new Date(month.getFullYear(), month.getMonth() + 1, 0, 12)),
  };
}

/** Le mois sert-il de filtre ? Pas pendant une recherche, ni avec une date précise. */
export function filtreParMois(filters: ReservationFilters, search: string) {
  return filters.period === "mois" && !filters.shootingDate && !search;
}

export function statusFilterLabel(status: string) {
  return optionLabel(statusFilterOptions, status);
}

export const orderingOptions: ChoiceOption[] = [
  { label: "Tournage : plus proche", value: "date_of_shooting" },
  { label: "Tournage : plus lointain", value: "-date_of_shooting" },
  { label: "Publication : plus proche", value: "date_of_publication" },
  { label: "Publication : plus lointaine", value: "-date_of_publication" },
  { label: "Création : récent d’abord", value: "-created_at" },
  { label: "Création : ancien d’abord", value: "created_at" },
  { label: "Statut A → Z", value: "status" },
  { label: "Pack A → Z", value: "pack" },
];

/** Tris proposés : sans le droit de voir les finances, pas de tri par pack. */
export function sortOptionsFor(canSeeFinances: boolean) {
  return canSeeFinances
    ? orderingOptions
    : orderingOptions.filter((option) => option.value !== "pack");
}

/** Filtres rapides au-dessus de la liste. */
export const quickStatusFilters: ChoiceOption[] = [
  { label: "À tourner", value: "a_tourner" },
  { label: "À monter", value: "a_monter" },
  { label: "À publier", value: "a_publier" },
];

export function formatDate(date: Date) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function optionLabel(options: ChoiceOption[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

export function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** Paramètres de `GET reservations/` pour ces filtres, cette recherche et ce mois (sans la page). */
export function listParams(
  filters: ReservationFilters,
  search: string,
  canSeeFinances: boolean,
  month: Date,
) {
  const query: Record<string, string> = { ordering: filters.ordering };
  if (filters.reservationType) query.reservation_type = filters.reservationType;
  if (filters.category && canSeeFinances) query.category = filters.category;
  if (filters.status && filters.status !== TOUS_LES_STATUTS) query.status = filters.status;
  // Un serveur plus ancien ignore `exclure_statut` : il renvoie alors aussi les publiées et annulées.
  else if (!filters.status && !search) query.exclure_statut = STATUTS_MASQUES.join(",");
  if (filters.shootingDate) query.date_tournage = formatDate(filters.shootingDate);
  if (filtreParMois(filters, search)) Object.assign(query, bornesDuMois(month));
  if (search) query.search = search;
  return query;
}

/** Filtres changés par rapport à l'ouverture (le mois, réglé par les flèches, n'en est pas un). */
export function activeFilterCount(filters: ReservationFilters) {
  return [
    filters.reservationType,
    filters.category,
    filters.status,
    filters.shootingDate,
    filters.period !== "mois",
  ].filter(Boolean).length;
}

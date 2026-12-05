/**
 * Liste des réservations (src/app/reservation.tsx) : types, filtres et tri, sans rien d'affiché. La recherche, le
 * tri et le filtre par pack sont ignorés par le serveur pour qui ne voit pas les finances (rôle Production) ; l'app
 * ne les envoie donc pas.
 */
import type { ChoiceOption } from "@/choices";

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
  status: string;
  shootingDate: Date | null;
  ordering: string;
};

export const initialFilters: ReservationFilters = {
  reservationType: "",
  category: "",
  status: "",
  shootingDate: null,
  ordering: "date_of_shooting",
};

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

/** Paramètres de `GET reservations/` pour ces filtres et cette recherche (sans la page). */
export function listParams(
  filters: ReservationFilters,
  search: string,
  canSeeFinances: boolean,
) {
  const query: Record<string, string> = { ordering: filters.ordering };
  if (filters.reservationType) query.reservation_type = filters.reservationType;
  if (filters.category && canSeeFinances) query.category = filters.category;
  if (filters.status) query.status = filters.status;
  if (filters.shootingDate) query.date_tournage = formatDate(filters.shootingDate);
  if (search) query.search = search;
  return query;
}

export function activeFilterCount(filters: ReservationFilters) {
  return [
    filters.reservationType,
    filters.category,
    filters.status,
    filters.shootingDate,
  ].filter(Boolean).length;
}

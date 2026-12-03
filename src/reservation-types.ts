/**
 * Catégories de réservation (champ `reservation_type`) : la liste vient du serveur
 * (`GET reservations/types/`), comme les packs ; `reservationTypeOptions` est la liste connue à la
 * sortie de cette version de l'app (affichage immédiat, repli hors ligne).
 */
import { createServerChoices, type ChoiceOption } from "@/choices";

export const reservationTypeOptions: ChoiceOption[] = [
  { label: "Musique", value: "musique" },
  { label: "Gospel", value: "gospel" },
  { label: "Politique", value: "politique" },
  { label: "Sport", value: "sport" },
  { label: "Culture", value: "culture" },
  { label: "Cinéma", value: "cinema" },
  { label: "Humour", value: "humour" },
  { label: "Mode", value: "mode" },
  { label: "Entrepreneuriat", value: "entrepreneuriat" },
  { label: "Numérique", value: "numerique" },
  { label: "Santé", value: "sante" },
  { label: "Éducation", value: "education" },
  { label: "Gastronomie", value: "gastronomie" },
  { label: "Associatif", value: "associatif" },
  { label: "Autre", value: "autre" },
];

const reservationTypes = createServerChoices(
  "reservations/types/",
  reservationTypeOptions,
);

export const useReservationTypes = reservationTypes.useChoices;

/** Libellé d'un type, ou `null` si la réservation n'en a pas (anciennes réservations). */
export function reservationTypeLabel(
  value: string | null | undefined,
  options: ChoiceOption[] = reservationTypeOptions,
) {
  if (!value) {
    return null;
  }

  return options.find((option) => option.value === value)?.label ?? value;
}

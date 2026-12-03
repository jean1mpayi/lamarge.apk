/**
 * Packs de réservation : la liste vient du serveur (`GET reservations/packs/`, lue dans le modèle
 * Django), pour qu'un pack ajouté côté backend apparaisse sans nouvelle version de l'app.
 */
import { choiceLabel, createServerChoices, type ChoiceOption } from "@/choices";

export type PackOption = ChoiceOption;

/** Liste connue à la sortie de cette version de l'app : affichage immédiat et repli hors ligne. */
export const KNOWN_PACKS: PackOption[] = [
  { label: "Standard", value: "standard" },
  { label: "Premium", value: "premium" },
  { label: "Tournage externe", value: "tournage_externe" },
  // Clé du serveur, faute de frappe comprise.
  { label: "Publication externe", value: "publiction_externe" },
  { label: "Prestation artiste", value: "prestation_artiste" },
];

const packs = createServerChoices("reservations/packs/", KNOWN_PACKS);

export const loadPacks = packs.load;
export const usePacks = packs.useChoices;
export const packLabel = choiceLabel;

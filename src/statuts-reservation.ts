/**
 * Statuts d'une réservation et ceux que le compte connecté peut lui donner. Même règle que le serveur
 * (lamarge/reservation/statuts.py, docs/PLAN_ROLES.md D12 et D13), qui reste seul à accepter ou refuser :
 *
 * - qui peut modifier la réservation (administration) : tous les statuts ;
 * - la Production (`changer_statut` sans `modifier`) : la chaîne de production seulement, en avant comme en
 *   arrière pour corriger une erreur. « Payé » et « Annulé » touchent au paiement et au solde : elle ne peut ni
 *   les donner, ni changer une réservation annulée.
 */
import type { Droits } from "@/droits";

export const STATUTS = [
  { value: "payé", label: "Payé" },
  { value: "a_tourner", label: "À tourner" },
  { value: "a_monter", label: "À monter" },
  { value: "a_valider", label: "À valider" },
  { value: "a_publier", label: "À publier" },
  { value: "publié", label: "Publié" },
  { value: "annulé", label: "Annulé" },
] as const;

export const CHAINE_DE_PRODUCTION = ["a_tourner", "a_monter", "a_valider", "a_publier", "publié"];

export const ANNULE = "annulé";

export function statutLabel(value: string) {
  return STATUTS.find((statut) => statut.value === value)?.label ?? value;
}

/** Statuts que ce compte peut donner à une réservation qui a le statut `actuel` (sans le statut actuel). */
export function statutsPermis(droits: Droits, actuel: string): string[] {
  const { modifier, changer_statut } = droits.reservations;
  let permis: readonly string[];
  if (modifier) permis = STATUTS.map((statut) => statut.value);
  else if (!changer_statut || actuel === ANNULE) permis = [];
  else permis = CHAINE_DE_PRODUCTION;
  return permis.filter((statut) => statut !== actuel);
}

/** Étape suivante de la chaîne, mise en avant dans le choix : « Payé » mène à « À tourner », « Publié » à rien. */
export function etapeSuivante(actuel: string): string | null {
  if (actuel === "payé") return CHAINE_DE_PRODUCTION[0];
  const index = CHAINE_DE_PRODUCTION.indexOf(actuel);
  if (index < 0 || index === CHAINE_DE_PRODUCTION.length - 1) return null;
  return CHAINE_DE_PRODUCTION[index + 1];
}

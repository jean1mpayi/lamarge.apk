/** Web (aperçu local) : pas d'agenda du téléphone, le bouton ne s'affiche pas. Voir src/agenda.ts. */
import type { EvenementAgenda } from "@/agenda-tournage";

export const agendaDisponible = false;

export type ResultatAgenda = "enregistre" | "ouvert" | "annule" | "refuse";

export async function ajouterALAgenda(_evenement: EvenementAgenda): Promise<ResultatAgenda> {
  return "refuse";
}

/**
 * Ajout d'un tournage à l'agenda du téléphone : ouvre le formulaire de l'agenda, prérempli, où la personne
 * choisit l'agenda et enregistre. Événement : src/agenda-tournage.ts. Web : src/agenda.web.ts.
 *
 * `createEventInCalendarAsync` vient de `expo-calendar/legacy` à dessein : il passe par l'agenda du système
 * sans aucune permission sur Android, ni sur iOS 17 et plus. La nouvelle API (`calendar.addEventWithForm()`)
 * demande d'abord un agenda, donc l'accès à l'agenda du téléphone. Les permissions READ_CALENDAR et
 * WRITE_CALENDAR que le plugin ajoute sont retirées de l'APK (app.json, android.blockedPermissions).
 */
import {
  createEventInCalendarAsync,
  requestCalendarPermissionsAsync,
} from "expo-calendar/legacy";
import { Platform } from "react-native";

import type { EvenementAgenda } from "@/agenda-tournage";

export const agendaDisponible = true;

/**
 * - "enregistre" : enregistré (iOS le confirme) ;
 * - "ouvert" : formulaire fermé sans savoir s'il a été enregistré (Android ne le dit jamais) ;
 * - "annule" : fermé sans enregistrer (iOS) ;
 * - "refuse" : accès à l'agenda refusé (iOS avant la version 17 seulement).
 */
export type ResultatAgenda = "enregistre" | "ouvert" | "annule" | "refuse";

export async function ajouterALAgenda(evenement: EvenementAgenda): Promise<ResultatAgenda> {
  // Avant iOS 17, le formulaire du système demande l'accès à l'agenda.
  if (Platform.OS === "ios" && Number.parseInt(String(Platform.Version), 10) < 17) {
    const { granted } = await requestCalendarPermissionsAsync();
    if (!granted) return "refuse";
  }
  const { action } = await createEventInCalendarAsync({
    title: evenement.title,
    startDate: evenement.startDate,
    endDate: evenement.endDate,
    notes: evenement.notes,
  });
  if (action === "saved") return "enregistre";
  if (action === "canceled") return "annule";
  return "ouvert";
}

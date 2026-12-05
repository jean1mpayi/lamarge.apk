/**
 * Événement d'agenda d'un tournage (fiche réservation, bouton « Ajouter à l'agenda »). Le formulaire de
 * l'agenda du téléphone s'ouvre prérempli (src/agenda.ts) ; la personne choisit l'agenda et les alertes.
 */
import { ANNULE } from "@/statuts-reservation";

/** Durée proposée : la réservation n'en donne pas, la personne peut la changer dans le formulaire. */
export const DUREE_TOURNAGE_HEURES = 2;

/** Les dates et heures du serveur sont celles de Kinshasa (TIME_ZONE = Africa/Kinshasa, UTC+1 toute l'année). */
const DECALAGE_KINSHASA = "+01:00";

export type TournagePourAgenda = {
  name: string;
  domain?: string | null;
  phone_number?: string | null;
  date_of_shooting: string;
  time: string;
  status: string;
};

export type EvenementAgenda = {
  title: string;
  startDate: Date;
  endDate: Date;
  notes: string;
};

/**
 * Début du tournage, juste quel que soit le fuseau réglé sur le téléphone, ou null si la date
 * (AAAA-MM-JJ) ou l'heure (HH:MM[:SS]) est illisible ou impossible.
 */
export function debutTournage(date: string, time: string): Date | null {
  const jour = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const heure = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time.trim());
  if (!jour || !heure) return null;
  const [, annee, mois, quantieme] = jour;
  const [, heures, minutes] = heure;
  if (Number(heures) > 23 || Number(minutes) > 59) return null;
  const debut = new Date(`${annee}-${mois}-${quantieme}T${heures}:${minutes}:00${DECALAGE_KINSHASA}`);
  if (Number.isNaN(debut.getTime())) return null;
  // Un 31 février serait décalé au 3 mars : on le refuse.
  const verification = new Date(Date.UTC(Number(annee), Number(mois) - 1, Number(quantieme)));
  if (verification.getUTCDate() !== Number(quantieme)) return null;
  return debut;
}

/**
 * Événement à proposer, ou null : réservation annulée, date illisible ou tournage déjà terminé.
 * `typeLabel` : catégorie lisible (Musique, Gospel…), si elle est connue.
 */
export function evenementTournage(
  reservation: TournagePourAgenda,
  { now = new Date(), typeLabel }: { now?: Date; typeLabel?: string | null } = {},
): EvenementAgenda | null {
  if (reservation.status === ANNULE) return null;
  const startDate = debutTournage(reservation.date_of_shooting, reservation.time);
  if (!startDate) return null;
  const endDate = new Date(startDate.getTime() + DUREE_TOURNAGE_HEURES * 3_600_000);
  if (endDate.getTime() <= now.getTime()) return null;
  const notes = [
    reservation.domain ? `Domaine : ${reservation.domain}` : null,
    typeLabel ? `Catégorie : ${typeLabel}` : null,
    reservation.phone_number ? `Téléphone : ${reservation.phone_number}` : null,
    "Réservation La Marge",
  ]
    .filter(Boolean)
    .join("\n");
  return { title: `Tournage : ${reservation.name}`, startDate, endDate, notes };
}

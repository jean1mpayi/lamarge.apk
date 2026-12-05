/**
 * Types de notifications reçus sur les téléphones du compte (Réglages ; lamarge/docs/PLAN_ROLES.md, D16 à D18).
 *
 * Le serveur ne renvoie que les types que le compte peut recevoir d'après ses droits, et c'est lui qui décide à
 * l'envoi : un type coupé n'arrive plus en alerte, mais reste dans la liste des notifications de l'app. Le réglage
 * vaut pour le compte, donc pour tous ses téléphones. Serveur plus ancien (404) : la section ne s'affiche pas.
 */
import { isAxiosError } from "axios";

import api from "@/api";

export type TypeNotification = {
  cle: string;
  libelle: string;
  description: string;
  active: boolean;
};

const ADRESSE = "reservations/notifications/preferences/";

/** Lit la réponse du serveur ; une entrée illisible est ignorée. */
export function lirePreferences(data: unknown): TypeNotification[] {
  const categories = (data as { categories?: unknown } | null)?.categories;
  if (!Array.isArray(categories)) return [];
  return categories.flatMap((entree) => {
    if (!entree || typeof entree !== "object") return [];
    const { cle, libelle, description, active } = entree as Record<string, unknown>;
    if (typeof cle !== "string" || !cle || typeof libelle !== "string") return [];
    return [
      {
        cle,
        libelle,
        description: typeof description === "string" ? description : "",
        active: active !== false,
      },
    ];
  });
}

/** La liste avec un type coupé ou rétabli, pour l'afficher avant la réponse du serveur. */
export function avecPreference(liste: TypeNotification[], cle: string, active: boolean) {
  return liste.map((type) => (type.cle === cle ? { ...type, active } : type));
}

/** `null` : le serveur ne connaît pas encore ce réglage. */
export async function chargerPreferences(): Promise<TypeNotification[] | null> {
  try {
    const { data } = await api.get<unknown>(ADRESSE);
    return lirePreferences(data);
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export async function enregistrerPreference(cle: string, active: boolean) {
  const { data } = await api.patch<unknown>(ADRESSE, { [cle]: active });
  return lirePreferences(data);
}

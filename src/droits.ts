/**
 * Profil et droits du compte connecté (`GET api/reservations/moi/`, voir lamarge/docs/PLAN_ROLES.md).
 *
 * L'app n'en déduit que l'affichage : onglets, menus, boutons et champs. C'est toujours le serveur qui
 * accepte ou refuse, et il ne renvoie pas le montant ni le pack à un compte qui n'a pas le droit de les voir.
 *
 * - Une copie du profil est gardée sur l'appareil : l'app s'ouvre hors ligne avec les derniers droits connus.
 * - Serveur pas encore à jour (pas d'adresse `moi/`, réponse 404) : seuls les comptes de l'équipe obtiennent
 *   alors un jeton, l'app garde donc son comportement d'avant (tout est visible).
 * - Rôles : Administration, Production, et ceux de la rédaction du site (Journaliste, Journaliste certifié,
 *   Rédacteur en chef). Le libellé vient du serveur ; l'app ne décide que d'après les droits.
 */
import { isAxiosError } from "axios";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import api from "@/api";

export type Actions = {
  voir: boolean;
  ajouter: boolean;
  modifier: boolean;
  supprimer: boolean;
};

/** Réservations : en plus, faire évoluer le statut. La Production le peut sans pouvoir modifier le reste
 * (`POST reservations/<id>/statut/`, chaîne de production seulement : src/statuts-reservation.ts). */
export type ActionsReservations = Actions & {
  changer_statut: boolean;
};

/** Articles, comme sur le site : « Mes articles » (rédiger), publier sans validation, « À valider » (valider). */
export type DroitsArticles = {
  voir: boolean;
  rediger: boolean;
  publier: boolean;
  valider: boolean;
  supprimer: boolean;
};

export type Droits = {
  /** Montant, devise, pack et moyen de paiement des réservations (et leur ticket). */
  voir_finances: boolean;
  reservations: ActionsReservations;
  transactions: Actions;
  soldes: boolean;
  articles: DroitsArticles;
  evenements: Actions;
};

const ROLES = [
  "admin",
  "production",
  "redacteur_en_chef",
  "journaliste_certifie",
  "journaliste",
  "equipe",
] as const;

export type Role = (typeof ROLES)[number];

export type Profil = {
  username: string;
  nom: string;
  role: Role;
  role_label: string;
  droits: Droits;
};

const TOUT: Actions = { voir: true, ajouter: true, modifier: true, supprimer: true };
const LECTURE: Actions = { voir: true, ajouter: false, modifier: false, supprimer: false };
const RIEN: Actions = { voir: false, ajouter: false, modifier: false, supprimer: false };

/** Serveur sans adresse `moi/` : comportement d'avant, réservé de fait aux comptes de l'équipe. */
export const PROFIL_AVANT_LES_ROLES: Profil = {
  username: "",
  nom: "",
  role: "admin",
  role_label: "Administration",
  droits: {
    voir_finances: true,
    reservations: { ...TOUT, changer_statut: true },
    transactions: TOUT,
    soldes: true,
    articles: { voir: true, rediger: false, publier: false, valider: true, supprimer: true },
    evenements: TOUT,
  },
};

/** Droits pas encore chargés : l'app n'affiche que la lecture des réservations et de l'agenda. */
export const DROITS_RESTREINTS: Droits = {
  voir_finances: false,
  reservations: { ...LECTURE, changer_statut: false },
  transactions: RIEN,
  soldes: false,
  articles: { voir: false, rediger: false, publier: false, valider: false, supprimer: false },
  evenements: LECTURE,
};

/** Compte de la rédaction seulement (Journaliste, Journaliste certifié, Rédacteur en chef) : ni réservations ni
 * gestion, l'app s'organise autour des articles. */
export function estRedactionSeulement(droits: Droits) {
  return droits.articles.voir && !droits.reservations.voir && !droits.transactions.voir;
}

function bool(value: unknown) {
  return value === true;
}

function actions(value: unknown): Actions {
  const data = (value ?? {}) as Record<string, unknown>;
  return {
    voir: bool(data.voir),
    ajouter: bool(data.ajouter),
    modifier: bool(data.modifier),
    supprimer: bool(data.supprimer),
  };
}

/** Un serveur d'avant ce droit ne l'envoie pas : qui peut modifier une réservation peut aussi changer son
 * statut (par la modification, comme avant). */
function actionsReservations(value: unknown): ActionsReservations {
  const data = (value ?? {}) as Record<string, unknown>;
  const base = actions(value);
  return { ...base, changer_statut: bool(data.changer_statut) || base.modifier };
}

/** Lit la réponse du serveur ; un droit absent ou illisible vaut « non ». */
export function parseProfil(data: unknown): Profil | null {
  if (!data || typeof data !== "object") return null;
  const payload = data as Record<string, unknown>;
  if (!payload.droits || typeof payload.droits !== "object") return null;
  const droits = payload.droits as Record<string, unknown>;
  const articles = (droits.articles ?? {}) as Record<string, unknown>;

  const role = ROLES.find((value) => value === payload.role) ?? "equipe";

  return {
    username: typeof payload.username === "string" ? payload.username : "",
    nom: typeof payload.nom === "string" ? payload.nom : "",
    role,
    role_label:
      typeof payload.role_label === "string" ? payload.role_label : "Équipe",
    droits: {
      voir_finances: bool(droits.voir_finances),
      reservations: actionsReservations(droits.reservations),
      transactions: actions(droits.transactions),
      soldes: bool(droits.soldes),
      articles: {
        voir: bool(articles.voir),
        rediger: bool(articles.rediger),
        publier: bool(articles.publier),
        valider: bool(articles.valider),
        supprimer: bool(articles.supprimer),
      },
      evenements: actions(droits.evenements),
    },
  };
}

// --- Copie sur l'appareil ----------------------------------------------------------------

const PROFIL_KEY = "profil_compte";

async function readStorage(key: string) {
  if (Platform.OS === "web") return globalThis.localStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

async function writeStorage(key: string, value: string | null) {
  if (Platform.OS === "web") {
    if (value === null) globalThis.localStorage.removeItem(key);
    else globalThis.localStorage.setItem(key, value);
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, value);
}

export async function readCachedProfil() {
  try {
    const stored = await readStorage(PROFIL_KEY);
    return stored ? parseProfil(JSON.parse(stored)) : null;
  } catch {
    return null;
  }
}

export async function clearCachedProfil() {
  try {
    await writeStorage(PROFIL_KEY, null);
  } catch {
    // Rien à effacer, ou stockage indisponible : la prochaine connexion relira le serveur.
  }
}

/** Erreur du serveur qui dit que ce compte n'a pas (ou plus) accès à l'application. */
export function isAccessRefused(error: unknown) {
  return isAxiosError(error) && error.response?.status === 403;
}

/** Profil à jour, lu sur le serveur, puis gardé sur l'appareil. */
export async function fetchProfil(): Promise<Profil> {
  try {
    const { data } = await api.get<unknown>("reservations/moi/");
    const profil = parseProfil(data);
    if (!profil) throw new Error("Le serveur a renvoyé un profil illisible.");
    await writeStorage(PROFIL_KEY, JSON.stringify(profil)).catch(() => undefined);
    return profil;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) {
      return PROFIL_AVANT_LES_ROLES;
    }
    throw error;
  }
}

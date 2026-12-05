/**
 * Soldes avec l'empreinte (ou Face ID) : règles sans dépendance au téléphone, testées dans
 * __tests__/soldes-biometrie-test.ts. Appels au téléphone : src/biometrie.ts ; enchaînement :
 * src/use-soldes-proteges.ts.
 */
import { isAxiosError } from "axios";

/** Valeurs de `AuthenticationType` (expo-local-authentication). */
const EMPREINTE = 1;
const VISAGE = 2;
const IRIS = 3;

export type Biometrie = {
  /** Biométrie forte enregistrée sur le téléphone (pas seulement le code de verrouillage). */
  disponible: boolean;
  /** Nom à afficher : « l’empreinte digitale », « Face ID »… */
  nom: string;
};

export const SANS_BIOMETRIE: Biometrie = { disponible: false, nom: "la biométrie" };

/** Nom de la méthode proposée par le téléphone ; l'empreinte d'abord quand il y en a plusieurs. */
export function nomBiometrie(types: number[], os: string) {
  if (types.includes(EMPREINTE)) return os === "ios" ? "Touch ID" : "l’empreinte digitale";
  if (types.includes(VISAGE)) return os === "ios" ? "Face ID" : "la reconnaissance faciale";
  if (types.includes(IRIS)) return "l’iris";
  return "la biométrie";
}

/** Majuscule initiale, pour un nom placé en début de phrase ou sur un bouton. */
export function capitaliser(texte: string) {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** Réponse de `authenticateAsync` (expo-local-authentication), réduite à ce qui sert ici. */
export type ReponseBiometrie = { success: true } | { success: false; error: string };

/**
 * Suite à donner : `ok`, ou passer au code PIN, avec un message si la personne doit savoir pourquoi.
 * Annuler ou choisir « Saisir le code » mène au code sans message.
 */
export function issueBiometrie(
  reponse: ReponseBiometrie,
  nom: string,
): { ok: true } | { ok: false; message: string | null } {
  if (reponse.success) return { ok: true };
  switch (reponse.error) {
    case "user_cancel":
    case "user_fallback":
    case "system_cancel":
    case "app_cancel":
      return { ok: false, message: null };
    case "lockout":
      return { ok: false, message: `Trop d’essais avec ${nom} : saisissez le code.` };
    case "not_enrolled":
    case "not_available":
    case "passcode_not_set":
      return { ok: false, message: `${capitaliser(nom)} n’est plus disponible : saisissez le code.` };
    default:
      return { ok: false, message: "Identification impossible : saisissez le code." };
  }
}

/** Le serveur a refusé le code mémorisé (code des soldes changé) : il faut l'oublier. */
export function codeRefuse(error: unknown) {
  return isAxiosError(error) && error.response?.status === 400;
}

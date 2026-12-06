/** Web (aperçu local) : même rôle que src/stockage-local.ts, dans le localStorage du navigateur. */
const PREFIXE = "hors-ligne:";

export async function lireTexte(nom: string): Promise<string | null> {
  try {
    return globalThis.localStorage.getItem(PREFIXE + nom);
  } catch {
    return null;
  }
}

export async function ecrireTexte(nom: string, texte: string) {
  globalThis.localStorage.setItem(PREFIXE + nom, texte);
}

export async function viderStockage() {
  try {
    const cles = Object.keys(globalThis.localStorage).filter((cle) => cle.startsWith(PREFIXE));
    for (const cle of cles) globalThis.localStorage.removeItem(cle);
  } catch {
    // Rien à effacer.
  }
}

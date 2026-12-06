/**
 * Fichiers texte de la consultation hors ligne, dans le dossier cache de l'app : privé à l'app, exclu des
 * sauvegardes du téléphone, et que le système peut vider s'il manque de place (ce n'est qu'une copie).
 * Web : src/stockage-local.web.ts.
 */
import { Directory, File, Paths } from "expo-file-system";

function dossier() {
  return new Directory(Paths.cache, "hors-ligne");
}

function fichier(nom: string) {
  return new File(dossier(), `${nom}.json`);
}

export async function lireTexte(nom: string): Promise<string | null> {
  try {
    const cible = fichier(nom);
    return cible.exists ? await cible.text() : null;
  } catch {
    return null;
  }
}

export async function ecrireTexte(nom: string, texte: string) {
  const cible = dossier();
  if (!cible.exists) cible.create({ intermediates: true, idempotent: true });
  fichier(nom).write(texte);
}

export async function viderStockage() {
  try {
    const cible = dossier();
    if (cible.exists) cible.delete();
  } catch {
    // Rien à effacer.
  }
}

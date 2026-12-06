/**
 * Dernières réservations reçues, pour les consulter sans réseau : listes (par filtres), mois du calendrier et
 * fiches. Chaque réservation vue dans une liste ou le calendrier est aussi gardée comme fiche, pour pouvoir
 * l'ouvrir hors ligne. Tout est effacé à la déconnexion et au changement de compte (src/context/auth-context.tsx).
 * Règles : src/hors-ligne.ts ; fichiers : src/stockage-local.ts.
 */
import { type Entree, lireMagasin, type Magasin, ranger } from "@/hors-ligne";
import { ecrireTexte, lireTexte, viderStockage } from "@/stockage-local";

const LIMITES = {
  listes: 10,
  calendrier: 6,
  fiches: 300,
} as const;

export type NomMagasin = keyof typeof LIMITES;

// Une écriture à la fois par magasin : deux enregistrements simultanés ne s'écrasent pas.
const fileAttente: Record<NomMagasin, Promise<void>> = {
  listes: Promise.resolve(),
  calendrier: Promise.resolve(),
  fiches: Promise.resolve(),
};
// Change à chaque effacement : une copie demandée avant la déconnexion ne recrée rien après.
let generation = 0;

export function memoriser<T>(nom: NomMagasin, entrees: { cle: string; data: T }[]) {
  if (entrees.length === 0) return Promise.resolve();
  const demandee = generation;
  const suite = fileAttente[nom].then(async () => {
    if (demandee !== generation) return;
    const magasin = lireMagasin<T>(await lireTexte(nom));
    if (demandee !== generation) return;
    const suivant: Magasin<T> = ranger(magasin, entrees, new Date(), LIMITES[nom]);
    await ecrireTexte(nom, JSON.stringify(suivant));
  });
  // Une copie qui n'a pas pu s'écrire ne bloque ni l'écran ni les suivantes.
  fileAttente[nom] = suite.catch(() => undefined);
  return fileAttente[nom];
}

export async function relire<T>(nom: NomMagasin, cle: string): Promise<Entree<T> | null> {
  await fileAttente[nom];
  return lireMagasin<T>(await lireTexte(nom))[cle] ?? null;
}

/** Garde chaque réservation reçue comme fiche consultable hors ligne. */
export function memoriserFiches<T extends { id: string }>(reservations: T[]) {
  return memoriser(
    "fiches",
    reservations.map((reservation) => ({ cle: reservation.id, data: reservation })),
  );
}

export async function viderCacheReservations() {
  generation += 1;
  await Promise.all(Object.values(fileAttente));
  await viderStockage();
}

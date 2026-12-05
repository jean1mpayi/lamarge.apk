/**
 * Liste des réservations par pages (`GET api/reservations/?page=1&page_size=20`, lamarge/docs/PLAN_ROLES.md D14).
 *
 * Le serveur répond `{count, next, previous, results}` quand on envoie `page`. Un serveur plus ancien ignore ce
 * paramètre et renvoie tout dans un tableau : la liste est alors complète en une fois.
 */
export const TAILLE_PAGE = 20;
/** Plafond du serveur pour `page_size`. */
export const TAILLE_MAX = 100;

export type Page<T> = {
  results: T[];
  /** Nombre total de réservations qui correspondent aux filtres. */
  count: number;
  /** Il reste des pages à charger. */
  hasMore: boolean;
};

export function lirePage<T>(data: unknown): Page<T> {
  if (Array.isArray(data)) {
    return { results: data as T[], count: data.length, hasMore: false };
  }
  if (data && typeof data === "object" && Array.isArray((data as { results?: unknown }).results)) {
    const page = data as { results: T[]; count?: unknown; next?: unknown };
    return {
      results: page.results,
      count: typeof page.count === "number" ? page.count : page.results.length,
      hasMore: typeof page.next === "string" && page.next.length > 0,
    };
  }
  return { results: [], count: 0, hasMore: false };
}

/** Taille de la première page pour recharger ce qui était affiché (au retour sur l'écran, ou en tirant vers le
 * bas), sans dépasser le plafond du serveur. */
export function tailleRechargement(pagesChargees: number) {
  return Math.min(TAILLE_PAGE * Math.max(1, pagesChargees), TAILLE_MAX);
}

/** Ajoute une page à la liste sans doublon : une réservation créée entre deux requêtes décale les suivantes, et la
 * dernière d'une page peut revenir en tête de la suivante. */
export function ajouterPage<T extends { id: string }>(liste: T[], page: T[]): T[] {
  const dejaLa = new Set(liste.map((element) => element.id));
  return [...liste, ...page.filter((element) => !dejaLa.has(element.id))];
}

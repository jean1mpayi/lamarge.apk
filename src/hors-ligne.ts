/**
 * Consultation hors ligne : règles sans dépendance au téléphone (testées dans __tests__/hors-ligne-test.ts).
 * Les dernières réponses du serveur sont rangées par clé, avec leur date, dans de petits « magasins » limités
 * en nombre d'entrées ; les plus anciennes partent d'abord. Stockage : src/cache-reservations.ts.
 */

export type Entree<T> = { data: T; savedAt: string };
export type Magasin<T> = Record<string, Entree<T>>;

/** Lit un magasin enregistré ; un contenu illisible (ancienne version, fichier abîmé) donne un magasin vide. */
export function lireMagasin<T>(texte: string | null): Magasin<T> {
  if (!texte) return {};
  try {
    const valeur: unknown = JSON.parse(texte);
    if (!valeur || typeof valeur !== "object" || Array.isArray(valeur)) return {};
    const magasin: Magasin<T> = {};
    for (const [cle, entree] of Object.entries(valeur as Record<string, unknown>)) {
      if (
        entree &&
        typeof entree === "object" &&
        "data" in entree &&
        typeof (entree as { savedAt?: unknown }).savedAt === "string"
      ) {
        magasin[cle] = entree as Entree<T>;
      }
    }
    return magasin;
  } catch {
    return {};
  }
}

/** Ajoute ou remplace des entrées, puis ne garde que les `max` plus récentes. */
export function ranger<T>(
  magasin: Magasin<T>,
  entrees: { cle: string; data: T }[],
  now: Date,
  max: number,
): Magasin<T> {
  const savedAt = now.toISOString();
  const suivant: Magasin<T> = { ...magasin };
  for (const { cle, data } of entrees) suivant[cle] = { data, savedAt };
  const cles = Object.keys(suivant);
  if (cles.length <= max) return suivant;
  // Les plus récentes d'abord ; à date égale, l'ordre d'arrivée (les dernières ajoutées restent).
  const gardees = cles
    .map((cle, ordre) => ({ cle, ordre, temps: Date.parse(suivant[cle].savedAt) || 0 }))
    .sort((a, b) => b.temps - a.temps || b.ordre - a.ordre)
    .slice(0, max);
  return Object.fromEntries(gardees.map(({ cle }) => [cle, suivant[cle]]));
}

const pad = (value: number) => String(value).padStart(2, "0");

function memeJour(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** « aujourd’hui à 14:05 », « hier à 09:12 » ou « le 3 déc. à 18:00 » (heure du téléphone). */
export function depuis(savedAt: string, now: Date) {
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return "à une date inconnue";
  const heure = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (memeJour(date, now)) return `aujourd’hui à ${heure}`;
  const hier = new Date(now);
  hier.setDate(hier.getDate() - 1);
  if (memeJour(date, hier)) return `hier à ${heure}`;
  const jour = date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `le ${jour} à ${heure}`;
}

/**
 * Ce que la navigation montre selon les droits du compte (lamarge/docs/PLAN_ROLES.md) : onglets du bas, menu
 * latéral et bouton « + ». Le serveur refuse de toute façon ce qui n'est pas permis : ces règles n'adaptent que
 * l'affichage. Elles sont testées dans __tests__/navigation-droits-test.ts.
 */
import { type Droits, estRedactionSeulement } from "@/droits";

/** Onglets du bas, chacun avec le droit qui l'affiche. La rédaction a l'onglet Articles à la place des
 * réservations ; ailleurs, les articles restent dans le menu latéral. */
const ONGLETS: Record<string, (droits: Droits) => boolean> = {
  index: () => true,
  reservation: (droits) => droits.reservations.voir,
  articles: (droits) => estRedactionSeulement(droits),
  transaction: (droits) => droits.transactions.voir,
  settings: () => true,
};

/** Un écran qui n'est pas dans la liste (fiche, formulaire, connexion) n'a jamais d'onglet. */
export function ongletVisible(route: string, droits: Droits) {
  return ONGLETS[route]?.(droits) ?? false;
}

/** Entrées du menu latéral, par adresse. */
export const MENU = {
  "/reservation": (droits: Droits) => droits.reservations.voir,
  "/articles": (droits: Droits) => droits.articles.voir,
  "/evenements": (droits: Droits) => droits.evenements.voir,
  "/transaction": (droits: Droits) => droits.transactions.voir,
  "/settings": () => true,
} as const;

/** Créations proposées par le bouton « + » ; il disparaît s'il n'y en a aucune. */
export function creationsPermises(droits: Droits) {
  const creations = {
    evenement: droits.evenements.ajouter,
    reservation: droits.reservations.ajouter,
    transaction: droits.transactions.ajouter,
  };
  return {
    ...creations,
    aucune: !creations.evenement && !creations.reservation && !creations.transaction,
  };
}

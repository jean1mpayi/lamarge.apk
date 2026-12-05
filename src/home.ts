/**
 * Données de l'accueil.
 *
 * L'app interroge d'abord `GET api/accueil/` (un seul appel, calculé par le serveur — voir
 * docs/PLAN_API_MOBILE.md, phase 5, côté backend). Tant que cette adresse n'existe pas, elle
 * reconstitue le même résumé à partir des anciennes adresses. Un bloc à `null` est indisponible
 * (pas le droit, ou erreur de chargement).
 */
import api from "@/api";
import {
  fetchMyArticles,
  fetchPendingArticles,
  type MyArticlesSummary,
  summarizeMyArticles,
} from "@/articles";
import { isOfflineApiError } from "@/components/toast";
import { loadCurrencyOptions } from "@/currency";
import { EVENTS_ENDPOINT, eventList, type EventListResponse, type Evenement } from "@/events";
import type { Droits } from "@/droits";
import { addDays, toIsoDate } from "@/format";

export type HomeReservation = {
  id: string;
  name: string;
  domain: string;
  date_of_shooting: string;
  date_of_publication: string;
  time: string;
  status: string;
};

export type HomeCompte = {
  solde: string;
  devise: string;
  devise_label: string;
};

export type HomeTransaction = {
  id: string;
  amount: string;
  detail: string;
  created_at: string;
  transaction_type: "ajout" | "depense";
  devise: string;
};

/** Chaîne de production, comme sur le tableau de bord du site (dashboard/donnees.py). */
export const PRODUCTION_STAGES = [
  { status: "payé", hint: "Tournage à planifier" },
  { status: "a_tourner", hint: "Tournage programmé" },
  { status: "a_monter", hint: "Au montage" },
  { status: "a_valider", hint: "Montage à faire valider" },
  { status: "a_publier", hint: "Prêt pour la diffusion" },
  { status: "publié", hint: "En ligne, 30 derniers jours" },
] as const;

export type ProductionStatus = (typeof PRODUCTION_STAGES)[number]["status"];

/** Forme exacte de la réponse attendue de `GET api/accueil/`. */
export type HomeSummary = {
  comptes: HomeCompte[] | null;
  aujourdhui: HomeReservation[] | null;
  semaine: {
    tournages: HomeReservation[];
    nb_tournages: number;
    nb_publications: number;
  } | null;
  production: Record<ProductionStatus, number> | null;
  dernieres_transactions: HomeTransaction[] | null;
  articles_a_valider: number | null;
  /** Espace journaliste : articles du compte par statut, et lecteurs au total. */
  mes_articles: MyArticlesSummary | null;
  prochain_evenement: Evenement | null;
};

export const UPCOMING_DAYS = 7;
const CURRENCY_ORDER = ["USD", "CDF"];

function sortComptes(comptes: HomeCompte[]) {
  return [...comptes].sort(
    (left, right) =>
      CURRENCY_ORDER.indexOf(left.devise) - CURRENCY_ORDER.indexOf(right.devise),
  );
}

/** Garantit la présence de chaque bloc, même si le serveur en omet un. */
function normalize(data: Partial<HomeSummary>): HomeSummary {
  return {
    comptes: data.comptes ? sortComptes(data.comptes) : null,
    aujourdhui: data.aujourdhui ?? null,
    semaine: data.semaine ?? null,
    production: data.production ?? null,
    dernieres_transactions: data.dernieres_transactions ?? null,
    articles_a_valider: data.articles_a_valider ?? null,
    mes_articles: data.mes_articles ?? null,
    prochain_evenement: data.prochain_evenement ?? null,
  };
}

/** Blocs que le compte n'a pas le droit de voir : jamais affichés, même si le serveur les envoie.
 * Testé dans __tests__/accueil-test.ts. */
export function withoutForbiddenBlocks(summary: HomeSummary, droits: Droits): HomeSummary {
  const reservations = droits.reservations.voir;
  return {
    ...summary,
    comptes: droits.soldes ? summary.comptes : null,
    aujourdhui: reservations ? summary.aujourdhui : null,
    semaine: reservations ? summary.semaine : null,
    production: reservations ? summary.production : null,
    dernieres_transactions: droits.transactions.voir
      ? summary.dernieres_transactions
      : null,
    articles_a_valider: droits.articles.valider ? summary.articles_a_valider : null,
    mes_articles: droits.articles.rediger ? summary.mes_articles : null,
    prochain_evenement: droits.evenements.voir ? summary.prochain_evenement : null,
  };
}

export async function loadHomeSummary(droits: Droits): Promise<{
  summary: HomeSummary;
  offline: boolean;
}> {
  try {
    const response = await api.get<Partial<HomeSummary>>("accueil/");
    return {
      summary: withoutForbiddenBlocks(normalize(response.data), droits),
      offline: false,
    };
  } catch {
    // Adresse pas encore déployée (404), ou panne : on reconstitue le résumé.
    const result = await loadLegacySummary(droits);
    return { ...result, summary: withoutForbiddenBlocks(result.summary, droits) };
  }
}

/**
 * Code PIN des soldes, vérifié par le serveur (variable d'environnement `SOLDES_PIN`, lamarge/reservation/
 * soldes.py) : il n'est plus écrit dans l'app. Bon code : les soldes à jour ; sinon une erreur (400 code
 * faux, 429 trop d'essais, 503 code pas configuré sur le serveur).
 */
export async function verifyBalancePin(pin: string) {
  const response = await api.post<{ comptes?: HomeCompte[] }>(
    "reservations/compte/pin/",
    { pin },
  );
  return sortComptes(response.data.comptes ?? []);
}

// --- Repli : anciennes adresses ---------------------------------------------------------

async function loadComptes() {
  const currencies = await loadCurrencyOptions();
  const results = await Promise.allSettled(
    currencies.map(async (currency) => {
      const response = await api.get<HomeCompte>("reservations/compte/", {
        params: { devise: currency.code },
      });
      return response.data;
    }),
  );
  const comptes = results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
  if (comptes.length === 0) {
    const failure = results.find((result) => result.status === "rejected");
    throw failure?.status === "rejected" ? failure.reason : new Error("Aucun compte");
  }
  return sortComptes(comptes);
}

const byDateTime = (left: HomeReservation, right: HomeReservation) =>
  `${left.date_of_shooting}${left.time}`.localeCompare(
    `${right.date_of_shooting}${right.time}`,
  );

/** Même calcul que celui attendu du serveur, à partir de toutes les réservations. */
export function summarizeReservations(
  reservations: HomeReservation[],
  now = new Date(),
): Pick<HomeSummary, "aujourdhui" | "semaine" | "production"> {
  const todayIso = toIsoDate(now);
  const horizonIso = toIsoDate(addDays(now, UPCOMING_DAYS));
  const publishedSinceIso = toIsoDate(addDays(now, -30));
  const active = reservations.filter((item) => item.status !== "annulé");
  const upcoming = active
    .filter(
      (item) =>
        item.date_of_shooting > todayIso && item.date_of_shooting <= horizonIso,
    )
    .sort(byDateTime);

  const production = Object.fromEntries(
    PRODUCTION_STAGES.map(({ status }) => [
      status,
      active.filter(
        (item) =>
          item.status === status &&
          (status !== "publié" ||
            (item.date_of_publication >= publishedSinceIso &&
              item.date_of_publication <= todayIso)),
      ).length,
    ]),
  ) as Record<ProductionStatus, number>;

  return {
    aujourdhui: active
      .filter((item) => item.date_of_shooting === todayIso)
      .sort(byDateTime),
    semaine: {
      tournages: upcoming.slice(0, 5),
      nb_tournages: upcoming.length,
      nb_publications: active.filter(
        (item) =>
          item.date_of_publication >= todayIso &&
          item.date_of_publication <= horizonIso,
      ).length,
    },
    production,
  };
}

async function loadLegacySummary(droits: Droits) {
  // Pas de requête vers ce que le compte n'a pas le droit de voir : le serveur la refuserait.
  const sansDroit = () => Promise.reject(new Error("Sans droit"));
  const [comptes, reservations, transactions, pending, mine, events] =
    await Promise.allSettled([
      droits.soldes ? loadComptes() : sansDroit(),
      droits.reservations.voir
        ? api.get<HomeReservation[]>("reservations/", {
            params: { ordering: "date_of_shooting" },
          })
        : sansDroit(),
      droits.transactions.voir
        ? api.get<HomeTransaction[]>("reservations/transactions/", {
            params: { ordering: "-created_at" },
          })
        : sansDroit(),
      droits.articles.valider ? fetchPendingArticles() : sansDroit(),
      droits.articles.rediger ? fetchMyArticles() : sansDroit(),
      droits.evenements.voir
        ? api.get<EventListResponse>(EVENTS_ENDPOINT, {
            params: { periode: "a_venir" },
          })
        : sansDroit(),
    ]);

  const reservationBlocks =
    reservations.status === "fulfilled"
      ? summarizeReservations(reservations.value.data)
      : { aujourdhui: null, semaine: null, production: null };

  const summary: HomeSummary = {
    comptes: comptes.status === "fulfilled" ? comptes.value : null,
    ...reservationBlocks,
    dernieres_transactions:
      transactions.status === "fulfilled"
        ? transactions.value.data.slice(0, 3)
        : null,
    articles_a_valider:
      pending.status === "fulfilled" ? pending.value.length : null,
    mes_articles:
      mine.status === "fulfilled" ? summarizeMyArticles(mine.value) : null,
    prochain_evenement:
      events.status === "fulfilled"
        ? (eventList(events.value.data).items.find(
            (event) => event.status !== "cancelled",
          ) ?? null)
        : null,
  };

  const offline = [comptes, reservations, transactions, mine].some(
    (result) => result.status === "rejected" && isOfflineApiError(result.reason),
  );
  return { summary, offline };
}

/** Hors ligne : on garde les derniers blocs connus plutôt que de les vider. */
export function mergeWhenOffline(previous: HomeSummary | null, next: HomeSummary) {
  if (!previous) return next;
  return (Object.keys(next) as (keyof HomeSummary)[]).reduce(
    (merged, key) => ({ ...merged, [key]: next[key] ?? previous[key] }),
    next,
  );
}

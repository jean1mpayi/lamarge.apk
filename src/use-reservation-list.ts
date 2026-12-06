/**
 * Chargement de la liste des réservations par pages de 20 (src/pagination.ts ; lamarge/docs/PLAN_ROLES.md D14 et
 * D15). `reload` recharge la première page, ou ce qui était déjà affiché si les filtres n'ont pas changé (retour
 * sur l'écran, rafraîchissement) ; `loadMore` ajoute la page suivante. Hors ligne, la dernière liste reçue
 * pour les mêmes filtres s'affiche, avec sa date (`offlineSince`, src/cache-reservations.ts).
 */
import { isAxiosError } from "axios";
import { useCallback, useRef, useState } from "react";

import api from "@/api";
import { memoriser, memoriserFiches, relire } from "@/cache-reservations";
import {
  appToast,
  getApiErrorMessage,
  isOfflineApiError,
} from "@/components/toast";
import {
  ajouterPage,
  lirePage,
  TAILLE_PAGE,
  tailleRechargement,
} from "@/pagination";
import type { ReservationListItem } from "@/reservation-list";

type ListeGardee = { reservations: ReservationListItem[]; totalCount: number };

/** `params` doit être mémorisé par l'écran (useMemo) : une nouvelle valeur relance le chargement. */
export function useReservationList(
  accessToken: string | null,
  params: Record<string, string>,
) {
  const [reservations, setReservations] = useState<ReservationListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineSince, setOfflineSince] = useState<string | null>(null);
  const pagesLoaded = useRef(1);
  const isLoadingMoreRef = useRef(false);
  // Copie immédiate de `hasMore` : un défilement juste après la dernière page ne doit pas en demander une de trop.
  const hasMoreRef = useRef(false);
  // Filtres de la dernière liste reçue : s'ils changent, on repart de la première page.
  const loadedQueryKey = useRef<string | null>(null);
  // Chaque nouveau chargement de la liste rend caduques les réponses des requêtes précédentes encore en route.
  const requestCounter = useRef(0);
  const queryKey = JSON.stringify(params);

  const reload = useCallback(async () => {
    if (!accessToken) return;

    setError(null);
    const requestId = ++requestCounter.current;
    // Pas de « suite » pendant que la liste se recharge : elle serait calculée sur l'ancienne liste.
    hasMoreRef.current = false;
    // Mêmes filtres : on recharge ce qui était affiché, 100 au plus. Nouveaux filtres : première page.
    const pages = loadedQueryKey.current === queryKey ? pagesLoaded.current : 1;
    const pageSize = tailleRechargement(pages);

    try {
      const response = await api.get<unknown>("reservations/", {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { ...params, page: "1", page_size: String(pageSize) },
      });
      if (requestId !== requestCounter.current) return;
      const page = lirePage<ReservationListItem>(response.data);
      loadedQueryKey.current = queryKey;
      pagesLoaded.current = pageSize / TAILLE_PAGE;
      hasMoreRef.current = page.hasMore;
      setReservations(page.results);
      setTotalCount(page.count);
      setHasMore(page.hasMore);
      setOfflineSince(null);
      void memoriser<ListeGardee>("listes", [
        { cle: queryKey, data: { reservations: page.results, totalCount: page.count } },
      ]);
      void memoriserFiches(page.results);
    } catch (requestError) {
      if (requestId !== requestCounter.current) return;
      setHasMore(false);
      hasMoreRef.current = false;
      if (isOfflineApiError(requestError)) {
        const gardee = await relire<ListeGardee>("listes", queryKey);
        if (requestId !== requestCounter.current) return;
        if (gardee) {
          setReservations(gardee.data.reservations);
          setTotalCount(gardee.data.totalCount);
          setOfflineSince(gardee.savedAt);
          return;
        }
      }
      setOfflineSince(null);
      const message = getApiErrorMessage(
        requestError,
        "Impossible de charger les réservations.",
      );
      setError(message);
      if (isOfflineApiError(requestError)) {
        appToast.error({ title: "Hors ligne", message });
      }
    }
  }, [accessToken, params, queryKey]);

  const loadMore = useCallback(async () => {
    if (!accessToken || !hasMoreRef.current || isLoadingMoreRef.current) return;

    const requestId = requestCounter.current;
    const nextPage = pagesLoaded.current + 1;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    try {
      const response = await api.get<unknown>("reservations/", {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { ...params, page: String(nextPage), page_size: String(TAILLE_PAGE) },
      });
      if (requestId !== requestCounter.current) return;
      const page = lirePage<ReservationListItem>(response.data);
      pagesLoaded.current = nextPage;
      hasMoreRef.current = page.hasMore;
      setReservations((current) => ajouterPage(current, page.results));
      setTotalCount(page.count);
      setHasMore(page.hasMore);
      void memoriserFiches(page.results);
    } catch (requestError) {
      if (requestId !== requestCounter.current) return;
      // Page disparue (réservations supprimées entre-temps) : la liste est complète.
      if (isAxiosError(requestError) && requestError.response?.status === 404) {
        hasMoreRef.current = false;
        setHasMore(false);
        return;
      }
      appToast.error({
        title: "Chargement impossible",
        message: getApiErrorMessage(
          requestError,
          "La suite de la liste n’a pas pu être chargée.",
        ),
      });
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [accessToken, params]);

  return {
    reservations,
    totalCount,
    hasMore,
    isLoadingMore,
    error,
    offlineSince,
    reload,
    loadMore,
  };
}

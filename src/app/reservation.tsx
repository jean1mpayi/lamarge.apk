import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from "@react-native-community/datetimepicker";
import { isAxiosError } from "axios";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Search, X } from "lucide-react-native";

import api from "@/api";
import {
  appToast,
  getApiErrorMessage,
  isOfflineApiError,
} from "@/components/toast";
import { useAcces, useAuth, useDroits } from "@/context/auth-context";
import { packLabel, usePacks } from "@/packs";
import {
  ajouterPage,
  lirePage,
  TAILLE_PAGE,
  tailleRechargement,
} from "@/pagination";
import ReservationCalendar from "@/components/reservation-calendar";
import {
  reservationTypeLabel,
  useReservationTypes,
} from "@/reservation-types";

type Reservation = {
  id: string;
  name: string;
  domain: string;
  reservation_type?: string | null;
  // Absents pour un compte qui ne voit pas les finances (rôle Production).
  amount?: string;
  devise?: string;
  devise_label?: string;
  pack?: string;
  payment_method?: string;
  phone_number: string;
  date_of_shooting: string;
  date_of_publication: string;
  time: string;
  status: string;
};

type ReservationFilters = {
  reservationType: string;
  category: string;
  status: string;
  shootingDate: Date | null;
  ordering: string;
};

const statusStyles: Record<
  string,
  { label: string; background: string; text: string }
> = {
  payé: {
    label: "Payé",
    background: "bg-emerald-400/15",
    text: "text-emerald-300",
  },
  a_tourner: {
    label: "À tourner",
    background: "bg-amber-400/15",
    text: "text-amber-300",
  },
  a_monter: {
    label: "À monter",
    background: "bg-violet-400/15",
    text: "text-violet-300",
  },
  a_valider: {
    label: "À valider",
    background: "bg-sky-400/15",
    text: "text-sky-300",
  },
  a_publier: {
    label: "À publier",
    background: "bg-orange-400/15",
    text: "text-orange-300",
  },
  publié: {
    label: "Publié",
    background: "bg-emerald-400/15",
    text: "text-emerald-300",
  },
  annulé: {
    label: "Annulé",
    background: "bg-rose-400/15",
    text: "text-rose-300",
  },
};

const statusOptions = [
  { label: "Tous les statuts", value: "" },
  ...Object.entries(statusStyles).map(([value, status]) => ({
    label: status.label,
    value,
  })),
];

const orderingOptions = [
  { label: "Tournage : plus proche", value: "date_of_shooting" },
  { label: "Tournage : plus lointain", value: "-date_of_shooting" },
  { label: "Publication : plus proche", value: "date_of_publication" },
  { label: "Publication : plus lointaine", value: "-date_of_publication" },
  { label: "Création : récent d’abord", value: "-created_at" },
  { label: "Création : ancien d’abord", value: "created_at" },
  { label: "Statut A → Z", value: "status" },
  { label: "Pack A → Z", value: "pack" },
];
// Sans le droit de voir les finances, le serveur ignore le tri et le filtre par pack.
const orderingOptionsWithoutFinances = orderingOptions.filter(
  (option) => option.value !== "pack",
);

const initialFilters: ReservationFilters = {
  reservationType: "",
  category: "",
  status: "",
  shootingDate: null,
  ordering: "date_of_shooting",
};

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function formatDate(date: Date) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function optionLabel(
  options: { label: string; value: string }[],
  value: string,
) {
  return options.find((option) => option.value === value)?.label ?? value;
}

/** Sans le droit de voir les réservations (rédaction) : retour à l'accueil, sans rien demander au serveur. */
export default function ReservationScreen() {
  const { accessToken } = useAuth();
  const acces = useAcces((droits) => droits.reservations.voir);
  if (accessToken && acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;
  return <ReservationScreenContent />;
}

function ReservationScreenContent() {
  const { accessToken, isRestoringSession } = useAuth();
  const droits = useDroits();
  const canCreate = droits.reservations.ajouter;
  const canSeeFinances = droits.voir_finances;
  const sortOptions = canSeeFinances ? orderingOptions : orderingOptionsWithoutFinances;
  const packs = usePacks();
  const packOptions = [{ label: "Tous les packs", value: "" }, ...packs];
  const typeOptions = useReservationTypes();
  const typeFilterOptions = [
    { label: "Toutes les catégories", value: "" },
    ...typeOptions,
  ];
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ReservationFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [draftFilters, setDraftFilters] =
    useState<ReservationFilters>(initialFilters);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  // Le calendrier est la vue d'ouverture ; la liste sert surtout à chercher et filtrer.
  const [displayMode, setDisplayMode] = useState<"list" | "calendar">(
    "calendar",
  );
  const [calendarRefreshKey, setCalendarRefreshKey] = useState(0);
  // Liste par pages de 20 (src/pagination.ts) : la suite se charge en approchant du bas de la liste.
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const pagesLoaded = useRef(1);
  const isLoadingMoreRef = useRef(false);
  // Copie immédiate de `hasMore` : un défilement juste après la dernière page ne doit pas en demander une de trop.
  const hasMoreRef = useRef(false);
  // Filtres de la dernière liste reçue : s'ils changent, on repart de la première page.
  const loadedQueryKey = useRef<string | null>(null);
  // Chaque nouveau chargement de la liste rend caduques les réponses des requêtes précédentes encore en route.
  const requestCounter = useRef(0);

  const params = useMemo(() => {
    const query: Record<string, string> = { ordering: filters.ordering };
    if (filters.reservationType) {
      query.reservation_type = filters.reservationType;
    }
    if (filters.category && canSeeFinances) {
      query.category = filters.category;
    }
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.shootingDate) {
      query.date_tournage = formatDate(filters.shootingDate);
    }
    if (search) {
      query.search = search;
    }
    return query;
  }, [canSeeFinances, filters, search]);
  const queryKey = JSON.stringify(params);

  const getReservations = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setError(null);
    const requestId = ++requestCounter.current;
    // Pas de « suite » pendant que la liste se recharge : elle serait calculée sur l'ancienne liste.
    hasMoreRef.current = false;
    // Mêmes filtres (retour sur l'écran, rafraîchissement) : on recharge ce qui était affiché, 100 au plus.
    // Nouveaux filtres : première page.
    const pages = loadedQueryKey.current === queryKey ? pagesLoaded.current : 1;
    const pageSize = tailleRechargement(pages);

    try {
      const response = await api.get<unknown>("reservations/", {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { ...params, page: "1", page_size: String(pageSize) },
      });
      if (requestId !== requestCounter.current) return;
      const page = lirePage<Reservation>(response.data);
      loadedQueryKey.current = queryKey;
      pagesLoaded.current = pageSize / TAILLE_PAGE;
      hasMoreRef.current = page.hasMore;
      setReservations(page.results);
      setTotalCount(page.count);
      setHasMore(page.hasMore);
    } catch (requestError) {
      if (requestId !== requestCounter.current) return;
      setHasMore(false);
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
      const page = lirePage<Reservation>(response.data);
      pagesLoaded.current = nextPage;
      hasMoreRef.current = page.hasMore;
      setReservations((current) => ajouterPage(current, page.results));
      setTotalCount(page.count);
      setHasMore(page.hasMore);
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

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (displayMode !== "list" || !hasMore) return;
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    // Environ deux cartes avant la fin : la page suivante arrive avant qu'on l'atteigne.
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 600) {
      void loadMore();
    }
  };

  useFocusEffect(
    useCallback(() => {
      setCalendarRefreshKey((currentKey) => currentKey + 1);
      void getReservations().finally(() => setIsLoading(false));
    }, [getReservations]),
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setCalendarRefreshKey((currentKey) => currentKey + 1);
    await getReservations();
    setIsRefreshing(false);
  };

  const submitSearch = () => {
    setSearch(searchInput.trim());
    // Les résultats de recherche s'affichent dans la liste.
    setDisplayMode("list");
  };

  const clearSearch = () => {
    setSearchInput("");
    setSearch("");
  };

  const openFilters = () => {
    setDraftFilters({ ...filters });
    setIsFilterOpen(true);
  };

  const applyFilters = () => {
    setFilters({ ...draftFilters });
    setIsFilterOpen(false);
  };

  const activeFilterCount =
    Number(Boolean(filters.reservationType)) +
    Number(Boolean(filters.category)) +
    Number(Boolean(filters.status)) +
    Number(Boolean(filters.shootingDate));

  const handleFilterDateChange = (
    _event: DateTimePickerChangeEvent,
    selectedDate: Date,
  ) => {
    setDraftFilters((currentFilters) => ({
      ...currentFilters,
      shootingDate: selectedDate,
    }));
  };

  if (isRestoringSession) return null;
  if (!accessToken) {
    return <Redirect href="/login" />;
  }

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <View className="items-center rounded-3xl bg-slate-900 px-8 py-7">
          <ActivityIndicator color="#60a5fa" size="large" />
          <Text className="mt-4 text-base font-medium text-slate-200">
            Chargement du planning…
          </Text>
        </View>
      </View>
    );
  }

  return (
    <>
      <ScrollView
        className="flex-1 bg-slate-950"
        contentContainerClassName="gap-5 px-5 pb-12 pt-4"
        onScroll={handleScroll}
        refreshControl={
          <RefreshControl
            colors={["#60a5fa"]}
            onRefresh={handleRefresh}
            refreshing={isRefreshing}
            tintColor="#60a5fa"
          />
        }
        scrollEventThrottle={200}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between px-1">
          <View className="flex-1 pr-3">
            <Text className="text-3xl font-bold text-white">Réservations</Text>
            <Text className="mt-1 text-sm text-slate-400">
              Retrouvez ici toutes vos réservations.
            </Text>
          </View>
          {canCreate ? (
            <Pressable
              className="rounded-xl bg-blue-600 px-4 py-3"
              onPress={() => router.push("/createReservation")}
            >
              <Text className="font-semibold text-white">+ Créer</Text>
            </Pressable>
          ) : null}
        </View>
        <View className="flex-row gap-2 rounded-2xl bg-slate-900 p-1">
          {[
            { label: "Calendrier", value: "calendar" as const },
            { label: "Liste", value: "list" as const },
          ].map((option) => {
            const isSelected = displayMode === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                className={`flex-1 items-center rounded-xl px-4 py-3 ${
                  isSelected ? "bg-blue-600" : ""
                }`}
                onPress={() => setDisplayMode(option.value)}
              >
                <Text
                  className={`font-semibold ${
                    isSelected ? "text-white" : "text-slate-300"
                  }`}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View className="flex-row items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900 px-4">
          <Search color="#94a3b8" size={20} />
          <TextInput
            accessibilityLabel="Rechercher une réservation"
            className="min-h-12 flex-1 py-3 text-white"
            onChangeText={setSearchInput}
            onSubmitEditing={submitSearch}
            placeholder={
              canSeeFinances
                ? "Nom, domaine, téléphone, pack…"
                : "Nom, domaine, téléphone…"
            }
            placeholderTextColor="#94a3b8"
            returnKeyType="search"
            value={searchInput}
          />
          {searchInput || search ? (
            <Pressable
              accessibilityLabel="Effacer la recherche"
              className="p-2"
              onPress={clearSearch}
            >
              <X color="#cbd5e1" size={18} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            className="rounded-xl bg-blue-600 px-3 py-2"
            onPress={submitSearch}
          >
            <Text className="font-semibold text-white">Rechercher</Text>
          </Pressable>
        </View>
        {displayMode === "calendar" ? (
          <ReservationCalendar
            accessToken={accessToken}
            refreshKey={calendarRefreshKey}
            onCreateReservation={
              canCreate
                ? (shootingDate) =>
                    router.push({
                      pathname: "/createReservation",
                      params: { shootingDate },
                    })
                : undefined
            }
            onOpenReservation={(id) => router.push(`/reservation/${id}`)}
          />
        ) : (
          <>
        <View className="gap-3 px-1">
          <View>
            <Text className="text-lg font-bold text-white">Planning</Text>
            <Text className="mt-1 text-sm text-slate-400">
              {totalCount} réservation{totalCount > 1 ? "s" : ""}
              {reservations.length < totalCount
                ? ` · ${reservations.length} affichées`
                : ""}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              <Pressable
                className="flex-row items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 active:bg-slate-800"
                onPress={openFilters}
              >
                <Text className="font-semibold text-slate-100">Filtrer</Text>
                {activeFilterCount > 0 ? (
                  <View className="h-5 min-w-5 items-center justify-center rounded-full bg-blue-500 px-1">
                    <Text className="text-xs font-bold text-white">
                      {activeFilterCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
              {[
                { label: "À tourner", value: "a_tourner" },
                { label: "À monter", value: "a_monter" },
                { label: "À publier", value: "a_publier" },
              ].map((quickFilter) => {
                const isActive = filters.status === quickFilter.value;
                return (
                  <Pressable
                    key={quickFilter.value}
                    className={`rounded-xl border px-4 py-3 ${
                      isActive
                        ? "border-blue-400 bg-blue-500/20"
                        : "border-slate-700 bg-slate-900"
                    }`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    onPress={() =>
                      setFilters((currentFilters) => ({
                        ...currentFilters,
                        status: isActive ? "" : quickFilter.value,
                      }))
                    }
                  >
                    <Text className="font-semibold text-slate-100">
                      {quickFilter.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {activeFilterCount > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {filters.reservationType ? (
              <View className="rounded-full bg-emerald-500/15 px-3 py-2">
                <Text className="text-xs font-semibold text-emerald-300">
                  {optionLabel(typeFilterOptions, filters.reservationType)}
                </Text>
              </View>
            ) : null}
            {filters.category && canSeeFinances ? (
              <View className="rounded-full bg-blue-500/15 px-3 py-2">
                <Text className="text-xs font-semibold text-blue-300">
                  {optionLabel(packOptions, filters.category)}
                </Text>
              </View>
            ) : null}
            {filters.status ? (
              <View className="rounded-full bg-violet-500/15 px-3 py-2">
                <Text className="text-xs font-semibold text-violet-300">
                  {optionLabel(statusOptions, filters.status)}
                </Text>
              </View>
            ) : null}
            {filters.shootingDate ? (
              <View className="rounded-full bg-amber-500/15 px-3 py-2">
                <Text className="text-xs font-semibold text-amber-300">
                  {formatDate(filters.shootingDate)}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {search ? (
          <View className="self-start rounded-full bg-cyan-500/15 px-3 py-2">
            <Text className="text-xs font-semibold text-cyan-300">
              Recherche : {search}
            </Text>
          </View>
        ) : null}

        {error ? (
          <View className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-4">
            <Text className="font-semibold text-rose-300">
              Erreur de chargement
            </Text>
            <Text className="mt-1 leading-5 text-rose-200">{error}</Text>
          </View>
        ) : null}

        {!error && reservations.length === 0 ? (
          <View className="items-center rounded-3xl border border-dashed border-slate-700 bg-slate-900 px-6 py-12">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/15">
              <Text className="text-2xl">+</Text>
            </View>
            <Text className="mt-4 text-lg font-bold text-white">
              Aucune réservation
            </Text>
            <Text className="mt-2 text-center leading-5 text-slate-400">
              {canCreate
                ? "Créez votre première réservation pour démarrer votre planning."
                : "Les réservations apparaîtront ici dès leur enregistrement."}
            </Text>
            {canCreate ? (
              <Pressable
                className="mt-5 rounded-xl bg-blue-600 px-5 py-3 active:bg-blue-700"
                onPress={() => router.push("/createReservation")}
              >
                <Text className="font-semibold text-white">
                  Créer une réservation
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {reservations.map((reservation) => {
          const status = statusStyles[reservation.status] ?? {
            label: reservation.status,
            background: "bg-slate-700",
            text: "text-slate-200",
          };
          const typeLabel = reservationTypeLabel(
            reservation.reservation_type,
            typeOptions,
          );

          return (
            <Pressable
              key={reservation.id}
              className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-lg shadow-black/20"
              onPress={() => router.push(`/reservation/${reservation.id}`)}
            >
              <View className="flex-row items-start gap-3 p-5 pb-4">
                <View className="h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/20">
                  <Text className="text-base font-bold text-blue-300">
                    {getInitials(reservation.name)}
                  </Text>
                </View>
                <View className="flex-1">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1">
                      <Text
                        className="text-lg font-bold text-white"
                        numberOfLines={1}
                      >
                        {reservation.name}
                      </Text>
                      <Text
                        className="mt-1 text-sm text-slate-400"
                        numberOfLines={1}
                      >
                        {reservation.domain}
                      </Text>
                      {typeLabel ? (
                        <View className="mt-2 self-start rounded-full bg-slate-800 px-2.5 py-1">
                          <Text className="text-xs font-semibold text-slate-200">
                            {typeLabel}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <View
                      className={`rounded-full px-3 py-1 ${status.background}`}
                    >
                      <Text className={`text-xs font-bold ${status.text}`}>
                        {status.label}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View className="mx-5 h-px bg-slate-800" />

              <View className="gap-3 p-5">
                <View className="flex-row gap-3">
                  <View className="flex-1 rounded-2xl bg-slate-800/80 p-3">
                    <Text className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Tournage
                    </Text>
                    <Text className="mt-1 font-semibold text-slate-100">
                      {reservation.date_of_shooting}
                    </Text>
                    <Text className="mt-1 text-sm text-slate-400">
                      à {reservation.time}
                    </Text>
                  </View>
                  <View className="flex-1 rounded-2xl bg-slate-800/80 p-3">
                    <Text className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Publication
                    </Text>
                    <Text className="mt-1 font-semibold text-slate-100">
                      {reservation.date_of_publication}
                    </Text>
                    {canSeeFinances && reservation.pack ? (
                      <Text className="mt-1 text-sm text-slate-400">
                        {packLabel(packs, reservation.pack)}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View className="flex-row items-center justify-between rounded-2xl bg-slate-800/50 px-4 py-3">
                  {canSeeFinances ? (
                    <View>
                      <Text className="text-xs uppercase tracking-wide text-slate-500">
                        Paiement
                      </Text>
                      <Text className="mt-1 font-semibold text-slate-100">
                        {reservation.amount} {reservation.devise}
                      </Text>
                    </View>
                  ) : (
                    <View />
                  )}
                  <View className="items-end">
                    <Text className="text-xs uppercase tracking-wide text-slate-500">
                      Contact
                    </Text>
                    <Text className="mt-1 text-sm font-medium text-slate-200">
                      {reservation.phone_number}
                    </Text>
                  </View>
                </View>
              </View>
            </Pressable>
          );
        })}

        {hasMore ? (
          <Pressable
            accessibilityRole="button"
            className="min-h-12 flex-row items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 active:bg-slate-800"
            disabled={isLoadingMore}
            onPress={() => void loadMore()}
          >
            {isLoadingMore ? <ActivityIndicator color="#60a5fa" /> : null}
            <Text className="font-semibold text-slate-100">
              {isLoadingMore ? "Chargement…" : "Afficher plus"}
            </Text>
          </Pressable>
        ) : null}
          </>
        )}
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => setIsFilterOpen(false)}
        transparent
        visible={isFilterOpen}
      >
        <View className="flex-1 justify-end bg-black/60">
          <Pressable
            className="absolute inset-0"
            onPress={() => setIsFilterOpen(false)}
          />
          <View className="max-h-[85%] rounded-t-3xl bg-slate-900 px-5 pb-8 pt-6">
            <ScrollView showsVerticalScrollIndicator={false}>
              <View className="gap-6">
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-2xl font-bold text-white">
                      Filtres et tri
                    </Text>
                    <Text className="mt-1 text-slate-400">
                      Personnalisez votre planning.
                    </Text>
                  </View>
                  <Pressable onPress={() => setIsFilterOpen(false)}>
                    <Text className="font-semibold text-slate-300">Fermer</Text>
                  </Pressable>
                </View>

                <View className="gap-3">
                  <Text className="text-sm font-bold text-slate-200">Catégorie</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {typeFilterOptions.map((option) => (
                      <Pressable
                        key={option.value || "all-types"}
                        accessibilityRole="button"
                        accessibilityState={{
                          selected:
                            draftFilters.reservationType === option.value,
                        }}
                        className={`rounded-xl border px-3 py-3 ${
                          draftFilters.reservationType === option.value
                            ? "border-blue-400 bg-blue-500/20"
                            : "border-slate-700 bg-slate-800"
                        }`}
                        onPress={() =>
                          setDraftFilters((currentFilters) => ({
                            ...currentFilters,
                            reservationType: option.value,
                          }))
                        }
                      >
                        <Text className="text-sm text-slate-100">
                          {option.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {canSeeFinances ? (
                  <View className="gap-3">
                    <Text className="text-sm font-bold text-slate-200">Pack</Text>
                    <View className="flex-row flex-wrap gap-2">
                      {packOptions.map((option) => (
                        <Pressable
                          key={option.value || "all-packs"}
                          className={`rounded-xl border px-3 py-3 ${
                            draftFilters.category === option.value
                              ? "border-blue-400 bg-blue-500/20"
                              : "border-slate-700 bg-slate-800"
                          }`}
                          onPress={() =>
                            setDraftFilters((currentFilters) => ({
                              ...currentFilters,
                              category: option.value,
                            }))
                          }
                        >
                          <Text className="text-sm text-slate-100">
                            {option.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}

                <View className="gap-3">
                  <Text className="text-sm font-bold text-slate-200">
                    Statut
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {statusOptions.map((option) => (
                      <Pressable
                        key={option.value || "all-statuses"}
                        className={`rounded-xl border px-3 py-3 ${
                          draftFilters.status === option.value
                            ? "border-blue-400 bg-blue-500/20"
                            : "border-slate-700 bg-slate-800"
                        }`}
                        onPress={() =>
                          setDraftFilters((currentFilters) => ({
                            ...currentFilters,
                            status: option.value,
                          }))
                        }
                      >
                        <Text className="text-sm text-slate-100">
                          {option.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View className="gap-3">
                  <Text className="text-sm font-bold text-slate-200">
                    Date de tournage
                  </Text>
                  <View className="flex-row gap-3">
                    <Pressable
                      className="flex-1 rounded-xl bg-slate-800 px-4 py-4"
                      onPress={() => setIsDatePickerOpen(true)}
                    >
                      <Text className="text-slate-100">
                        {draftFilters.shootingDate
                          ? formatDate(draftFilters.shootingDate)
                          : "Toutes les dates"}
                      </Text>
                    </Pressable>
                    {draftFilters.shootingDate ? (
                      <Pressable
                        className="items-center justify-center rounded-xl bg-slate-800 px-4"
                        onPress={() =>
                          setDraftFilters((currentFilters) => ({
                            ...currentFilters,
                            shootingDate: null,
                          }))
                        }
                      >
                        <Text className="font-semibold text-slate-300">
                          Effacer
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {isDatePickerOpen ? (
                    <View className="rounded-xl bg-slate-800 p-2">
                      <DateTimePicker
                        display={Platform.OS === "ios" ? "spinner" : "default"}
                        onDismiss={() => setIsDatePickerOpen(false)}
                        onValueChange={handleFilterDateChange}
                        value={draftFilters.shootingDate ?? new Date()}
                      />
                      {Platform.OS === "ios" ? (
                        <Pressable
                          className="items-center py-2"
                          onPress={() => setIsDatePickerOpen(false)}
                        >
                          <Text className="font-semibold text-blue-400">
                            Terminer
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>

                <View className="gap-3">
                  <Text className="text-sm font-bold text-slate-200">
                    Trier par
                  </Text>
                  <View className="gap-2">
                    {sortOptions.map((option) => (
                      <Pressable
                        key={option.value}
                        className={`flex-row items-center justify-between rounded-xl border px-4 py-4 ${
                          draftFilters.ordering === option.value
                            ? "border-blue-400 bg-blue-500/20"
                            : "border-slate-700 bg-slate-800"
                        }`}
                        onPress={() =>
                          setDraftFilters((currentFilters) => ({
                            ...currentFilters,
                            ordering: option.value,
                          }))
                        }
                      >
                        <Text className="text-slate-100">{option.label}</Text>
                        {draftFilters.ordering === option.value ? (
                          <Text className="font-bold text-blue-300">✓</Text>
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View className="flex-row gap-3 pb-2">
                  <Pressable
                    className="items-center justify-center rounded-xl border border-slate-700 px-4 py-4"
                    onPress={() => setDraftFilters({ ...initialFilters })}
                  >
                    <Text className="font-semibold text-slate-300">
                      Réinitialiser
                    </Text>
                  </Pressable>
                  <Pressable
                    className="flex-1 items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
                    onPress={applyFilters}
                  >
                    <Text className="font-bold text-white">Appliquer</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

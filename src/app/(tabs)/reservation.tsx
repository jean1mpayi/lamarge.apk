/**
 * Écran Réservations : calendrier (vue d'ouverture) ou liste paginée, avec recherche, filtres et tri. Le mois
 * affiché est commun aux deux vues : la liste montre par défaut le mois du calendrier, sans les tournages publiés
 * ou annulés (règles dans src/reservation-list.ts).
 * - Chargement par pages : src/use-reservation-list.ts ; filtres et paramètres : src/reservation-list.ts.
 * - Carte : src/components/reservation-card.tsx ; fenêtre des filtres : src/components/reservation-filters-modal.tsx.
 */
import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react-native";

import { OfflineBanner } from "@/components/offline-banner";
import ReservationCalendar from "@/components/reservation-calendar";
import { ReservationCard } from "@/components/reservation-card";
import { ReservationFiltersModal } from "@/components/reservation-filters-modal";
import { useAcces, useAuth, useDroits } from "@/context/auth-context";
import { usePacks } from "@/packs";
import {
  activeFilterCount,
  filtreParMois,
  formatDate,
  initialFilters,
  listParams,
  moisLabel,
  optionLabel,
  premierDuMois,
  quickStatusFilters,
  type ReservationFilters,
  statusFilterLabel,
} from "@/reservation-list";
import { useReservationTypes } from "@/reservation-types";
import { useReservationList } from "@/use-reservation-list";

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
  const packs = usePacks();
  const packOptions = [{ label: "Tous les packs", value: "" }, ...packs];
  const typeOptions = useReservationTypes();
  const typeFilterOptions = [
    { label: "Toutes les catégories", value: "" },
    ...typeOptions,
  ];
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filters, setFilters] = useState<ReservationFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  // Change à chaque ouverture : la fenêtre des filtres repart des filtres en cours.
  const [filterSession, setFilterSession] = useState(0);
  // Le calendrier est la vue d'ouverture ; la liste sert surtout à chercher et filtrer.
  const [displayMode, setDisplayMode] = useState<"list" | "calendar">(
    "calendar",
  );
  const [calendarRefreshKey, setCalendarRefreshKey] = useState(0);
  // Mois du calendrier, repris par la liste tant qu'on ne cherche pas toutes les dates.
  const [visibleMonth, setVisibleMonth] = useState(() => premierDuMois(new Date()));

  const params = useMemo(
    () => listParams(filters, search, canSeeFinances, visibleMonth),
    [canSeeFinances, filters, search, visibleMonth],
  );
  const {
    reservations,
    totalCount,
    hasMore,
    isLoadingMore,
    error,
    offlineSince,
    reload,
    loadMore,
  } = useReservationList(accessToken, params);
  const filterCount = activeFilterCount(filters);
  const parMois = filtreParMois(filters, search);

  // Le calendrier se recharge au retour sur l'écran ; la liste aussi, et à chaque changement de filtre ou de mois.
  useFocusEffect(
    useCallback(() => {
      setCalendarRefreshKey((currentKey) => currentKey + 1);
    }, []),
  );
  useFocusEffect(
    useCallback(() => {
      void reload().finally(() => setIsLoading(false));
    }, [reload]),
  );

  const changeMonth = (offset: number) =>
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + offset, 1),
    );

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (displayMode !== "list" || !hasMore) return;
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    // Environ deux cartes avant la fin : la page suivante arrive avant qu'on l'atteigne.
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 600) {
      void loadMore();
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setCalendarRefreshKey((currentKey) => currentKey + 1);
    await reload();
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
    setFilterSession((current) => current + 1);
    setIsFilterOpen(true);
  };

  const applyFilters = (nextFilters: ReservationFilters) => {
    setFilters(nextFilters);
    setIsFilterOpen(false);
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
              accessibilityRole="button"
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
            month={visibleMonth}
            onChangeMonth={setVisibleMonth}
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
              {parMois ? (
                <View className="flex-row items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 p-1">
                  <Pressable
                    accessibilityLabel="Mois précédent"
                    className="h-11 w-11 items-center justify-center rounded-xl active:bg-slate-800"
                    onPress={() => changeMonth(-1)}
                  >
                    <ChevronLeft color="#e2e8f0" size={22} />
                  </Pressable>
                  <Pressable
                    accessibilityHint="Revient au mois en cours"
                    accessibilityRole="button"
                    className="flex-1 items-center py-2"
                    onPress={() => setVisibleMonth(premierDuMois(new Date()))}
                  >
                    <Text className="text-base font-bold capitalize text-white">
                      {moisLabel(visibleMonth)}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Mois suivant"
                    className="h-11 w-11 items-center justify-center rounded-xl active:bg-slate-800"
                    onPress={() => changeMonth(1)}
                  >
                    <ChevronRight color="#e2e8f0" size={22} />
                  </Pressable>
                </View>
              ) : null}
              <View>
                <Text className="text-lg font-bold text-white">Planning</Text>
                <Text className="mt-1 text-sm text-slate-400">
                  {totalCount} réservation{totalCount > 1 ? "s" : ""}
                  {reservations.length < totalCount
                    ? ` · ${reservations.length} affichées`
                    : ""}
                  {!filters.status && !search ? " · sans les publiées ni les annulées" : ""}
                </Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  <Pressable
                    accessibilityRole="button"
                    className="flex-row items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 active:bg-slate-800"
                    onPress={openFilters}
                  >
                    <Text className="font-semibold text-slate-100">Filtrer</Text>
                    {filterCount > 0 ? (
                      <View className="h-5 min-w-5 items-center justify-center rounded-full bg-blue-500 px-1">
                        <Text className="text-xs font-bold text-white">
                          {filterCount}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                  {quickStatusFilters.map((quickFilter) => {
                    const isActive = filters.status === quickFilter.value;
                    return (
                      <Pressable
                        key={quickFilter.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive }}
                        className={`rounded-xl border px-4 py-3 ${
                          isActive
                            ? "border-blue-400 bg-blue-500/20"
                            : "border-slate-700 bg-slate-900"
                        }`}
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

            {filterCount > 0 ? (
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
                      {statusFilterLabel(filters.status)}
                    </Text>
                  </View>
                ) : null}
                {filters.period === "toutes" && !filters.shootingDate ? (
                  <View className="rounded-full bg-amber-500/15 px-3 py-2">
                    <Text className="text-xs font-semibold text-amber-300">
                      Toutes les dates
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
                  Recherche : {search} · toutes les dates
                </Text>
              </View>
            ) : null}

            {offlineSince ? (
              <OfflineBanner libelle="liste enregistrée" savedAt={offlineSince} />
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
                  {parMois || filterCount > 0 || search
                    ? `Rien pour ${parMois ? moisLabel(visibleMonth) : "ces filtres"}${
                        !filters.status && !search ? " (hors publiées et annulées)" : ""
                      }. Changez de mois ou de filtres.`
                    : canCreate
                      ? "Créez votre première réservation pour démarrer votre planning."
                      : "Les réservations apparaîtront ici dès leur enregistrement."}
                </Text>
                {canCreate ? (
                  <Pressable
                    accessibilityRole="button"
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

            {reservations.map((reservation) => (
              <ReservationCard
                key={reservation.id}
                canSeeFinances={canSeeFinances}
                onPress={() => router.push(`/reservation/${reservation.id}`)}
                packs={packs}
                reservation={reservation}
                typeOptions={typeOptions}
              />
            ))}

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

      <ReservationFiltersModal
        key={filterSession}
        canSeeFinances={canSeeFinances}
        filters={filters}
        onApply={applyFilters}
        onClose={() => setIsFilterOpen(false)}
        packOptions={packOptions}
        typeOptions={typeFilterOptions}
        visible={isFilterOpen}
      />
    </>
  );
}

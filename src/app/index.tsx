import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from "@react-native-community/datetimepicker";
import { Redirect, router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

import api from "@/api";
import { useAuth } from "@/context/auth-context";

type Reservation = {
  id: string;
  name: string;
  domain: string;
  amount: string;
  pack: string;
  payment_method: string;
  phone_number: string;
  date_of_shooting: string;
  date_of_publication: string;
  time: string;
  status: string;
};

type Compte = {
  solde: string;
};

type ReservationFilters = {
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

const packLabels: Record<string, string> = {
  standard: "Standard",
  premium: "Premium",
  tournage_externe: "Tournage externe",
  publiction_externe: "Publication externe",
};

const packOptions = [
  { label: "Tous les packs", value: "" },
  { label: "Standard", value: "standard" },
  { label: "Premium", value: "premium" },
  { label: "Tournage externe", value: "tournage_externe" },
  { label: "Publication externe", value: "publiction_externe" },
];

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

const initialFilters: ReservationFilters = {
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

export default function HomeScreen() {
  const { accessToken, signOut } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [solde, setSolde] = useState<string | null>(null);
  const [isBalanceVisible, setIsBalanceVisible] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ReservationFilters>(initialFilters);
  const [draftFilters, setDraftFilters] =
    useState<ReservationFilters>(initialFilters);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  const getReservations = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setError(null);

    try {
      const params: Record<string, string> = { ordering: filters.ordering };

      if (filters.category) {
        params.category = filters.category;
      }
      if (filters.status) {
        params.status = filters.status;
      }
      if (filters.shootingDate) {
        params.date_tournage = formatDate(filters.shootingDate);
      }

      const response = await api.get<Reservation[]>("reservations/", {
        headers: { Authorization: `Bearer ${accessToken}` },
        params,
      });
      setReservations(response.data);
    } catch {
      setError("Impossible de charger les réservations.");
    }
  }, [accessToken, filters]);

  const getCompte = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    try {
      const response = await api.get<Compte>("reservations/compte/", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      setSolde(response.data.solde);
    } catch {
      setSolde(null);
    }
  }, [accessToken]);

  useEffect(() => {
    void getReservations().finally(() => setIsLoading(false));
    void getCompte();
  }, [getCompte, getReservations]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([getReservations(), getCompte()]);
    setIsRefreshing(false);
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
        contentContainerClassName="gap-5 px-5 pb-12 pt-14"
        refreshControl={
          <RefreshControl
            colors={["#60a5fa"]}
            onRefresh={handleRefresh}
            refreshing={isRefreshing}
            tintColor="#60a5fa"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View className="overflow-hidden rounded-3xl bg-blue-600 p-6">
          <View className="absolute -right-12 -top-16 h-40 w-40 rounded-full bg-blue-400/40" />
          <View className="absolute -bottom-20 right-20 h-40 w-40 rounded-full bg-indigo-700/50" />

          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-4">
              <Text className="text-sm font-medium uppercase tracking-widest text-blue-100">
                Tableau de bord
              </Text>
              <Text className="mt-2 text-3xl font-bold text-white">
                Mes réservations
              </Text>
              <Text className="mt-2 text-base leading-6 text-blue-100">
                Suivez les tournages, publications et paiements au même endroit.
              </Text>
            </View>
            <View className="min-w-16 items-center rounded-2xl bg-white/15 px-3 py-3">
              <Text className="text-2xl font-bold text-white">
                {reservations.length}
              </Text>
              <Text className="text-xs text-blue-100">total</Text>
            </View>
          </View>

          <View className="mt-6 flex-row gap-3">
            <Pressable
              className="flex-1 items-center rounded-xl bg-white px-4 py-3 active:bg-blue-50"
              onPress={() => router.push("/reservation")}
            >
              <Text className="font-bold text-blue-700">+ Nouvelle</Text>
            </Pressable>
            <Pressable
              className="items-center rounded-xl border border-white/25 px-4 py-3 active:bg-white/10"
              onPress={signOut}
            >
              <Text className="font-semibold text-white">Déconnexion</Text>
            </Pressable>
          </View>
        </View>

        <View className="flex-row items-center justify-between rounded-3xl border border-slate-800 bg-slate-900 p-5">
          <View>
            <Text className="text-xs font-medium uppercase tracking-widest text-slate-400">
              Solde du compte
            </Text>
            <Text className="mt-2 text-2xl font-bold text-white">
              {!isBalanceVisible
                ? "••••••"
                : solde === null
                  ? "--"
                  : `${solde} $`}
            </Text>
          </View>
          <View className="items-end gap-2">
            <Pressable
              className="rounded-xl bg-slate-800 px-3 py-2"
              accessibilityLabel={
                isBalanceVisible ? "Masquer le solde" : "Afficher le solde"
              }
              onPress={() => setIsBalanceVisible((visible) => !visible)}
            >
              <Text className="text-sm font-semibold text-slate-200">
                {isBalanceVisible ? "Masquer" : "Afficher"}
              </Text>
            </Pressable>
            <Pressable onPress={() => router.push("/transaction")}>
              <Text className="text-sm font-semibold text-emerald-300">
                Transactions
              </Text>
            </Pressable>
          </View>
        </View>

        <View className="flex-row items-center justify-between px-1">
          <View>
            <Text className="text-lg font-bold text-white">
              Planning à venir
            </Text>
            <Text className="mt-1 text-sm text-slate-400">
              {reservations.length} réservation
              {reservations.length > 1 ? "s" : ""}
            </Text>
          </View>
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
        </View>

        {activeFilterCount > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {filters.category ? (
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
              Créez votre première réservation pour démarrer votre planning.
            </Text>
            <Pressable
              className="mt-5 rounded-xl bg-blue-600 px-5 py-3 active:bg-blue-700"
              onPress={() => router.push("/reservation")}
            >
              <Text className="font-semibold text-white">
                Créer une réservation
              </Text>
            </Pressable>
          </View>
        ) : null}

        {reservations.map((reservation) => {
          const status = statusStyles[reservation.status] ?? {
            label: reservation.status,
            background: "bg-slate-700",
            text: "text-slate-200",
          };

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
                    <Text className="mt-1 text-sm text-slate-400">
                      {packLabels[reservation.pack] ?? reservation.pack}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center justify-between rounded-2xl bg-slate-800/50 px-4 py-3">
                  <View>
                    <Text className="text-xs uppercase tracking-wide text-slate-500">
                      Paiement
                    </Text>
                    <Text className="mt-1 font-semibold text-slate-100">
                      {reservation.amount}
                    </Text>
                  </View>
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
                    {orderingOptions.map((option) => (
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

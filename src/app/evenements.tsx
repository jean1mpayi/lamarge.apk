import { router, useFocusEffect } from "expo-router";
import { Clock, MapPin, Star, Ticket } from "lucide-react-native";
import { type ReactNode, useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

import api from "@/api";
import { appToast } from "@/components/toast";
import { useAuth, useDroits } from "@/context/auth-context";
import {
  categoryLabel,
  dateBadge,
  EVENTS_ENDPOINT,
  eventCategories,
  eventList,
  eventsApiErrorMessage,
  isPast,
  locationLine,
  priceLabel,
  shortSchedule,
  statusInfo,
  whenLabel,
  type EventCategory,
  type EventListResponse,
  type EventPeriod,
  type Evenement,
} from "@/events";

const periods: { value: EventPeriod; label: string }[] = [
  { value: "a_venir", label: "À venir" },
  { value: "passes", label: "Passés" },
];

export default function EventsScreen() {
  const { accessToken } = useAuth();
  const canCreate = useDroits().evenements.ajouter;
  const [period, setPeriod] = useState<EventPeriod>("a_venir");
  const [category, setCategory] = useState<EventCategory | "">("");
  const [events, setEvents] = useState<Evenement[]>([]);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const queryKey = `${period}|${category}`;
  const isSwitching = loadedKey !== queryKey;

  // `isActive` permet d'ignorer une réponse arrivée après un changement de filtre.
  const loadEvents = useCallback(
    async (isActive: () => boolean) => {
      const key = `${period}|${category}`;
      try {
        const response = await api.get<EventListResponse>(EVENTS_ENDPOINT, {
          params: { periode: period, ...(category ? { type: category } : {}) },
        });
        if (!isActive()) return;
        const { items, next } = eventList(response.data);
        setEvents(items);
        setNextUrl(next);
        setError(null);
        setNow(new Date());
      } catch (requestError) {
        if (!isActive()) return;
        setEvents([]);
        setNextUrl(null);
        setError(
          eventsApiErrorMessage(
            requestError,
            "Impossible de charger les événements.",
          ),
        );
      } finally {
        if (isActive()) setLoadedKey(key);
      }
    },
    [period, category],
  );

  // Recharge à chaque retour sur l'écran (ex. après la création d'un événement).
  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      void loadEvents(() => isActive);
      return () => {
        isActive = false;
      };
    }, [loadEvents]),
  );

  const refresh = async () => {
    setIsRefreshing(true);
    await loadEvents(() => true);
    setIsRefreshing(false);
  };

  const loadMore = async () => {
    if (!nextUrl || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const response = await api.get<EventListResponse>(nextUrl);
      const { items, next } = eventList(response.data);
      setEvents((current) => [
        ...current,
        ...items.filter((item) => !current.some((known) => known.id === item.id)),
      ]);
      setNextUrl(next);
    } catch (requestError) {
      appToast.error({
        title: "Chargement impossible",
        message: eventsApiErrorMessage(
          requestError,
          "Impossible de charger plus d’événements.",
        ),
      });
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="gap-5 px-5 pb-12 pt-4"
      refreshControl={
        <RefreshControl
          colors={["#60a5fa"]}
          onRefresh={() => void refresh()}
          refreshing={isRefreshing}
          tintColor="#60a5fa"
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View className="flex-row items-start justify-between gap-4">
        <View className="flex-1">
          <Text className="text-sm font-semibold uppercase tracking-widest text-emerald-300">
            Agenda
          </Text>
          <Text className="mt-2 text-3xl font-bold text-white">Événements</Text>
          <Text className="mt-2 leading-6 text-slate-400">
            Concerts, spectacles et rendez-vous mis en avant par La Marge.
          </Text>
        </View>
        {accessToken && canCreate ? (
          <Pressable
            accessibilityRole="button"
            className="rounded-xl bg-blue-600 px-4 py-3 active:bg-blue-700"
            onPress={() => router.push("/create/Evenement")}
          >
            <Text className="font-semibold text-white">Créer</Text>
          </Pressable>
        ) : null}
      </View>

      <View accessibilityRole="tablist" className="flex-row rounded-xl bg-slate-800 p-1">
        {periods.map((item) => {
          const isSelected = period === item.value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              className={`flex-1 items-center rounded-lg px-3 py-3 ${isSelected ? "bg-blue-600" : ""}`}
              disabled={isLoadingMore}
              onPress={() => setPeriod(item.value)}
            >
              <Text
                className={`font-semibold ${isSelected ? "text-white" : "text-slate-300"}`}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        horizontal
        className="-mx-5"
        contentContainerClassName="gap-2 px-5"
        showsHorizontalScrollIndicator={false}
      >
        {[{ value: "" as const, label: "Tous" }, ...eventCategories].map(
          (item) => {
            const isSelected = category === item.value;
            return (
              <Pressable
                key={item.value || "all"}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                className={`min-h-11 justify-center rounded-full border px-4 ${isSelected ? "border-blue-500 bg-blue-600" : "border-slate-700 bg-slate-900"}`}
                disabled={isLoadingMore}
                onPress={() => setCategory(item.value)}
              >
                <Text
                  className={`text-sm font-semibold ${isSelected ? "text-white" : "text-slate-300"}`}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          },
        )}
      </ScrollView>

      {isSwitching ? (
        <View className="items-center py-16">
          <ActivityIndicator color="#60a5fa" size="large" />
        </View>
      ) : (
        <>
          {error ? (
            <Pressable
              accessibilityRole="button"
              className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-4"
              onPress={() => void refresh()}
            >
              <Text className="font-semibold text-rose-300">
                Erreur de chargement
              </Text>
              <Text className="mt-1 leading-5 text-rose-200">{error}</Text>
              <Text className="mt-3 font-semibold text-white">Réessayer</Text>
            </Pressable>
          ) : null}

          {!error && events.length === 0 ? (
            <View className="items-center rounded-3xl border border-dashed border-slate-700 bg-slate-900 px-6 py-10">
              <Text className="text-lg font-bold text-white">
                {period === "a_venir"
                  ? "Aucun événement à venir"
                  : "Aucun événement passé"}
              </Text>
              <Text className="mt-2 text-center leading-5 text-slate-400">
                {category
                  ? "Aucun résultat pour ce type. Essayez « Tous »."
                  : "Les prochains rendez-vous apparaîtront ici."}
              </Text>
            </View>
          ) : null}

          {events.map((event) => (
            <EventCard event={event} key={event.id} now={now} />
          ))}

          {nextUrl ? (
            <Pressable
              accessibilityRole="button"
              className="items-center rounded-xl border border-slate-700 px-4 py-3"
              disabled={isLoadingMore}
              onPress={() => void loadMore()}
            >
              {isLoadingMore ? (
                <ActivityIndicator color="#60a5fa" />
              ) : (
                <Text className="font-semibold text-blue-300">
                  Voir plus d’événements
                </Text>
              )}
            </Pressable>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function EventCard({ event, now }: { event: Evenement; now: Date }) {
  const badge = dateBadge(event);
  const status = statusInfo(event.status);
  const showStatus = Boolean(event.status) && event.status !== "scheduled";
  const past = isPast(event, now);
  const when = whenLabel(event, now);
  const price = priceLabel(event);
  const schedule = shortSchedule(event);

  return (
    <Pressable
      accessibilityHint="Ouvre la fiche de l’événement"
      accessibilityLabel={`${event.title}, ${schedule}`}
      accessibilityRole="button"
      className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 active:opacity-80"
      onPress={() =>
        router.push({
          pathname: "/evenements/[slug]",
          params: { slug: event.slug },
        })
      }
    >
      {event.image ? (
        <View>
          <Image
            accessibilityIgnoresInvertColors
            className={`h-44 w-full bg-slate-800 ${past ? "opacity-60" : ""}`}
            resizeMode="cover"
            source={{ uri: event.image }}
          />
          {badge ? (
            <View className="absolute left-4 top-4 min-w-14 items-center rounded-2xl bg-slate-950/90 px-3 py-2">
              <Text className="text-xl font-bold text-white">{badge.day}</Text>
              <Text className="text-[10px] font-bold tracking-widest text-blue-300">
                {badge.month}
              </Text>
            </View>
          ) : null}
          {showStatus ? (
            <View className="absolute right-4 top-4 rounded-full bg-slate-950/90 px-3 py-1.5">
              <Text className={`text-xs font-bold ${status.text}`}>
                {status.label}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View className="gap-2 p-5">
        <View className="flex-row items-center gap-2">
          <Text className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
            {categoryLabel(event.category)}
          </Text>
          {event.is_featured ? (
            <Star color="#fcd34d" fill="#fcd34d" size={12} />
          ) : null}
          {event.is_published === false ? (
            <View className="rounded-full bg-slate-700 px-2 py-0.5">
              <Text className="text-[10px] font-bold uppercase text-slate-200">
                Brouillon
              </Text>
            </View>
          ) : null}
          {!event.image && showStatus ? (
            <Text className={`text-xs font-bold ${status.text}`}>
              {status.label}
            </Text>
          ) : null}
          {when ? (
            <Text className="ml-auto text-xs font-semibold text-blue-300">
              {when}
            </Text>
          ) : null}
        </View>

        <Text className="text-xl font-bold text-white" numberOfLines={2}>
          {event.title}
        </Text>
        {event.summary ? (
          <Text className="leading-5 text-slate-400" numberOfLines={2}>
            {event.summary}
          </Text>
        ) : null}

        <View className="mt-1 gap-1.5">
          {schedule ? (
            <MetaRow icon={<Clock color="#94a3b8" size={15} />} text={schedule} />
          ) : null}
          <MetaRow
            icon={<MapPin color="#94a3b8" size={15} />}
            text={locationLine(event)}
          />
          {price ? (
            <MetaRow icon={<Ticket color="#94a3b8" size={15} />} text={price} />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function MetaRow({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <View className="flex-row items-center gap-2">
      {icon}
      <Text className="flex-1 text-sm text-slate-300" numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

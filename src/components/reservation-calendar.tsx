// Shared by the reservation list and calendar modes.
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import api from "@/api";
import { memoriser, memoriserFiches, relire } from "@/cache-reservations";
import { OfflineBanner } from "@/components/offline-banner";
import { getApiErrorMessage, isOfflineApiError } from "@/components/toast";

export type ReservationCalendarItem = {
  id: string;
  name: string;
  status: string;
  date_of_shooting: string;
  date_of_publication: string;
  time: string;
};

type ReservationCalendarProps = {
  accessToken: string;
  refreshKey: number;
  /** Absent pour un compte qui ne peut pas créer de réservation : pas de bouton « Ajouter un tournage ». */
  onCreateReservation?: (shootingDate: string) => void;
  onOpenReservation: (id: string) => void;
};

const MAX_SHOOTINGS_PER_DAY = 2;
const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];
const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

function toIsoDate(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dateFromIso(value: string) {
  return new Date(`${value}T12:00:00`);
}

function formatDate(value: string, options: Intl.DateTimeFormatOptions = {}) {
  return dateFromIso(value).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    ...options,
  });
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

export default function ReservationCalendar({
  accessToken,
  refreshKey,
  onCreateReservation,
  onOpenReservation,
}: ReservationCalendarProps) {
  const insets = useSafeAreaInsets();
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const [reservations, setReservations] = useState<ReservationCalendarItem[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Hors ligne : date de la copie du mois affichée (src/cache-reservations.ts).
  const [offlineSince, setOfflineSince] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;

    const loadReservations = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await api.get<
          ReservationCalendarItem[] | { results: ReservationCalendarItem[] }
        >("reservations/", {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: {
            ordering: "date_of_shooting",
            du: toIsoDate(new Date(year, month, 1, 12)),
            au: toIsoDate(new Date(year, month + 1, 0, 12)),
          },
        });
        const data = Array.isArray(response.data)
          ? response.data
          : response.data.results;
        if (isCurrent) {
          setReservations(data);
          setOfflineSince(null);
          void memoriser("calendrier", [{ cle: monthKey, data }]);
          void memoriserFiches(data);
        }
      } catch (requestError) {
        if (isCurrent && isOfflineApiError(requestError)) {
          const gardee = await relire<ReservationCalendarItem[]>("calendrier", monthKey);
          if (isCurrent && gardee) {
            setReservations(gardee.data);
            setOfflineSince(gardee.savedAt);
            return;
          }
        }
        if (isCurrent) {
          setOfflineSince(null);
          setError(
            getApiErrorMessage(
              requestError,
              "Impossible de charger les réservations du calendrier.",
            ),
          );
        }
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    };

    void loadReservations();
    return () => {
      isCurrent = false;
    };
  }, [accessToken, month, refreshKey, retryKey, year]);

  const activeReservations = useMemo(
    () => reservations.filter((reservation) => reservation.status !== "annulé"),
    [reservations],
  );
  const shootingsByDay = useMemo(() => {
    const groups = new Map<string, ReservationCalendarItem[]>();
    for (const reservation of activeReservations) {
      const group = groups.get(reservation.date_of_shooting) ?? [];
      group.push(reservation);
      groups.set(reservation.date_of_shooting, group);
    }
    for (const group of groups.values()) {
      group.sort((a, b) => a.time.localeCompare(b.time));
    }
    return groups;
  }, [activeReservations]);
  const publicationsByDay = useMemo(
    () =>
      new Map(
        activeReservations.map((reservation) => [
          reservation.date_of_publication,
          reservation,
        ]),
      ),
    [activeReservations],
  );

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekdayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const calendarCells: (number | null)[] = [
    ...Array.from({ length: firstWeekdayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  const today = toIsoDate(new Date());
  const dayShootings = selectedDay
    ? (shootingsByDay.get(selectedDay) ?? [])
    : [];
  const dayPublication = selectedDay
    ? publicationsByDay.get(selectedDay)
    : undefined;
  const dayIsFull = dayShootings.length >= MAX_SHOOTINGS_PER_DAY;

  const changeMonth = (offset: number) => {
    setVisibleMonth((currentMonth) =>
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + offset, 1),
    );
  };

  return (
    <View className="gap-4 rounded-3xl border border-slate-800 bg-slate-900 p-4">
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityLabel="Mois précédent"
          className="h-10 w-10 items-center justify-center rounded-xl border border-slate-700"
          onPress={() => changeMonth(-1)}
        >
          <Text className="text-2xl text-white">‹</Text>
        </Pressable>
        <View className="flex-row items-center gap-2">
          <Text className="text-lg font-bold capitalize text-white">
            {MONTHS[month]} {year}
          </Text>
          {isLoading ? <ActivityIndicator color="#60a5fa" size="small" /> : null}
        </View>
        <Pressable
          accessibilityLabel="Mois suivant"
          className="h-10 w-10 items-center justify-center rounded-xl border border-slate-700"
          onPress={() => changeMonth(1)}
        >
          <Text className="text-2xl text-white">›</Text>
        </Pressable>
      </View>

      <View className="flex-row justify-between">
        {WEEKDAYS.map((weekday, index) => (
          <Text
            key={`${weekday}-${index}`}
            className="w-[14.285%] py-2 text-center text-xs font-semibold text-slate-400"
          >
            {weekday}
          </Text>
        ))}
      </View>

      <View className="flex-row flex-wrap">
        {calendarCells.map((day, index) => {
          if (day === null) {
            return (
              <View key={`empty-${index}`} className="aspect-square w-[14.285%] p-1" />
            );
          }

          const isoDay = toIsoDate(new Date(year, month, day, 12));
          const shootingCount = shootingsByDay.get(isoDay)?.length ?? 0;
          const hasPublication = publicationsByDay.has(isoDay);
          const isToday = isoDay === today;

          return (
            <Pressable
              key={isoDay}
              accessibilityLabel={`${formatDate(isoDay, { weekday: "long", year: "numeric" })}, ${shootingCount} tournage(s)`}
              className={`aspect-square w-[14.285%] items-center justify-center p-1 ${
                isToday ? "rounded-xl border border-blue-400" : ""
              }`}
              onPress={() => setSelectedDay(isoDay)}
            >
              <View
                className={`h-full w-full items-center justify-center rounded-xl ${
                  shootingCount >= MAX_SHOOTINGS_PER_DAY
                    ? "bg-rose-500"
                    : shootingCount > 0
                      ? "bg-rose-500/20"
                      : "bg-transparent"
                }`}
              >
                <Text
                  className={`text-sm font-semibold ${
                    shootingCount >= MAX_SHOOTINGS_PER_DAY
                      ? "text-white"
                      : shootingCount > 0
                        ? "text-rose-300"
                        : "text-slate-100"
                  }`}
                >
                  {day}
                </Text>
                {hasPublication ? (
                  <View className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-blue-400" />
                ) : null}
                {shootingCount > 0 ? (
                  <View className="absolute right-0 top-0 min-w-4 items-center rounded-full bg-rose-600 px-1">
                    <Text className="text-[10px] font-bold text-white">
                      {shootingCount}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View className="flex-row flex-wrap gap-x-4 gap-y-2 border-t border-slate-800 pt-3">
        <Text className="text-xs text-slate-400">
          ● Tournage (2 maximum par jour)
        </Text>
        <Text className="text-xs text-blue-300">● Publication</Text>
        <Pressable
          className="ml-auto"
          onPress={() =>
            setVisibleMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
          }
        >
          <Text className="text-xs font-semibold text-blue-300">Aujourd’hui</Text>
        </Pressable>
      </View>

      {offlineSince ? (
        <OfflineBanner libelle="calendrier enregistré" savedAt={offlineSince} />
      ) : null}

      {error ? (
        <View className="gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 p-3">
          <Text className="text-sm text-rose-200">{error}</Text>
          <Pressable onPress={() => setRetryKey((key) => key + 1)}>
            <Text className="font-semibold text-rose-300">Réessayer</Text>
          </Pressable>
        </View>
      ) : null}

      <Modal
        animationType="slide"
        onRequestClose={() => setSelectedDay(null)}
        transparent
        visible={selectedDay !== null}
      >
        <View className="flex-1 justify-end bg-black/60">
          <Pressable
            accessibilityLabel="Fermer"
            className="absolute inset-0"
            onPress={() => setSelectedDay(null)}
          />
          <View
            className="max-h-[85%] gap-3 rounded-t-3xl bg-slate-900 p-5"
            style={{ paddingBottom: 20 + insets.bottom }}
          >
            <Text className="text-xl font-bold capitalize text-white">
              {selectedDay
                ? formatDate(selectedDay, {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                  })
                : ""}
            </Text>

            <ScrollView className="max-h-80" showsVerticalScrollIndicator={false}>
              {dayShootings.length === 0 && !dayPublication ? (
                <Text className="py-2 text-slate-400">
                  Aucun tournage ni publication prévu ce jour.
                </Text>
              ) : null}

              {dayShootings.map((reservation) => (
                <Pressable
                  key={`shoot-${reservation.id}`}
                  className="mb-2 rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4"
                  onPress={() => {
                    setSelectedDay(null);
                    onOpenReservation(reservation.id);
                  }}
                >
                  <Text className="font-semibold text-white">
                    {reservation.name}
                  </Text>
                  <Text className="mt-1 text-sm text-slate-300">
                    Tournage à {formatTime(reservation.time)} · Publication le{" "}
                    {formatDate(reservation.date_of_publication)}
                  </Text>
                </Pressable>
              ))}

              {dayPublication ? (
                <Pressable
                  className="mb-2 rounded-2xl border border-blue-400/20 bg-blue-400/10 p-4"
                  onPress={() => {
                    setSelectedDay(null);
                    onOpenReservation(dayPublication.id);
                  }}
                >
                  <Text className="font-semibold text-white">
                    {dayPublication.name}
                  </Text>
                  <Text className="mt-1 text-sm text-slate-300">
                    Publication ce jour · tournage le{" "}
                    {formatDate(dayPublication.date_of_shooting)}
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>

            <View className="flex-row gap-3">
              <Pressable
                className="flex-1 items-center rounded-xl border border-slate-700 px-4 py-3"
                onPress={() => setSelectedDay(null)}
              >
                <Text className="font-semibold text-slate-200">Fermer</Text>
              </Pressable>
              {onCreateReservation ? (
                <Pressable
                  className={`flex-1 items-center rounded-xl px-4 py-3 ${
                    dayIsFull ? "bg-slate-700" : "bg-blue-600"
                  }`}
                  disabled={dayIsFull}
                  onPress={() => {
                    if (selectedDay) {
                      onCreateReservation(selectedDay);
                      setSelectedDay(null);
                    }
                  }}
                >
                  <Text className="text-center font-semibold text-white">
                    {dayIsFull ? "Journée complète" : "+ Ajouter un tournage"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

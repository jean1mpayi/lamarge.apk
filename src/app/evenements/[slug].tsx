import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  Building2,
  CalendarDays,
  CalendarPlus,
  DoorOpen,
  Mail,
  MapPin,
  MicVocal,
  Phone,
  Share2,
  ShieldAlert,
  Ticket,
} from "lucide-react-native";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from "react-native";

import api from "@/api";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { retour } from "@/navigation";
import {
  artistList,
  categoryLabel,
  countdown,
  doorsLabel,
  eventCalendarUrl,
  eventPageUrl,
  EVENTS_ENDPOINT,
  isBookable,
  isPast,
  isUpcoming,
  locationLine,
  mapsUrl,
  priceLabel,
  scheduleLines,
  shortSchedule,
  statusInfo,
  stripMarkdown,
  whenLabel,
  type Evenement,
} from "@/events";

const statusNotices: Partial<Record<string, string>> = {
  cancelled: "Cet événement est annulé.",
  postponed: "Cet événement est reporté : la date peut encore changer.",
  sold_out: "Cet événement affiche complet.",
};

export default function EventDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const eventSlug = Array.isArray(slug) ? slug[0] : slug;
  const [event, setEvent] = useState<Evenement | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!eventSlug) return;
    let isActive = true;
    api
      .get<Evenement>(`${EVENTS_ENDPOINT}${encodeURIComponent(eventSlug)}/`)
      .then((response) => {
        if (!isActive) return;
        setEvent(response.data);
        setError(null);
        setNow(new Date());
      })
      .catch((requestError: unknown) => {
        if (!isActive) return;
        setEvent(null);
        setError(
          getApiErrorMessage(
            requestError,
            "Impossible de charger cet événement.",
          ),
        );
      })
      .finally(() => {
        if (isActive) setLoadedSlug(eventSlug);
      });
    return () => {
      isActive = false;
    };
  }, [eventSlug, reloadKey]);

  const shouldTick =
    event !== null && isUpcoming(event, now) && event.status !== "cancelled";

  // Compte à rebours : une mise à jour par seconde, seulement quand l'écran est affiché.
  useFocusEffect(
    useCallback(() => {
      if (!shouldTick) return;
      const timer = setInterval(() => setNow(new Date()), 1000);
      return () => clearInterval(timer);
    }, [shouldTick]),
  );

  const openUrl = async (url: string, failure: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      appToast.error({ title: "Ouverture impossible", message: failure });
    }
  };

  if (!eventSlug) {
    return <Unavailable message="Cet événement est introuvable." />;
  }

  if (loadedSlug !== eventSlug) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator color="#60a5fa" size="large" />
      </View>
    );
  }

  if (!event) {
    return (
      <Unavailable
        message={error ?? "Cet événement n’existe pas ou n’est plus publié."}
        onRetry={() => {
          setLoadedSlug(null);
          setReloadKey((key) => key + 1);
        }}
      />
    );
  }

  const status = statusInfo(event.status);
  const notice = event.status ? statusNotices[event.status] : undefined;
  const past = isPast(event, now);
  const when = whenLabel(event, now);
  const price = priceLabel(event);
  const artists = artistList(event);
  const mapLink = mapsUrl(event);
  const doors = doorsLabel(event.doors_open_at);
  const description = event.description ? stripMarkdown(event.description) : "";
  const canAddToCalendar = !past && event.status !== "cancelled";
  const remaining = countdown(event, now);

  const openBooking = async () => {
    if (!event.booking_url) return;
    try {
      await WebBrowser.openBrowserAsync(event.booking_url);
    } catch {
      appToast.error({
        title: "Ouverture impossible",
        message: "Le lien de réservation n’a pas pu être ouvert.",
      });
    }
  };

  const shareEvent = async () => {
    try {
      await Share.share({
        message: [
          event.title,
          [shortSchedule(event), locationLine(event)].filter(Boolean).join(" · "),
          eventPageUrl(event.slug),
        ]
          .filter(Boolean)
          .join("\n"),
      });
    } catch {
      appToast.error({
        title: "Partage impossible",
        message: "Réessayez dans un instant.",
      });
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="gap-5 px-5 pb-12 pt-4"
      showsVerticalScrollIndicator={false}
    >
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          className="rounded-lg bg-slate-800 px-3 py-2"
          onPress={() => retour("/evenements")}
        >
          <Text className="font-medium text-white">Retour</Text>
        </Pressable>
        <Text className="text-sm font-semibold uppercase tracking-widest text-emerald-300">
          Événement
        </Text>
      </View>

      {event.image ? (
        <Image
          accessibilityIgnoresInvertColors
          className="h-60 w-full rounded-2xl bg-slate-800"
          resizeMode="cover"
          source={{ uri: event.image }}
        />
      ) : null}

      <View className="flex-row flex-wrap gap-2">
        <Chip className="bg-emerald-400/15" textClassName="text-emerald-300">
          {categoryLabel(event.category)}
        </Chip>
        {event.status && event.status !== "scheduled" ? (
          <Chip className={status.background} textClassName={status.text}>
            {status.label}
          </Chip>
        ) : null}
        {when ? (
          <Chip className="bg-blue-400/15" textClassName="text-blue-300">
            {when}
          </Chip>
        ) : null}
        {event.is_featured ? (
          <Chip className="bg-amber-400/15" textClassName="text-amber-300">
            À la une
          </Chip>
        ) : null}
        {event.is_published === false ? (
          <Chip className="bg-slate-700" textClassName="text-slate-200">
            Brouillon
          </Chip>
        ) : null}
      </View>

      <View className="gap-3">
        <Text className="text-3xl font-bold text-white">{event.title}</Text>
        {event.summary ? (
          <Text className="text-base leading-6 text-slate-300">
            {event.summary}
          </Text>
        ) : null}
      </View>

      {notice ? (
        <View className={`rounded-2xl p-4 ${status.background}`}>
          <Text className={`font-semibold ${status.text}`}>{notice}</Text>
        </View>
      ) : null}

      {shouldTick ? (
        <View
          accessibilityLabel={`Début dans ${remaining.days} jours, ${remaining.hours} heures et ${remaining.minutes} minutes`}
          accessible
          className="rounded-3xl border border-slate-800 bg-slate-900 p-4"
        >
          <Text className="text-xs font-medium uppercase tracking-widest text-slate-400">
            Début dans
          </Text>
          <View className="mt-3 flex-row gap-2">
            <CountdownBox label="jours" value={remaining.days} />
            <CountdownBox label="heures" value={remaining.hours} />
            <CountdownBox label="min" value={remaining.minutes} />
            <CountdownBox label="sec" value={remaining.seconds} />
          </View>
        </View>
      ) : null}

      {isBookable(event, now) ? (
        <Pressable
          accessibilityHint="Ouvre la billetterie dans le navigateur"
          accessibilityRole="link"
          className="flex-row items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
          onPress={() => void openBooking()}
        >
          <Ticket color="#ffffff" size={20} />
          <Text className="font-semibold text-white">
            {event.booking_label?.trim() || "Réserver"}
          </Text>
        </Pressable>
      ) : null}

      <View className="flex-row gap-3">
        {canAddToCalendar ? (
          <Pressable
            accessibilityRole="button"
            className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-3 active:bg-slate-900"
            onPress={() =>
              void openUrl(
                eventCalendarUrl(event.slug),
                "Le fichier d’agenda n’a pas pu être ouvert.",
              )
            }
          >
            <CalendarPlus color="#93c5fd" size={18} />
            <Text className="font-semibold text-blue-200">Agenda</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-3 active:bg-slate-900"
          onPress={() => void shareEvent()}
        >
          <Share2 color="#93c5fd" size={18} />
          <Text className="font-semibold text-blue-200">Partager</Text>
        </Pressable>
      </View>

      <View className="gap-4 rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <InfoRow icon={<CalendarDays color="#93c5fd" size={19} />} title="Date">
          {scheduleLines(event).map((line) => (
            <Text className="leading-6 text-white" key={line}>
              {line.charAt(0).toUpperCase() + line.slice(1)}
            </Text>
          ))}
        </InfoRow>

        {doors ? (
          <InfoRow icon={<DoorOpen color="#93c5fd" size={19} />} title="Ouverture des portes">
            <Text className="text-white">{doors}</Text>
          </InfoRow>
        ) : null}

        <InfoRow icon={<MapPin color="#93c5fd" size={19} />} title="Lieu">
          <Text className="font-semibold text-white">{event.venue_name}</Text>
          {event.address ? (
            <Text className="leading-5 text-slate-300">{event.address}</Text>
          ) : null}
          {event.city ? <Text className="text-slate-300">{event.city}</Text> : null}
          {mapLink ? (
            <Pressable
              accessibilityRole="link"
              className="mt-1 self-start py-1"
              onPress={() =>
                void openUrl(mapLink, "La carte n’a pas pu être ouverte.")
              }
            >
              <Text className="font-semibold text-blue-300">
                Voir sur la carte
              </Text>
            </Pressable>
          ) : null}
        </InfoRow>

        {price ? (
          <InfoRow icon={<Ticket color="#93c5fd" size={19} />} title="Entrée">
            <Text className="text-white">{price}</Text>
          </InfoRow>
        ) : null}

        {event.age_restriction ? (
          <InfoRow icon={<ShieldAlert color="#93c5fd" size={19} />} title="Âge minimum">
            <Text className="text-white">{event.age_restriction} ans</Text>
          </InfoRow>
        ) : null}

        {event.organizer ? (
          <InfoRow icon={<Building2 color="#93c5fd" size={19} />} title="Organisateur">
            <Text className="text-white">{event.organizer}</Text>
          </InfoRow>
        ) : null}

        {event.contact_phone ? (
          <InfoRow icon={<Phone color="#93c5fd" size={19} />} title="Téléphone">
            <Pressable
              accessibilityRole="link"
              className="self-start py-1"
              onPress={() =>
                void openUrl(
                  `tel:${event.contact_phone?.replace(/\s+/g, "")}`,
                  "L’appel n’a pas pu être lancé.",
                )
              }
            >
              <Text className="font-semibold text-blue-300">
                {event.contact_phone}
              </Text>
            </Pressable>
          </InfoRow>
        ) : null}

        {event.contact_email ? (
          <InfoRow icon={<Mail color="#93c5fd" size={19} />} title="E-mail">
            <Pressable
              accessibilityRole="link"
              className="self-start py-1"
              onPress={() =>
                void openUrl(
                  `mailto:${event.contact_email}`,
                  "La messagerie n’a pas pu être ouverte.",
                )
              }
            >
              <Text className="font-semibold text-blue-300">
                {event.contact_email}
              </Text>
            </Pressable>
          </InfoRow>
        ) : null}
      </View>

      {artists.length > 0 ? (
        <View className="gap-3">
          <View className="flex-row items-center gap-2">
            <MicVocal color="#94a3b8" size={18} />
            <Text className="text-lg font-bold text-white">
              Artistes et intervenants
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {artists.map((artist) => (
              <Chip
                className="border border-slate-700 bg-slate-900"
                key={artist}
                textClassName="text-slate-200"
              >
                {artist}
              </Chip>
            ))}
          </View>
        </View>
      ) : null}

      {description ? (
        <View className="gap-3 border-t border-slate-800 pt-5">
          <Text className="text-lg font-bold text-white">À propos</Text>
          <Text className="text-base leading-7 text-slate-200">
            {description}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function Unavailable({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View className="flex-1 justify-center gap-4 bg-slate-950 px-6">
      <Text className="text-xl font-bold text-white">
        Événement indisponible
      </Text>
      <Text className="leading-6 text-slate-400">{message}</Text>
      <View className="flex-row gap-3">
        <Pressable
          accessibilityRole="button"
          className="rounded-lg bg-slate-800 px-4 py-3"
          onPress={() => retour("/evenements")}
        >
          <Text className="font-semibold text-white">Retour</Text>
        </Pressable>
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            className="rounded-lg bg-blue-600 px-4 py-3"
            onPress={onRetry}
          >
            <Text className="font-semibold text-white">Réessayer</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function Chip({
  children,
  className,
  textClassName,
}: {
  children: ReactNode;
  className: string;
  textClassName: string;
}) {
  return (
    <View className={`rounded-full px-3 py-1.5 ${className}`}>
      <Text className={`text-xs font-bold ${textClassName}`}>{children}</Text>
    </View>
  );
}

function CountdownBox({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-1 items-center rounded-2xl bg-slate-800 py-3">
      <Text className="text-2xl font-bold text-white">
        {value.toString().padStart(2, "0")}
      </Text>
      <Text className="mt-0.5 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
        {label}
      </Text>
    </View>
  );
}

function InfoRow({
  children,
  icon,
  title,
}: {
  children: ReactNode;
  icon: ReactNode;
  title: string;
}) {
  return (
    <View className="flex-row gap-3">
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15">
        {icon}
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-xs font-medium uppercase tracking-widest text-slate-400">
          {title}
        </Text>
        {children}
      </View>
    </View>
  );
}

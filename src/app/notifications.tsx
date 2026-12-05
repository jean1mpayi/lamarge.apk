import { Redirect, router, useFocusEffect } from "expo-router";
import { Bell, Check, CircleCheck } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

import api from "@/api";
import {
  appToast,
  getApiErrorMessage,
  isOfflineApiError,
} from "@/components/toast";
import { useAuth, useDroits } from "@/context/auth-context";
import { useNotifications } from "@/context/notification-context";
import type { Droits } from "@/droits";
import { notificationTarget } from "@/notification-links";

type Notification = {
  id: string;
  transaction?: string | { id?: string } | null;
  transaction_id?: string | null;
  event_type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  created_at: string;
  read_at: string | null;
};

type NotificationListResponse =
  | Notification[]
  | { results: Notification[] };

function notificationList(data: NotificationListResponse) {
  return Array.isArray(data) ? data : data.results;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTransactionId(notification: Notification) {
  if (notification.transaction_id) return notification.transaction_id;
  return typeof notification.transaction === "string"
    ? notification.transaction
    : (notification.transaction?.id ?? null);
}

/** Rappel → réservation, transaction → sa fiche ; sinon on reste sur la liste. */
function getNotificationTarget(notification: Notification, droits: Droits) {
  const transactionId = getTransactionId(notification);
  const data = transactionId
    ? { ...notification.data, transaction_id: transactionId }
    : (notification.data ?? {});
  const target = notificationTarget(data, droits);
  return target === "/notifications" ? null : target;
}

export default function NotificationsScreen() {
  const { accessToken, isRestoringSession } = useAuth();
  const droits = useDroits();
  const { refreshUnreadCount } = useNotifications();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!accessToken) return;

    setError(null);
    try {
      const response = await api.get<NotificationListResponse>(
        "reservations/notifications/",
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setNotifications(notificationList(response.data));
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "Impossible de charger les notifications.",
      );
      setError(message);
      if (isOfflineApiError(requestError)) {
        appToast.error({ title: "Hors ligne", message });
      }
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void loadNotifications().finally(() => setIsLoading(false));
    }, [loadNotifications]),
  );

  const refresh = async () => {
    setIsRefreshing(true);
    await loadNotifications();
    await refreshUnreadCount();
    setIsRefreshing(false);
  };

  const openNotification = async (notification: Notification) => {
    if (!accessToken || markingId) return;

    if (!notification.read_at) {
      setMarkingId(notification.id);
      try {
        await api.patch(
          `reservations/notifications/${encodeURIComponent(notification.id)}/read/`,
          {},
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? { ...item, read_at: new Date().toISOString() }
              : item,
          ),
        );
        await refreshUnreadCount();
      } catch (requestError) {
        appToast.error({
          title: "Notification non lue",
          message: getApiErrorMessage(
            requestError,
            "Impossible de marquer cette notification comme lue.",
          ),
        });
        return;
      } finally {
        setMarkingId(null);
      }
    }

    const target = getNotificationTarget(notification, droits);
    if (target) router.push(target);
  };

  if (isRestoringSession) return null;
  if (!accessToken) return <Redirect href="/login" />;

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator color="#60a5fa" size="large" />
      </View>
    );
  }

  const unreadTotal = notifications.filter((item) => !item.read_at).length;

  return (
    <ScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="gap-5 px-5 pb-12 pt-4"
      refreshControl={
        <RefreshControl
          colors={["#60a5fa"]}
          onRefresh={refresh}
          refreshing={isRefreshing}
          tintColor="#60a5fa"
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View className="flex-row items-center justify-between gap-4">
        <View className="flex-1">
         <Text className="mt-2 text-3xl font-bold text-white">
            Notifications
          </Text>
        </View>
        
      </View>

      <View className="flex-row items-center gap-2 border-b border-slate-800 pb-4">
        <Text className="text-sm text-slate-400">
          {notifications.length} notification
          {notifications.length === 1 ? "" : "s"}
        </Text>
        {unreadTotal > 0 ? (
          <Text className="text-sm font-semibold text-rose-300">
            · {unreadTotal} non lue{unreadTotal === 1 ? "" : "s"}
          </Text>
        ) : null}
      </View>

      {error ? (
        <Pressable
          accessibilityRole="button"
          className="rounded-xl border border-rose-400/30 bg-rose-400/10 p-4"
          onPress={() => void loadNotifications()}
        >
          <Text className="font-semibold text-rose-300">
            Erreur de chargement
          </Text>
          <Text className="mt-1 leading-5 text-rose-200">{error}</Text>
          <Text className="mt-3 font-semibold text-white">Réessayer</Text>
        </Pressable>
      ) : null}

      {!error && notifications.length === 0 ? (
        <View className="items-center border-t border-slate-800 py-14">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-slate-900">
            <CircleCheck color="#64748b" size={26} />
          </View>
          <Text className="mt-4 text-lg font-bold text-white">
            Aucune notification
          </Text>
          <Text className="mt-2 text-center leading-5 text-slate-400">
            Vos nouvelles notifications apparaîtront ici.
          </Text>
        </View>
      ) : null}

      {notifications.map((notification) => {
        const isUnread = !notification.read_at;
        const isMarking = markingId === notification.id;

        return (
          <Pressable
            accessibilityLabel={`${notification.title}, ${isUnread ? "non lue" : "lue"}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: Boolean(markingId) }}
            className={`rounded-xl border p-4 active:bg-slate-800 ${
              isUnread
                ? "border-blue-400/40 bg-slate-900"
                : "border-slate-800 bg-slate-900/60"
            }`}
            disabled={Boolean(markingId)}
            key={notification.id}
            onPress={() => void openNotification(notification)}
          >
            <View className="flex-row items-start gap-3">
              <View
                className={`mt-0.5 h-10 w-10 items-center justify-center rounded-lg ${
                  isUnread ? "bg-blue-400/15" : "bg-slate-800"
                }`}
              >
                {isMarking ? (
                  <ActivityIndicator color="#93c5fd" size="small" />
                ) : isUnread ? (
                  <Bell color="#93c5fd" size={18} />
                ) : (
                  <Check color="#94a3b8" size={18} />
                )}
              </View>
              <View className="flex-1">
                <View className="flex-row items-start justify-between gap-3">
                  <Text className="flex-1 font-bold text-white">
                    {notification.title}
                  </Text>
                  {isUnread ? (
                    <View className="mt-1 h-2 w-2 rounded-full bg-rose-500" />
                  ) : null}
                </View>
                <Text className="mt-2 leading-5 text-slate-300">
                  {notification.body}
                </Text>
                <Text className="mt-3 text-xs text-slate-500">
                  {formatDate(notification.created_at)}
                </Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
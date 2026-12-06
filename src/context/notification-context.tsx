import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { router, usePathname } from "expo-router";
import * as Notifications from "expo-notifications";
import { AppState, Platform } from "react-native";

import api from "@/api";
import { useAuth } from "@/context/auth-context";
import { allerALOnglet } from "@/navigation";
import { notificationTarget, stringValue } from "@/notification-links";
import {
  arePushNotificationsDisabled,
  registerPushDevice,
  supportsPushNotifications,
  unregisterPushDevice,
} from "@/push-notifications";

type NotificationContextValue = {
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
  pushEnabled: boolean;
  pushAvailable: boolean;
  enablePushNotifications: () => Promise<boolean>;
  disablePushNotifications: () => Promise<void>;
};

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined,
);

function readCount(data: unknown) {
  if (typeof data === "number") return data;
  if (!data || typeof data !== "object") return 0;

  const payload = data as {
    unread_count?: unknown;
    count?: unknown;
  };
  const count = Number(payload.unread_count ?? payload.count ?? 0);
  return Number.isFinite(count) ? Math.max(0, count) : 0;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { accessToken, profil } = useAuth();
  const pathname = usePathname();
  // Droits lus au moment de l'appui, sans réabonner les écouteurs. Pas encore connus (ouverture de
  // l'app par la notification) : le lien est suivi et l'écran visé vérifie lui-même le droit.
  const droitsRef = useRef(profil?.droits);
  useEffect(() => {
    droitsRef.current = profil?.droits;
  }, [profil]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushEnabled, setPushEnabled] = useState(false);

  const refreshUnreadCount = useCallback(async () => {
    if (!accessToken) {
      setUnreadCount(0);
      return;
    }

    try {
      const response = await api.get<unknown>(
        "reservations/notifications/unread-count/",
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setUnreadCount(readCount(response.data));
    } catch {
      // Keep the last known count when the API is temporarily unavailable.
    }
  }, [accessToken]);

  useEffect(() => {
    void Promise.resolve().then(refreshUnreadCount);
  }, [pathname, refreshUnreadCount]);

  const enablePushNotifications = useCallback(async () => {
    if (!accessToken) return false;
    const registered = await registerPushDevice(accessToken, true);
    setPushEnabled(registered);
    return registered;
  }, [accessToken]);

  const disablePushNotifications = useCallback(async () => {
    if (!accessToken) return;
    await unregisterPushDevice(accessToken);
    setPushEnabled(false);
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !supportsPushNotifications) {
      return;
    }

    let cancelled = false;
    const syncRegistration = async () => {
      if (await arePushNotificationsDisabled()) return false;
      return registerPushDevice(accessToken);
    };

    void syncRegistration()
      .then((registered) => {
        if (!cancelled) setPushEnabled(registered);
      })
      .catch(() => {
        if (!cancelled) setPushEnabled(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !supportsPushNotifications) return;

    let cancelled = false;
    let handledInitialResponse = false;
    // Un rappel (tournage, publication) ouvre la réservation, une transaction sa fiche ;
    // le reste ouvre la liste. La notification touchée est marquée comme lue.
    const openNotification = async (
      response: Notifications.NotificationResponse,
    ) => {
      const data = response.notification.request.content.data ?? {};
      const notificationId = stringValue(data.notification_id);
      if (notificationId) {
        await api
          .patch(
            `reservations/notifications/${encodeURIComponent(notificationId)}/read/`,
            {},
            { headers: { Authorization: `Bearer ${accessToken}` } },
          )
          .catch(() => undefined);
      }
      // Une fiche s'empile sur l'écran en cours ; la liste des notifications est une rubrique des onglets.
      const cible = notificationTarget(data, droitsRef.current);
      if (cible === "/notifications") allerALOnglet(cible);
      else router.push(cible);
      void refreshUnreadCount();
    };
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      () => void refreshUnreadCount(),
    );
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        void openNotification(response);
      });

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!cancelled && response && !handledInitialResponse) {
        handledInitialResponse = true;
        void openNotification(response);
        void Notifications.clearLastNotificationResponseAsync();
      }
    });

    return () => {
      cancelled = true;
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [accessToken, refreshUnreadCount]);

  useEffect(() => {
    if (!accessToken || !supportsPushNotifications) return;

    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      void refreshUnreadCount();
      void arePushNotificationsDisabled().then((disabled) => {
        if (disabled) return;
        void registerPushDevice(accessToken)
          .then(setPushEnabled)
          .catch(() => {});
      });
    });

    return () => subscription.remove();
  }, [accessToken, refreshUnreadCount]);

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        refreshUnreadCount,
        pushEnabled,
        pushAvailable: supportsPushNotifications && Platform.OS !== "web",
        enablePushNotifications,
        disablePushNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      "useNotifications doit être utilisé dans NotificationProvider.",
    );
  }
  return context;
}

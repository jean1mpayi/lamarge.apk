import Constants from "expo-constants";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import api from "@/api";

type NotificationsModule = typeof import("expo-notifications");
const Notifications = (() => {
  try {
    // Chargement facultatif : le module natif peut manquer (Expo Go, navigateur).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-notifications") as NotificationsModule;
  } catch {
    return null;
  }
})();

const DISABLED_KEY = "push_notifications_disabled";
const TOKEN_KEY = "expo_push_token";

if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export const supportsPushNotifications =
  Platform.OS !== "web" && !!Notifications;

export async function arePushNotificationsDisabled() {
  if (!supportsPushNotifications || !Notifications) return true;
  return (await SecureStore.getItemAsync(DISABLED_KEY)) === "true";
}

export async function registerPushDevice(
  accessToken: string,
  requestPermission = false,
) {
  if (!supportsPushNotifications || !Notifications || !Device.isDevice) {
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("transactions", {
      name: "Transactions",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#C72C54",
    });
    await Notifications.setNotificationChannelAsync("reservations", {
      name: "Rappels de réservation",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#C72C54",
    });
    await Notifications.setNotificationChannelAsync("articles", {
      name: "Nouveaux articles",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 200],
      lightColor: "#C72C54",
    });
  }

  let permissions = await Notifications.getPermissionsAsync();
  let granted =
    permissions.granted ||
    permissions.ios?.status ===
      Notifications.IosAuthorizationStatus.PROVISIONAL;

  if (!granted && requestPermission) {
    permissions = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true },
    });
    granted =
      permissions.granted ||
      permissions.ios?.status ===
        Notifications.IosAuthorizationStatus.PROVISIONAL;
  }

  if (!granted) return false;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) {
    throw new Error("L’identifiant EAS du projet Expo est introuvable.");
  }

  const expoPushToken = (
    await Notifications.getExpoPushTokenAsync({ projectId })
  ).data;
  const platform = Platform.OS === "ios" ? "ios" : "android";

  await api.post(
    "reservations/push-tokens/",
    { expo_push_token: expoPushToken, platform },
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  await SecureStore.setItemAsync(TOKEN_KEY, expoPushToken);
  await SecureStore.deleteItemAsync(DISABLED_KEY);

  return true;
}

export async function unregisterPushDevice(accessToken: string) {
  if (!supportsPushNotifications || !Notifications) return;

  const expoPushToken = await SecureStore.getItemAsync(TOKEN_KEY);
  if (expoPushToken) {
    await api.delete("reservations/push-tokens/", {
      data: { expo_push_token: expoPushToken },
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }

  await SecureStore.setItemAsync(DISABLED_KEY, "true");
}

import { Redirect, router } from "expo-router";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";

import { NotificationTypes } from "@/components/notification-types";
import { SoldesBiometrieReglage } from "@/components/soldes-biometrie-reglage";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { useAuth } from "@/context/auth-context";
import { useNotifications } from "@/context/notification-context";
import { versionLabel } from "@/version-app";
import { useState } from "react";

export default function SettingsScreen() {
  const { accessToken, isRestoringSession, profil, signOut } = useAuth();
  const {
    disablePushNotifications,
    enablePushNotifications,
    pushAvailable,
    pushEnabled,
  } = useNotifications();
  const [isUpdatingPush, setIsUpdatingPush] = useState(false);

  const handleSignOut = async () => {
    try {
      await disablePushNotifications();
    } catch (error) {
      appToast.error({
        title: "Déconnexion impossible",
        message: getApiErrorMessage(
          error,
          "Impossible de désinscrire cet appareil des notifications.",
        ),
      });
      return;
    }
    appToast.info({ title: "Déconnexion", message: "À bientôt !" });
    signOut();
  };

  const handlePushToggle = async (enabled: boolean) => {
    setIsUpdatingPush(true);
    try {
      if (enabled) {
        const registered = await enablePushNotifications();
        if (!registered) {
          appToast.warning({
            title: "Notifications non activées",
            message:
              "Autorisez les notifications dans les réglages de l’appareil.",
          });
        }
      } else {
        await disablePushNotifications();
      }
    } catch (error) {
      appToast.error({
        title: "Réglage non enregistré",
        message: getApiErrorMessage(
          error,
          "Impossible de mettre à jour les notifications push.",
        ),
      });
    } finally {
      setIsUpdatingPush(false);
    }
  };

  if (isRestoringSession) return null;
  if (!accessToken) {
    return <Redirect href="/login" />;
  }

  return (
    <ScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="px-5 pb-10 pt-4"
    >
      <Text className="text-sm font-medium uppercase tracking-widest text-blue-300">
        Compte
      </Text>
      <Text className="mt-2 text-3xl font-bold text-white">Paramètres</Text>
      <Text className="mt-2 text-base leading-6 text-slate-400">
        Gérez votre session et les préférences de l’application.
      </Text>

      <View className="mt-8 rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <View className="flex-row items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <View className="flex-1">
            <Text className="text-base font-bold text-white">
              Notifications push
            </Text>
            <Text className="mt-2 leading-5 text-slate-400">
              {pushAvailable
                ? "Recevoir une alerte concernant La marge."
                : "Les notifications push nécessitent l’application iOS ou Android."}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Activer les notifications push"
            disabled={!pushAvailable || isUpdatingPush}
            onValueChange={(enabled) => void handlePushToggle(enabled)}
            value={pushEnabled}
            trackColor={{ false: "#475569", true: "#2563eb" }}
            thumbColor="#ffffff"
          />
        </View>

        <Pressable
          accessibilityRole="button"
          className="pt-5"
          onPress={() => router.push("/notifications")}
        >
          <Text className="text-base font-bold text-white">Notifications</Text>
          <Text className="mt-2 leading-5 text-slate-400">
            Toutes les notifications reçues, lues ou non.
          </Text>
        </Pressable>
      </View>

      <NotificationTypes />

      <SoldesBiometrieReglage />

      <View className="mt-6 rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <Text className="text-base font-bold text-white">Session</Text>
        <Text className="mt-2 leading-5 text-slate-400">
          {profil?.nom
            ? `Connecté en tant que ${profil.nom}.`
            : "Vous êtes actuellement connecté."}
        </Text>
        {profil?.role_label ? (
          <View className="mt-3 self-start rounded-full bg-slate-800 px-3 py-1.5">
            <Text className="text-xs font-semibold text-slate-200">
              Compte {profil.role_label}
            </Text>
          </View>
        ) : null}
        <Pressable
          className="mt-5 items-center rounded-xl bg-rose-500/15 px-4 py-4 active:bg-rose-500/25"
          onPress={handleSignOut}
        >
          <Text className="font-semibold text-rose-300">Se déconnecter</Text>
        </Pressable>
      </View>
      <Text className="mt-6 text-center text-xs text-slate-500">
        {versionLabel()}
      </Text>
    </ScrollView>
  );
}

// En premier : le suivi des plantages attrape aussi les erreurs du démarrage.
import {
  definirRole,
  envelopperRacine,
  signalerErreur,
  suivreNavigation,
} from "@/suivi-erreurs";

import "../global.css";

import { AppDrawer } from "@/components/app-drawer";
import { ToastHost } from "@/components/toast";
import { UpdateBanner } from "@/components/update-banner";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { NotificationProvider } from "@/context/notification-context";
import { type ErrorBoundaryProps, Stack, useNavigationContainerRef } from "expo-router";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

function RootLayout() {
  // Écrans parcourus avant une erreur, joints à son rapport (src/suivi-erreurs.ts).
  const navigationRef = useNavigationContainerRef();
  useEffect(() => {
    if (navigationRef) suivreNavigation(navigationRef);
  }, [navigationRef]);

  return (
    <AuthProvider>
      <SafeAreaProvider>
        {/* Les champs des formulaires remontent au-dessus du clavier (components/form-scroll-view.tsx). */}
        <KeyboardProvider>
          <AppContent />
        </KeyboardProvider>
      </SafeAreaProvider>
    </AuthProvider>
  );
}

export default envelopperRacine(RootLayout);

// Une fiche ouverte depuis une notification ou un lien garde les onglets dessous : « retour » y ramène.
export const unstable_settings = { anchor: "(tabs)" };

/** Erreur d'affichage : écran de secours au lieu d'un écran blanc ; l'erreur part au suivi des plantages. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    signalerErreur(error);
  }, [error]);

  return (
    <View className="flex-1 items-center justify-center bg-slate-950 px-6">
      <Text className="text-center text-lg font-bold text-white">
        Un problème est survenu
      </Text>
      <Text className="mt-2 text-center leading-5 text-slate-400">
        L’écran n’a pas pu s’afficher. Réessayez ; si cela recommence, fermez puis rouvrez l’app.
      </Text>
      <Pressable
        accessibilityRole="button"
        className="mt-5 min-h-12 justify-center rounded-xl bg-blue-600 px-5"
        onPress={() => void retry()}
      >
        <Text className="font-semibold text-white">Réessayer</Text>
      </Pressable>
    </View>
  );
}

function AppContent() {
  const {
    accessToken,
    isRestoringSession,
    sessionRestoreFailed,
    retrySessionRestore,
    profil,
    profilLoadFailed,
    retryProfilLoad,
    signOut,
  } = useAuth();
  // Connecté, droits pas encore connus : rien ne s'affiche avant, pour qu'un compte Production ne voie
  // jamais, même un instant, les onglets de gestion.
  const isLoadingProfil = accessToken !== null && profil === null;
  const role = profil?.role ?? null;

  useEffect(() => {
    definirRole(role);
  }, [role]);

  return (
    <NotificationProvider>
      <View style={{ flex: 1 }}>
        <AppDrawer />
        {/* Pile de la racine : les onglets (src/app/(tabs)/_layout.tsx), puis les fiches, formulaires et le ticket
            empilés par-dessus ; « retour » ramène à l'écran d'où on vient. */}
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "#020617" },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="login"
            options={{ animation: "fade", gestureEnabled: false }}
          />
        </Stack>
        <ToastHost />
        <UpdateBanner />
        {!isRestoringSession && !sessionRestoreFailed && isLoadingProfil ? (
          <View
            className="items-center justify-center bg-slate-950 px-6"
            style={StyleSheet.absoluteFill}
          >
            {profilLoadFailed ? (
              <>
                <Text className="text-center text-base text-white">
                  Impossible de charger les droits de votre compte.
                </Text>
                <Text className="mt-2 text-center text-slate-400">
                  Vérifiez votre connexion Internet.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  className="mt-5 min-h-12 justify-center rounded-xl bg-blue-600 px-5"
                  onPress={retryProfilLoad}
                >
                  <Text className="font-semibold text-white">Réessayer</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  className="mt-3 min-h-12 justify-center rounded-xl px-5"
                  onPress={signOut}
                >
                  <Text className="font-semibold text-slate-300">
                    Se déconnecter
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <ActivityIndicator color="#60a5fa" size="large" />
                <Text className="mt-4 text-slate-300">
                  Chargement de votre compte…
                </Text>
              </>
            )}
          </View>
        ) : null}
        {isRestoringSession || sessionRestoreFailed ? (
          <View
            className="items-center justify-center bg-slate-950 px-6"
            style={StyleSheet.absoluteFill}
          >
            {sessionRestoreFailed ? (
              <>
                <Text className="text-center text-base text-white">
                  Impossible de restaurer la session enregistrée.
                </Text>
                <Pressable
                  className="mt-5 rounded-xl bg-blue-600 px-5 py-3"
                  onPress={retrySessionRestore}
                >
                  <Text className="font-semibold text-white">Réessayer</Text>
                </Pressable>
              </>
            ) : (
              <>
                <ActivityIndicator color="#60a5fa" size="large" />
                <Text className="mt-4 text-slate-300">
                  Restauration de la session…
                </Text>
              </>
            )}
          </View>
        ) : null}
      </View>
    </NotificationProvider>
  );
}

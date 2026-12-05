// En premier : le suivi des plantages attrape aussi les erreurs du démarrage.
import {
  definirRole,
  envelopperRacine,
  signalerErreur,
  suivreNavigation,
} from "@/suivi-erreurs";

import "../global.css";

import { AppDrawer } from "@/components/app-drawer";
import { CreateTabBar } from "@/components/create-tab-bar";
import { ToastHost } from "@/components/toast";
import { UpdateBanner } from "@/components/update-banner";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { NotificationProvider } from "@/context/notification-context";
import { type ErrorBoundaryProps, Tabs, useNavigationContainerRef } from "expo-router";
import {
  CalendarPlus,
  FileText,
  House,
  ReceiptText,
  Settings,
} from "lucide-react-native";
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
        <Tabs
          tabBar={(props) => <CreateTabBar {...props} />}
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: "#60a5fa",
            tabBarInactiveTintColor: "#94a3b8",
            tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
          }}
        >
            <Tabs.Screen
              name="index"
              options={{
                title: "Accueil",
                tabBarIcon: ({ color, focused }) => (
                  <House
                    color={color}
                    size={22}
                    strokeWidth={focused ? 2.5 : 2}
                  />
                ),
              }}
            />
            <Tabs.Screen
              name="reservation"
              options={{
                title: "Réservation",
                tabBarIcon: ({ color, focused }) => (
                  <CalendarPlus
                    color={color}
                    size={22}
                    strokeWidth={focused ? 2.5 : 2}
                  />
                ),
              }}
            />
            <Tabs.Screen name="reservation/[id]" options={{ href: null }} />
            <Tabs.Screen
              name="reservation/[id]/edit"
              options={{ href: null }}
            />
            <Tabs.Screen
              name="reservation/[id]/ticket"
              options={{ href: null }}
            />
            <Tabs.Screen name="createReservation" options={{ href: null }} />
            {/* Onglet de la rédaction seulement (components/create-tab-bar.tsx) ; menu latéral pour les autres. */}
            <Tabs.Screen
              name="articles"
              options={{
                title: "Articles",
                tabBarIcon: ({ color, focused }) => (
                  <FileText
                    color={color}
                    size={22}
                    strokeWidth={focused ? 2.5 : 2}
                  />
                ),
              }}
            />
            <Tabs.Screen name="articles/[slug]" options={{ href: null }} />
            <Tabs.Screen name="evenements" options={{ href: null }} />
            <Tabs.Screen name="evenements/[slug]" options={{ href: null }} />
            <Tabs.Screen name="create/Evenement" options={{ href: null }} />
            <Tabs.Screen name="notifications" options={{ href: null }} />
            <Tabs.Screen name="CreateTransactionScreen" options={{ href: null }} />
            <Tabs.Screen name="transaction/[id]" options={{ href: null }} />
            <Tabs.Screen
              name="transaction"
              options={{
                title: "Transactions",
                tabBarIcon: ({ color, focused }) => (
                  <ReceiptText
                    color={color}
                    size={22}
                    strokeWidth={focused ? 2.5 : 2}
                  />
                ),
              }}
            />
            <Tabs.Screen
              name="settings"
              options={{
                title: "Réglages",
                tabBarIcon: ({ color, focused }) => (
                  <Settings
                    color={color}
                    size={22}
                    strokeWidth={focused ? 2.5 : 2}
                  />
                ),
              }}
            />
            <Tabs.Screen
              name="login"
              options={{ href: null, tabBarStyle: { display: "none" } }}
            />
        </Tabs>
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

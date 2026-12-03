import "../global.css";

import { AppDrawer } from "@/components/app-drawer";
import { CreateTabBar } from "@/components/create-tab-bar";
import { ToastHost } from "@/components/toast";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { NotificationProvider } from "@/context/notification-context";
import { Tabs } from "expo-router";
import {
  CalendarPlus,
  House,
  ReceiptText,
  Settings,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function RootLayout() {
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

function AppContent() {
  const {
    isRestoringSession,
    sessionRestoreFailed,
    retrySessionRestore,
  } = useAuth();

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
            <Tabs.Screen name="articles" options={{ href: null }} />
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
                title: "Reglages",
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

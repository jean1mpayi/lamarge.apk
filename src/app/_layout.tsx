import "../global.css";

import { AuthProvider } from "@/context/auth-context";
import { Tabs } from "expo-router";
import {
  CalendarPlus,
  House,
  ReceiptText,
  Settings,
} from "lucide-react-native";
import { StyleSheet } from "react-native";

const styles = StyleSheet.create({
  tabBar: {
    position: "relative",
    bottom: 0,
    height: 72,
    borderTopWidth: 1,
    borderTopColor: "#1e293b",
    backgroundColor: "#0f172a",
    paddingBottom: 8,
    paddingTop: 8,
  },
});

export default function RootLayout() {
  return (
    <AuthProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: "#60a5fa",
          tabBarInactiveTintColor: "#94a3b8",
          tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
          tabBarStyle: styles.tabBar,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Accueil",
            tabBarIcon: ({ color, focused }) => (
              <House color={color} size={22} strokeWidth={focused ? 2.5 : 2} />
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
        <Tabs.Screen name="reservation/[id]/edit" options={{ href: null }} />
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
        <Tabs.Screen name="transaction/[id]" options={{ href: null }} />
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
    </AuthProvider>
  );
}

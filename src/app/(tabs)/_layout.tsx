/**
 * Onglets du bas (src/components/create-tab-bar.tsx), posés dans la pile de la racine (src/app/_layout.tsx). Les
 * fiches, formulaires et le ticket ne sont pas des onglets : ils s'empilent par-dessus, et « retour » ramène à
 * l'écran précédent. Entre onglets, le retour suit aussi l'ordre de visite (`backBehavior="history"`) au lieu de
 * renvoyer toujours à l'accueil.
 */
import { Tabs } from "expo-router";
import {
  CalendarPlus,
  FileText,
  House,
  ReceiptText,
  Settings,
} from "lucide-react-native";

import { CreateTabBar } from "@/components/create-tab-bar";

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="history"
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
            <House color={color} size={22} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="reservation"
        options={{
          title: "Réservation",
          tabBarIcon: ({ color, focused }) => (
            <CalendarPlus color={color} size={22} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      {/* Onglet de la rédaction seulement (components/create-tab-bar.tsx) ; menu latéral pour les autres. */}
      <Tabs.Screen
        name="articles"
        options={{
          title: "Articles",
          tabBarIcon: ({ color, focused }) => (
            <FileText color={color} size={22} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      {/* Rubriques ouvertes par le menu latéral ou la cloche : barre d'onglets visible, sans onglet à elles. */}
      <Tabs.Screen name="evenements" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen
        name="transaction"
        options={{
          title: "Transactions",
          tabBarIcon: ({ color, focused }) => (
            <ReceiptText color={color} size={22} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Réglages",
          tabBarIcon: ({ color, focused }) => (
            <Settings color={color} size={22} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
    </Tabs>
  );
}

import type { BottomTabBarProps } from "expo-router/build/react-navigation/bottom-tabs";
import { router } from "expo-router";
import { CalendarPlus, Plus, ReceiptText, Ticket, X } from "lucide-react-native";
import { type ReactNode, useEffect, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle, View } from "react-native";

import { useDroits } from "@/context/auth-context";
import { type Droits, estRedactionSeulement } from "@/droits";

/** Onglets du bas, chacun avec le droit qui l'affiche (lamarge/docs/PLAN_ROLES.md). La rédaction a l'onglet
 * Articles à la place des réservations ; ailleurs, les articles restent dans le menu latéral. */
const tabRoutes: Record<string, (droits: Droits) => boolean> = {
  index: () => true,
  reservation: (droits) => droits.reservations.voir,
  articles: (droits) => estRedactionSeulement(droits),
  transaction: (droits) => droits.transactions.voir,
  settings: () => true,
};

type CreateHref = "/create/Evenement" | "/createReservation" | "/CreateTransactionScreen";

export function CreateTabBar({ descriptors, insets, navigation, state }: BottomTabBarProps) {
  const droits = useDroits();
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [menuProgress] = useState(() => new Animated.Value(0));
  const routes = state.routes.filter((route) => tabRoutes[route.name]?.(droits));
  const currentRoute = state.routes[state.index];
  // Le bouton « + » ne propose que les créations permises ; il disparaît s'il n'y en a aucune.
  const canCreateEvent = droits.evenements.ajouter;
  const canCreateReservation = droits.reservations.ajouter;
  const canCreateTransaction = droits.transactions.ajouter;
  const hasCreateAction = canCreateEvent || canCreateReservation || canCreateTransaction;

  useEffect(() => {
    Animated.timing(menuProgress, {
      toValue: isCreateMenuOpen ? 1 : 0,
      duration: isCreateMenuOpen ? 280 : 180,
      easing: isCreateMenuOpen ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [isCreateMenuOpen, menuProgress]);

  if (currentRoute?.name === "login") {
    return null;
  }

  const handleCreateChoice = (href: CreateHref) => {
    setIsCreateMenuOpen(false);
    router.push(href);
  };

  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {isCreateMenuOpen && hasCreateAction ? (
        <View pointerEvents="box-none" style={styles.createMenu}>
          {canCreateEvent ? (
            <CreateAction
              icon={<Ticket color="#60a5fa" size={22} />}
              label="Événement"
              onPress={() => handleCreateChoice("/create/Evenement")}
              progress={menuProgress}
              style={styles.eventAction}
              delay={0}
            />
          ) : null}
          {canCreateReservation ? (
            <CreateAction
              icon={<CalendarPlus color="#60a5fa" size={22} />}
              label="Réservation"
              onPress={() => handleCreateChoice("/createReservation")}
              progress={menuProgress}
              style={styles.reservationAction}
              delay={0.12}
            />
          ) : null}
          {canCreateTransaction ? (
            <CreateAction
              icon={<ReceiptText color="#60a5fa" size={22} />}
              label="Transaction"
              onPress={() => handleCreateChoice("/CreateTransactionScreen")}
              progress={menuProgress}
              style={styles.transactionAction}
              delay={0.24}
            />
          ) : null}
        </View>
      ) : null}

      <View style={styles.tabBar}>
        {routes.slice(0, 2).map((route) => (
          <TabItem
            key={route.key}
            closeCreateMenu={() => setIsCreateMenuOpen(false)}
            descriptors={descriptors}
            navigation={navigation}
            route={route}
            state={state}
          />
        ))}

        {hasCreateAction ? (
          <View style={styles.createSlot}>
            <Pressable
              accessibilityLabel={isCreateMenuOpen ? "Fermer le menu de création" : "Ouvrir le menu de création"}
              accessibilityRole="button"
              onPress={() => setIsCreateMenuOpen((isOpen) => !isOpen)}
              style={styles.createButton}
            >
              {isCreateMenuOpen ? (
                <X color="#ffffff" size={27} strokeWidth={2.5} />
              ) : (
                <Plus color="#ffffff" size={28} strokeWidth={2.5} />
              )}
            </Pressable>
            <View style={styles.indicatorDot} />
          </View>
        ) : null}

        {routes.slice(2).map((route) => (
          <TabItem
            key={route.key}
            closeCreateMenu={() => setIsCreateMenuOpen(false)}
            descriptors={descriptors}
            navigation={navigation}
            route={route}
            state={state}
          />
        ))}
      </View>
    </View>
  );
}

function TabItem({ closeCreateMenu, descriptors, navigation, route, state }: Pick<BottomTabBarProps, "descriptors" | "navigation" | "state"> & { closeCreateMenu: () => void; route: BottomTabBarProps["state"]["routes"][number] }) {
  const { options } = descriptors[route.key];
  const isFocused = state.index === state.routes.findIndex((item) => item.key === route.key);
  const color = isFocused ? "#60a5fa" : "#94a3b8";
  const label = typeof options.title === "string" ? options.title : route.name;

  const onPress = () => {
    closeCreateMenu();
    const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.tabItem}>
      {options.tabBarIcon?.({ color, focused: isFocused, size: 22 })}
      <Text style={[styles.tabLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

function CreateAction({ delay, icon, label, onPress, progress, style }: { delay: number; icon: ReactNode; label: string; onPress: () => void; progress: Animated.Value; style: StyleProp<ViewStyle> }) {
  const itemOpacity = progress.interpolate({
    inputRange: [delay, Math.min(delay + 0.38, 1)],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const translateY = progress.interpolate({
    inputRange: [delay, 1],
    outputRange: [22, 0],
    extrapolate: "clamp",
  });
  const scale = progress.interpolate({
    inputRange: [delay, 1],
    outputRange: [0.7, 1],
    extrapolate: "clamp",
  });
  const labelOpacity = progress.interpolate({
    inputRange: [Math.min(delay + 0.22, 0.8), Math.min(delay + 0.55, 1)],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  return (
    <Animated.View style={[styles.createAction, { position: "absolute" }, style, { opacity: itemOpacity, transform: [{ translateY }, { scale }] }]}>
    <Pressable accessibilityLabel={`Créer un ${label}`} onPress={onPress}>
      <View style={styles.createActionIcon}>{icon}</View>
      <Animated.Text style={[styles.createActionLabel, { opacity: labelOpacity }]}>{label}</Animated.Text>
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  createAction: { alignItems: "center" },
  createActionIcon: {
    alignItems: "center",
    backgroundColor: "#dbeafe",
    borderRadius: 28,
    elevation: 4,
    height: 56,
    justifyContent: "center",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    width: 56,
  },
  createActionLabel: { color: "#e2e8f0", fontSize: 11, fontWeight: "600", marginTop: 5 },
  createButton: {
    alignItems: "center",
    backgroundColor: "#2563eb",
    borderColor: "#0f172a",
    borderRadius: 32,
    borderWidth: 4,
    elevation: 8,
    height: 64,
    justifyContent: "center",
    shadowColor: "#2563eb",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    width: 64,
  },
  createMenu: { bottom: 90, height: 126, left: 0, position: "absolute", right: 0, zIndex: 2 },
  createSlot: { alignItems: "center", flex: 1, justifyContent: "flex-start", marginTop: -28, zIndex: 3 },
  indicatorDot: { backgroundColor: "#60a5fa", borderRadius: 3, height: 5, marginTop: 6, width: 5 },
  eventAction: { bottom: 10, left: "14%" },
  reservationAction: { alignSelf: "center", bottom: 42 },
  tabBar: {
    alignItems: "center",
    backgroundColor: "#0f172a",
    borderTopColor: "#1e293b",
    borderTopWidth: 1,
    flexDirection: "row",
    height: 72,
    paddingHorizontal: 8,
  },
  tabItem: { alignItems: "center", flex: 1, gap: 3, justifyContent: "center", minHeight: 58 },
  tabLabel: { fontSize: 11, fontWeight: "600" },
  transactionAction: { bottom: 10, right: "14%" },
  wrapper: { backgroundColor: "#0f172a", position: "relative", zIndex: 10 },
});

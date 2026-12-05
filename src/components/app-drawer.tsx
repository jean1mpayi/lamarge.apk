import { router, usePathname } from "expo-router";
import {
  Bell,
  CalendarDays,
  FileText,
  Menu,
  ReceiptText,
  Settings,
  Ticket,
  X,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth, useDroits } from "@/context/auth-context";
import { useNotifications } from "@/context/notification-context";
import type { Droits } from "@/droits";

/** Entrées du menu, chacune avec le droit qui l'affiche (lamarge/docs/PLAN_ROLES.md). */
const menuItems = [
  {
    label: "Réservations",
    description: "Liste des réservations",
    href: "/reservation" as const,
    Icon: CalendarDays,
    visible: (droits: Droits) => droits.reservations.voir,
  },
  {
    label: "Articles",
    description: "Publications, suivi et validation",
    href: "/articles" as const,
    Icon: FileText,
    visible: (droits: Droits) => droits.articles.voir,
  },
  {
    label: "Événements",
    description: "Agenda des événements",
    href: "/evenements" as const,
    Icon: Ticket,
    visible: (droits: Droits) => droits.evenements.voir,
  },
  {
    label: "Transactions",
    description: "Liste des transactions",
    href: "/transaction" as const,
    Icon: ReceiptText,
    visible: (droits: Droits) => droits.transactions.voir,
  },
  {
    label: "Réglages",
    description: "Préférences du compte",
    href: "/settings" as const,
    Icon: Settings,
    visible: () => true,
  },
];

export function AppDrawer() {
  const { accessToken, profil } = useAuth();
  const droits = useDroits();
  const { unreadCount } = useNotifications();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [isOpen, setIsOpen] = useState(false);
  const [slide] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(slide, {
      toValue: isOpen ? 1 : 0,
      duration: isOpen ? 240 : 180,
      easing: isOpen ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [isOpen, slide]);

  if (!accessToken || pathname === "/login") return null;

  const closeDrawer = () => setIsOpen(false);
  const panelWidth = 320;
  const translateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [-panelWidth, 0],
  });

  return (
    <>
      <View
        style={[
          styles.topBar,
          { height: insets.top + 56, paddingTop: insets.top },
        ]}
      >
        <Pressable
          accessibilityLabel="Ouvrir le menu de navigation"
          accessibilityRole="button"
          onPress={() => setIsOpen(true)}
          style={styles.topBarButton}
        >
          <Menu color="#ffffff" size={23} strokeWidth={2.5} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }} />
        <Text style={styles.brand}>LA MARGE</Text>
        <Pressable
          accessibilityLabel={
            unreadCount > 0
              ? `Notifications, ${unreadCount} non lues`
              : "Notifications"
          }
          accessibilityRole="button"
          onPress={() => router.push("/notifications")}
          style={styles.topBarButton}
        >
          <Bell color="#ffffff" size={22} strokeWidth={2} />
          {unreadCount > 0 ? (
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationBadgeText}>
                {unreadCount > 99 ? "99+" : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {isOpen ? (
        <View style={styles.overlay}>
          <Pressable
            accessibilityLabel="Fermer le menu de navigation"
            onPress={closeDrawer}
            style={styles.backdrop}
          />
          <Animated.View
            style={[
              styles.panel,
              {
                paddingBottom: Math.max(insets.bottom, 20),
                paddingTop: insets.top + 20,
                transform: [{ translateX }],
              },
            ]}
          >
            <View style={styles.panelHeader}>
              <View style={styles.panelHeaderText}>
                <Text style={styles.eyebrow}>LA MARGE</Text>
                <Text style={styles.title}>Navigation</Text>
                {profil?.nom ? (
                  <Text numberOfLines={1} style={styles.account}>
                    {profil.nom} · {profil.role_label}
                  </Text>
                ) : null}
              </View>
              <Pressable
                accessibilityLabel="Fermer le menu"
                accessibilityRole="button"
                hitSlop={10}
                onPress={closeDrawer}
                style={styles.closeButton}
              >
                <X color="#cbd5e1" size={22} />
              </Pressable>
            </View>

            <View style={styles.menuList}>
              {menuItems
                .filter((item) => item.visible(droits))
                .map(({ description, href, Icon, label }) => {
                const isActive = pathname.startsWith(href);

                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    key={href}
                    onPress={() => {
                      closeDrawer();
                      router.replace(href);
                    }}
                    style={[styles.menuItem, isActive && styles.menuItemActive]}
                  >
                    <Icon
                      color={isActive ? "#93c5fd" : "#94a3b8"}
                      size={22}
                      strokeWidth={2}
                    />
                    <View style={styles.menuItemText}>
                      <Text
                        style={[
                          styles.menuLabel,
                          isActive && styles.menuLabelActive,
                        ]}
                      >
                        {label}
                      </Text>
                      <Text style={styles.menuDescription}>{description}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  account: {
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 4,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(2, 6, 23, 0.62)",
  },
  closeButton: {
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  eyebrow: {
    color: "#60a5fa",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  brand: {
    color: "#f8fafc",
    fontSize: 15,
    fontWeight: "800",
    // Le titre couvre toute la barre : il laisse passer les touchers vers les boutons menu et notifications.
    pointerEvents: "none",
    position: "absolute",
    textAlign: "center",
    width: "100%",
  },
  topBar: {
    alignItems: "center",
    backgroundColor: "#020617",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    position: "relative",
    zIndex: 20,
  },
  topBarButton: {
    alignItems: "center",
    backgroundColor: "#0f172a",
    borderColor: "#334155",
    borderRadius: 20,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  menuDescription: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 3,
  },
  notificationBadge: {
    alignItems: "center",
    backgroundColor: "#ef4444",
    borderColor: "#020617",
    borderRadius: 9,
    borderWidth: 1.5,
    height: 18,
    justifyContent: "center",
    minWidth: 18,
    paddingHorizontal: 3,
    position: "absolute",
    right: -4,
    top: -4,
  },
  notificationBadgeText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13,
  },
  menuItem: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    gap: 14,
    minHeight: 68,
    paddingHorizontal: 14,
  },
  menuItemActive: {
    backgroundColor: "#1e3a5f",
  },
  menuItemText: {
    flex: 1,
  },
  menuLabel: {
    color: "#e2e8f0",
    fontSize: 15,
    fontWeight: "600",
  },
  menuLabelActive: {
    color: "#bfdbfe",
  },
  menuList: {
    gap: 5,
    marginTop: 28,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    elevation: 30,
    zIndex: 30,
  },
  panel: {
    backgroundColor: "#0f172a",
    borderRightColor: "#334155",
    borderRightWidth: 1,
    bottom: 0,
    left: 0,
    maxWidth: 320,
    paddingHorizontal: 20,
    position: "absolute",
    top: 0,
    width: "82%",
  },
  panelHeaderText: {
    flex: 1,
    paddingRight: 12,
  },
  panelHeader: {
    alignItems: "center",
    borderBottomColor: "#1e293b",
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 22,
  },
  title: {
    color: "#f8fafc",
    fontSize: 23,
    fontWeight: "700",
    marginTop: 5,
  },
});

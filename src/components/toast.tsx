import axios from "axios";
import { CircleCheck, Info, TriangleAlert, X } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Toast, { type ToastConfig } from "react-native-toast-message";

type ToastVariant = "success" | "info" | "error" | "warning";

type ToastBannerProps = {
  hide: () => void;
  text1?: string;
  text2?: string;
  variant: ToastVariant;
};

const variants = {
  success: { color: "#46c900", Icon: CircleCheck },
  info: { color: "#3973f6", Icon: Info },
  error: { color: "#ed1717", Icon: TriangleAlert },
  warning: { color: "#f59e0b", Icon: TriangleAlert },
} as const;

function ToastBanner({ hide, text1, text2, variant }: ToastBannerProps) {
  const { color, Icon } = variants[variant];

  return (
    <View style={[styles.banner, { backgroundColor: color }]}>
      <View style={styles.iconCircle}>
        <Icon color={color} size={24} strokeWidth={3} />
      </View>
      <View style={styles.content}>
        <Text numberOfLines={1} style={styles.title}>
          {text1}
        </Text>
        {text2 ? (
          <Text numberOfLines={2} style={styles.message}>
            {text2}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityLabel="Fermer la notification"
        accessibilityRole="button"
        hitSlop={12}
        onPress={hide}
        style={styles.closeButton}
      >
        <X color="#ffffff" size={30} strokeWidth={1.5} />
      </Pressable>
    </View>
  );
}

const toastConfig: ToastConfig = {
  success: (props) => <ToastBanner {...props} variant="success" />,
  info: (props) => <ToastBanner {...props} variant="info" />,
  error: (props) => <ToastBanner {...props} variant="error" />,
  warning: (props) => <ToastBanner {...props} variant="warning" />,
};

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFill,
    elevation: 10000,
    zIndex: 10000,
  },
  banner: {
    alignItems: "center",
    borderRadius: 16,
    elevation: 6,
    flexDirection: "row",
    minHeight: 88,
    paddingHorizontal: 22,
    paddingVertical: 16,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    width: "90%",
  },
  closeButton: { marginLeft: 12, padding: 2 },
  content: { flex: 1, marginLeft: 18 },
  iconCircle: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 24,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  message: { color: "rgba(255,255,255,0.88)", fontSize: 13, marginTop: 3 },
  title: { color: "#ffffff", fontSize: 18, fontWeight: "700" },
});

export function ToastHost() {
  return (
    <View pointerEvents="box-none" style={styles.host}>
      <Toast
        config={toastConfig}
        position="top"
        topOffset={56}
        visibilityTime={3500}
      />
    </View>
  );
}

type ToastOptions = { title: string; message?: string };

function show(type: ToastVariant, options: ToastOptions) {
  Toast.show({
    type,
    text1: options.title,
    text2: options.message,
    position: "top",
  });
}

export const appToast = {
  success: (options: ToastOptions) => show("success", options),
  error: (options: ToastOptions) => show("error", options),
  info: (options: ToastOptions) => show("info", options),
  warning: (options: ToastOptions) => show("warning", options),
};

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  if (isOfflineApiError(error)) {
    return "Vous êtes hors ligne. Vérifiez votre connexion Internet.";
  }

  const data = error.response?.data;
  if (typeof data === "string") {
    return data;
  }
  if (data && typeof data === "object") {
    const payload = data as Record<string, unknown>;
    const detail = payload.detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }

    const validationMessages = Object.entries(payload).flatMap(
      ([field, value]) => {
        const messages = Array.isArray(value) ? value : [value];
        return messages
          .filter(
            (message): message is string =>
              typeof message === "string" && Boolean(message.trim()),
          )
          .map((message) =>
            field === "non_field_errors"
              ? message
              : `${field}: ${message}`,
          );
      },
    );
    if (validationMessages.length > 0) {
      return validationMessages.join("\n");
    }
  }

  return fallback;
}

export function isOfflineApiError(error: unknown) {
  return (
    axios.isAxiosError(error) &&
    !error.response &&
    (error.code === "ERR_NETWORK" ||
      error.code === "ERR_INTERNET_DISCONNECTED" ||
      Boolean(error.request))
  );
}

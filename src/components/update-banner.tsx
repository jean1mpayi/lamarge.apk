/**
 * Mises à jour sans réinstaller l'APK (EAS Update, README « Mises à jour »).
 *
 * Au lancement, l'app télécharge en arrière-plan la dernière version publiée sur son canal ; elle s'appliquerait
 * seulement au lancement suivant. Ce bandeau propose de redémarrer dès qu'elle est prête, et l'app vérifie aussi au
 * retour au premier plan (au plus une fois par demi-heure), car on ferme rarement une app sur Android.
 * Rien en développement, ni dans un build sans mises à jour. Sur le web, c'est update-banner.web.tsx qui est
 * chargé, sans expo-updates.
 */
import * as Updates from "expo-updates";
import { useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const DELAI_ENTRE_VERIFICATIONS = 30 * 60 * 1000;

export function UpdateBanner() {
  if (__DEV__ || !Updates.isEnabled) return null;
  return <UpdateBannerNative />;
}

function UpdateBannerNative() {
  const { isUpdatePending } = Updates.useUpdates();
  const insets = useSafeAreaInsets();
  const derniereVerification = useRef(0);
  const [isHidden, setIsHidden] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);

  useEffect(() => {
    // L'app vient de vérifier en se lançant (comportement par défaut d'expo-updates).
    derniereVerification.current = Date.now();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      if (Date.now() - derniereVerification.current < DELAI_ENTRE_VERIFICATIONS) return;
      derniereVerification.current = Date.now();
      void (async () => {
        try {
          const result = await Updates.checkForUpdateAsync();
          if (result.isAvailable) await Updates.fetchUpdateAsync();
        } catch {
          // Pas de réseau, ou serveur des mises à jour injoignable : nouvel essai au prochain retour.
        }
      })();
    });
    return () => subscription.remove();
  }, []);

  if (!isUpdatePending || isHidden) return null;

  const restart = async () => {
    setIsRestarting(true);
    try {
      await Updates.reloadAsync();
    } catch {
      // Redémarrage refusé : la nouvelle version s'appliquera au prochain lancement.
      setIsRestarting(false);
      setIsHidden(true);
    }
  };

  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-3 rounded-2xl border border-blue-500/40 bg-slate-900 p-4"
      style={[styles.banner, { top: insets.top + 8 }]}
    >
      <View className="flex-1">
        <Text className="font-semibold text-white">Nouvelle version prête</Text>
        <Text className="mt-1 text-sm text-slate-400">
          Redémarrez l’app pour l’utiliser.
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        className="min-h-11 justify-center rounded-xl px-3"
        onPress={() => setIsHidden(true)}
      >
        <Text className="font-semibold text-slate-300">Plus tard</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        className="min-h-11 justify-center rounded-xl bg-blue-600 px-4 active:bg-blue-700"
        disabled={isRestarting}
        onPress={() => void restart()}
      >
        <Text className="font-semibold text-white">
          {isRestarting ? "…" : "Redémarrer"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 50,
    elevation: 8,
  },
});

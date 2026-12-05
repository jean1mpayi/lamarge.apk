/**
 * Fenêtre du code PIN des soldes (accueil). Le code est vérifié par le serveur (variable d'environnement
 * SOLDES_PIN, src/home.ts `verifyBalancePin`), qui renvoie alors les soldes à jour. Quand le téléphone a une
 * empreinte (ou Face ID), la fenêtre propose de s'en servir la prochaine fois (src/use-soldes-proteges.ts).
 */
import { isAxiosError } from "axios";
import { useState } from "react";
import { ActivityIndicator, Modal, Switch, Text, TextInput, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

import { PressableScale } from "@/components/pressable-scale";
import { getApiErrorMessage } from "@/components/toast";
import { type HomeCompte, verifyBalancePin } from "@/home";
import type { Biometrie } from "@/soldes-biometrie";

type Props = {
  visible: boolean;
  /** Raison de la demande du code (empreinte refusée, code changé…), affichée sous le titre. */
  notice?: string | null;
  /** Méthode à proposer pour la prochaine fois, ou null. */
  biometrieProposee?: Biometrie | null;
  onClose: () => void;
  onVerified: (comptes: HomeCompte[], code: string, memoriser: boolean) => void;
};

export function BalancePinModal({
  visible,
  notice = null,
  biometrieProposee = null,
  onClose,
  onVerified,
}: Props) {
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [memoriser, setMemoriser] = useState(false);

  const reset = () => {
    setPinInput("");
    setPinError(null);
    setMemoriser(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const confirm = async () => {
    if (isVerifying) return;
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError("Saisissez les 4 chiffres du code.");
      return;
    }
    setIsVerifying(true);
    setPinError(null);
    try {
      const comptes = await verifyBalancePin(pinInput);
      const choix = biometrieProposee !== null && memoriser;
      reset();
      onVerified(comptes, pinInput, choix);
    } catch (error) {
      setPinInput("");
      setPinError(
        isAxiosError(error) && error.response?.status === 429
          ? "Trop d’essais. Réessayez dans une minute."
          : getApiErrorMessage(error, "Vérification impossible. Réessayez."),
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Modal animationType="fade" onRequestClose={close} transparent visible={visible}>
      {/* Le contenu remonte au-dessus du clavier (y compris dans une Modal sur Android). */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View className="flex-1 items-center justify-center bg-black/70 px-6">
          <View className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-6">
            <Text className="text-xl font-bold text-white">Vérifier le code PIN</Text>
            <Text className="mt-2 leading-6 text-slate-400">
              Saisissez votre code à 4 chiffres pour afficher les soldes.
            </Text>
            {notice ? (
              <Text className="mt-3 leading-5 text-amber-200">{notice}</Text>
            ) : null}
            <TextInput
              accessibilityLabel="Code PIN à quatre chiffres"
              autoComplete="off"
              autoFocus
              className="mt-5 rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-center text-2xl font-bold tracking-[12px] text-white"
              editable={!isVerifying}
              keyboardType="number-pad"
              maxLength={4}
              onChangeText={(value) => {
                setPinInput(value.replace(/\D/g, ""));
                setPinError(null);
              }}
              onSubmitEditing={() => void confirm()}
              placeholder="••••"
              placeholderTextColor="#64748b"
              secureTextEntry
              value={pinInput}
            />
            {pinError ? (
              <Text accessibilityRole="alert" className="mt-3 text-center text-sm text-rose-300">
                {pinError}
              </Text>
            ) : null}
            {biometrieProposee ? (
              <View className="mt-4 flex-row items-center justify-between gap-3">
                <Text className="flex-1 leading-5 text-slate-300">
                  Utiliser {biometrieProposee.nom} la prochaine fois
                </Text>
                <Switch
                  accessibilityLabel={`Utiliser ${biometrieProposee.nom} la prochaine fois`}
                  disabled={isVerifying}
                  onValueChange={setMemoriser}
                  thumbColor="#ffffff"
                  trackColor={{ false: "#475569", true: "#2563eb" }}
                  value={memoriser}
                />
              </View>
            ) : null}
            <View className="mt-5 flex-row gap-3">
              <PressableScale
                accessibilityRole="button"
                className="min-h-12 items-center justify-center rounded-xl bg-slate-800 px-4"
                onPress={close}
                wrapperStyle={{ flex: 1 }}
              >
                <Text className="font-semibold text-slate-200">Annuler</Text>
              </PressableScale>
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ busy: isVerifying, disabled: isVerifying }}
                className="min-h-12 items-center justify-center rounded-xl bg-blue-600 px-4"
                disabled={isVerifying}
                onPress={() => void confirm()}
                wrapperStyle={{ flex: 1 }}
              >
                {isVerifying ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text className="font-semibold text-white">Valider</Text>
                )}
              </PressableScale>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

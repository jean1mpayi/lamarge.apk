/** Carte « Soldes des comptes » de l'accueil, soldes masqués tant que le code n'a pas été vérifié. */
import { router } from "expo-router";
import { ChevronRight, Eye, EyeOff } from "lucide-react-native";
import { ActivityIndicator, Text, View } from "react-native";

import { tabular } from "@/components/home-ui";
import { PressableScale } from "@/components/pressable-scale";
import { formatMoney } from "@/format";
import type { HomeCompte } from "@/home";

type Props = {
  comptes: HomeCompte[] | null;
  isVisible: boolean;
  /** Vérification en cours (empreinte, serveur). */
  isBusy?: boolean;
  onToggle: () => void;
  showTransactionsLink: boolean;
};

export function BalancesCard({
  comptes,
  isVisible,
  isBusy = false,
  onToggle,
  showTransactionsLink,
}: Props) {
  return (
    <View className="rounded-[28px] bg-blue-600 p-5">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-semibold uppercase tracking-widest text-blue-100">
          Soldes des comptes
        </Text>
        <PressableScale
          accessibilityLabel={isVisible ? "Masquer les soldes" : "Afficher les soldes"}
          accessibilityRole="button"
          accessibilityState={{ busy: isBusy }}
          className="h-11 w-11 items-center justify-center rounded-full bg-white/15"
          disabled={isBusy}
          hitSlop={6}
          onPress={onToggle}
        >
          {isBusy ? (
            <ActivityIndicator color="#ffffff" />
          ) : isVisible ? (
            <EyeOff color="#ffffff" size={20} />
          ) : (
            <Eye color="#ffffff" size={20} />
          )}
        </PressableScale>
      </View>

      {comptes && comptes.length > 0 ? (
        comptes.map((compte, index) => (
          <View
            accessible
            accessibilityLabel={
              isVisible
                ? `${compte.devise_label} : ${formatMoney(compte.solde)} ${compte.devise}`
                : `${compte.devise_label} : solde masqué`
            }
            className={index > 0 ? "mt-4 border-t border-white/15 pt-4" : "mt-3"}
            key={compte.devise}
          >
            <Text className="text-sm font-medium text-blue-100">{compte.devise_label}</Text>
            <View className="mt-1 flex-row items-baseline gap-2">
              <Text
                adjustsFontSizeToFit
                className="shrink text-[32px] font-extrabold tracking-tight text-white"
                numberOfLines={1}
                style={tabular}
              >
                {isVisible ? formatMoney(compte.solde) : "••••••"}
              </Text>
              <Text className="text-base font-bold text-blue-100">{compte.devise}</Text>
            </View>
          </View>
        ))
      ) : (
        <Text className="mt-3 leading-6 text-blue-50">
          {comptes === null
            ? "Soldes indisponibles pour le moment. Tirez vers le bas pour réessayer."
            : "Aucun compte."}
        </Text>
      )}

      {showTransactionsLink ? (
        <PressableScale
          accessibilityRole="button"
          className="mt-5 min-h-12 flex-row items-center justify-between rounded-2xl bg-white/10 px-4"
          onPress={() => router.push("/transaction")}
        >
          <Text className="font-semibold text-white">Historique des transactions</Text>
          <ChevronRight color="#ffffff" size={18} />
        </PressableScale>
      ) : null}
    </View>
  );
}

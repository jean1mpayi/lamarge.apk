/** Bandeau « Hors ligne » au-dessus de données gardées sur le téléphone (src/cache-reservations.ts). */
import { WifiOff } from "lucide-react-native";
import { Text, View } from "react-native";

import { depuis } from "@/hors-ligne";

type Props = {
  /** Date d'enregistrement de la copie affichée (ISO). */
  savedAt: string;
  /** Ce qui est affiché, accordé : « liste enregistrée », « calendrier enregistré »… */
  libelle: string;
};

export function OfflineBanner({ savedAt, libelle }: Props) {
  return (
    <View
      accessibilityRole="alert"
      className="flex-row items-center gap-3 rounded-2xl bg-amber-400/10 px-4 py-3"
    >
      <WifiOff color="#fcd34d" size={18} />
      <Text className="flex-1 text-sm leading-5 text-amber-100">
        Hors ligne : {libelle} {depuis(savedAt, new Date())}.
      </Text>
    </View>
  );
}

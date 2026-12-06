/**
 * Carte d'une réservation dans la liste (src/app/(tabs)/reservation.tsx). Sans le droit de voir les finances (rôle
 * Production), ni pack ni montant : le serveur ne les envoie d'ailleurs pas.
 */
import { Pressable, Text, View } from "react-native";

import type { ChoiceOption } from "@/choices";
import { packLabel } from "@/packs";
import { getInitials, type ReservationListItem } from "@/reservation-list";
import { reservationTypeLabel } from "@/reservation-types";
import { statutLabel } from "@/statuts-reservation";

/** Couleurs de la pastille de statut. */
const statusColors: Record<string, { background: string; text: string }> = {
  payé: { background: "bg-emerald-400/15", text: "text-emerald-300" },
  a_tourner: { background: "bg-amber-400/15", text: "text-amber-300" },
  a_monter: { background: "bg-violet-400/15", text: "text-violet-300" },
  a_valider: { background: "bg-sky-400/15", text: "text-sky-300" },
  a_publier: { background: "bg-orange-400/15", text: "text-orange-300" },
  publié: { background: "bg-emerald-400/15", text: "text-emerald-300" },
  annulé: { background: "bg-rose-400/15", text: "text-rose-300" },
};
const unknownStatusColors = { background: "bg-slate-700", text: "text-slate-200" };

type Props = {
  reservation: ReservationListItem;
  canSeeFinances: boolean;
  packs: ChoiceOption[];
  typeOptions: ChoiceOption[];
  onPress: () => void;
};

export function ReservationCard({
  reservation,
  canSeeFinances,
  packs,
  typeOptions,
  onPress,
}: Props) {
  const colors = statusColors[reservation.status] ?? unknownStatusColors;
  const typeLabel = reservationTypeLabel(reservation.reservation_type, typeOptions);

  return (
    <Pressable
      accessibilityRole="button"
      className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-lg shadow-black/20"
      onPress={onPress}
    >
      <View className="flex-row items-start gap-3 p-5 pb-4">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/20">
          <Text className="text-base font-bold text-blue-300">
            {getInitials(reservation.name)}
          </Text>
        </View>
        <View className="flex-1">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-lg font-bold text-white" numberOfLines={1}>
                {reservation.name}
              </Text>
              <Text className="mt-1 text-sm text-slate-400" numberOfLines={1}>
                {reservation.domain}
              </Text>
              {typeLabel ? (
                <View className="mt-2 self-start rounded-full bg-slate-800 px-2.5 py-1">
                  <Text className="text-xs font-semibold text-slate-200">
                    {typeLabel}
                  </Text>
                </View>
              ) : null}
            </View>
            <View className={`rounded-full px-3 py-1 ${colors.background}`}>
              <Text className={`text-xs font-bold ${colors.text}`}>
                {statutLabel(reservation.status)}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View className="mx-5 h-px bg-slate-800" />

      <View className="gap-3 p-5">
        <View className="flex-row gap-3">
          <View className="flex-1 rounded-2xl bg-slate-800/80 p-3">
            <Text className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Tournage
            </Text>
            <Text className="mt-1 font-semibold text-slate-100">
              {reservation.date_of_shooting}
            </Text>
            <Text className="mt-1 text-sm text-slate-400">
              à {reservation.time}
            </Text>
          </View>
          <View className="flex-1 rounded-2xl bg-slate-800/80 p-3">
            <Text className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Publication
            </Text>
            <Text className="mt-1 font-semibold text-slate-100">
              {reservation.date_of_publication}
            </Text>
            {canSeeFinances && reservation.pack ? (
              <Text className="mt-1 text-sm text-slate-400">
                {packLabel(packs, reservation.pack)}
              </Text>
            ) : null}
          </View>
        </View>

        <View className="flex-row items-center justify-between rounded-2xl bg-slate-800/50 px-4 py-3">
          {canSeeFinances ? (
            <View>
              <Text className="text-xs uppercase tracking-wide text-slate-500">
                Paiement
              </Text>
              <Text className="mt-1 font-semibold text-slate-100">
                {reservation.amount} {reservation.devise}
              </Text>
            </View>
          ) : (
            <View />
          )}
          <View className="items-end">
            <Text className="text-xs uppercase tracking-wide text-slate-500">
              Contact
            </Text>
            <Text className="mt-1 text-sm font-medium text-slate-200">
              {reservation.phone_number}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

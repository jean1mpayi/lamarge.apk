/**
 * Fenêtre « Filtres et tri » de la liste des réservations (src/app/(tabs)/reservation.tsx). Les choix restent en brouillon
 * jusqu'à « Appliquer » ; l'écran la recrée à chaque ouverture (`key`) pour repartir des filtres en cours. Sans le
 * droit de voir les finances, ni filtre ni tri par pack. Par défaut : le mois du calendrier, statuts « En cours »
 * (sans publiés ni annulés, src/reservation-list.ts).
 */
import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";

import type { ChoiceOption } from "@/choices";
import {
  formatDate,
  initialFilters,
  periodOptions,
  type ReservationFilters,
  sortOptionsFor,
  statusFilterOptions,
} from "@/reservation-list";

type Props = {
  visible: boolean;
  filters: ReservationFilters;
  canSeeFinances: boolean;
  typeOptions: ChoiceOption[];
  packOptions: ChoiceOption[];
  onApply: (filters: ReservationFilters) => void;
  onClose: () => void;
};

function OptionChips({
  options,
  selected,
  onSelect,
  allKey,
}: {
  options: ChoiceOption[];
  selected: string;
  onSelect: (value: string) => void;
  allKey: string;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((option) => {
        const isSelected = selected === option.value;
        return (
          <Pressable
            key={option.value || allKey}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            className={`rounded-xl border px-3 py-3 ${
              isSelected
                ? "border-blue-400 bg-blue-500/20"
                : "border-slate-700 bg-slate-800"
            }`}
            onPress={() => onSelect(option.value)}
          >
            <Text className="text-sm text-slate-100">{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ReservationFiltersModal({
  visible,
  filters,
  canSeeFinances,
  typeOptions,
  packOptions,
  onApply,
  onClose,
}: Props) {
  const [draft, setDraft] = useState<ReservationFilters>(filters);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const sortOptions = sortOptionsFor(canSeeFinances);

  const update = (changes: Partial<ReservationFilters>) =>
    setDraft((current) => ({ ...current, ...changes }));

  const handleDateChange = (
    _event: DateTimePickerChangeEvent,
    selectedDate: Date,
  ) => update({ shootingDate: selectedDate });

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View className="flex-1 justify-end bg-black/60">
        <Pressable className="absolute inset-0" onPress={onClose} />
        <View className="max-h-[85%] rounded-t-3xl bg-slate-900 px-5 pb-8 pt-6">
          <ScrollView showsVerticalScrollIndicator={false}>
            <View className="gap-6">
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-2xl font-bold text-white">
                    Filtres et tri
                  </Text>
                  <Text className="mt-1 text-slate-400">
                    Personnalisez votre planning.
                  </Text>
                </View>
                <Pressable accessibilityRole="button" onPress={onClose}>
                  <Text className="font-semibold text-slate-300">Fermer</Text>
                </Pressable>
              </View>

              <View className="gap-3">
                <Text className="text-sm font-bold text-slate-200">Catégorie</Text>
                <OptionChips
                  allKey="all-types"
                  onSelect={(value) => update({ reservationType: value })}
                  options={typeOptions}
                  selected={draft.reservationType}
                />
              </View>

              {canSeeFinances ? (
                <View className="gap-3">
                  <Text className="text-sm font-bold text-slate-200">Pack</Text>
                  <OptionChips
                    allKey="all-packs"
                    onSelect={(value) => update({ category: value })}
                    options={packOptions}
                    selected={draft.category}
                  />
                </View>
              ) : null}

              <View className="gap-3">
                <Text className="text-sm font-bold text-slate-200">Statut</Text>
                <Text className="-mt-1 text-xs leading-4 text-slate-400">
                  « En cours » masque les tournages publiés et annulés.
                </Text>
                <OptionChips
                  allKey="en-cours"
                  onSelect={(value) => update({ status: value })}
                  options={statusFilterOptions}
                  selected={draft.status}
                />
              </View>

              <View className="gap-3">
                <Text className="text-sm font-bold text-slate-200">Période</Text>
                <OptionChips
                  allKey="mois"
                  onSelect={(value) =>
                    update({ period: value === "toutes" ? "toutes" : "mois" })
                  }
                  options={periodOptions}
                  selected={draft.period}
                />
              </View>

              <View className="gap-3">
                <Text className="text-sm font-bold text-slate-200">
                  Date de tournage
                </Text>
                <View className="flex-row gap-3">
                  <Pressable
                    accessibilityRole="button"
                    className="flex-1 rounded-xl bg-slate-800 px-4 py-4"
                    onPress={() => setIsDatePickerOpen(true)}
                  >
                    <Text className="text-slate-100">
                      {draft.shootingDate
                        ? formatDate(draft.shootingDate)
                        : "Choisir un jour précis"}
                    </Text>
                  </Pressable>
                  {draft.shootingDate ? (
                    <Pressable
                      accessibilityRole="button"
                      className="items-center justify-center rounded-xl bg-slate-800 px-4"
                      onPress={() => update({ shootingDate: null })}
                    >
                      <Text className="font-semibold text-slate-300">Effacer</Text>
                    </Pressable>
                  ) : null}
                </View>
                {isDatePickerOpen ? (
                  <View className="rounded-xl bg-slate-800 p-2">
                    <DateTimePicker
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onDismiss={() => setIsDatePickerOpen(false)}
                      onValueChange={handleDateChange}
                      value={draft.shootingDate ?? new Date()}
                    />
                    {Platform.OS === "ios" ? (
                      <Pressable
                        className="items-center py-2"
                        onPress={() => setIsDatePickerOpen(false)}
                      >
                        <Text className="font-semibold text-blue-400">Terminer</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>

              <View className="gap-3">
                <Text className="text-sm font-bold text-slate-200">Trier par</Text>
                <View className="gap-2">
                  {sortOptions.map((option) => {
                    const isSelected = draft.ordering === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        className={`flex-row items-center justify-between rounded-xl border px-4 py-4 ${
                          isSelected
                            ? "border-blue-400 bg-blue-500/20"
                            : "border-slate-700 bg-slate-800"
                        }`}
                        onPress={() => update({ ordering: option.value })}
                      >
                        <Text className="text-slate-100">{option.label}</Text>
                        {isSelected ? (
                          <Text className="font-bold text-blue-300">✓</Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View className="flex-row gap-3 pb-2">
                <Pressable
                  accessibilityRole="button"
                  className="items-center justify-center rounded-xl border border-slate-700 px-4 py-4"
                  onPress={() => setDraft({ ...initialFilters })}
                >
                  <Text className="font-semibold text-slate-300">Réinitialiser</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  className="flex-1 items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
                  onPress={() => onApply({ ...draft })}
                >
                  <Text className="font-bold text-white">Appliquer</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

import { Check, ChevronDown, Search, X } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Modal, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { flagEmoji, useCountries, type Country } from "@/phone";

type PhoneNumberInputProps = {
  country: Country;
  national: string;
  onChangeCountry: (country: Country) => void;
  onChangeNational: (value: string) => void;
  editable?: boolean;
};

/** « Égypte » et « egypte » se retrouvent ; l'indicatif aussi (« 243 », « +243 »). */
function searchKey(value: string) {
  try {
    return value
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  } catch {
    return value.toLowerCase();
  }
}

function matches(country: Country, query: string) {
  const key = searchKey(query.trim());
  if (!key) return true;
  const digits = key.replace(/\D/g, "");
  return (
    searchKey(country.name).includes(key) ||
    country.code.toLowerCase() === key ||
    (digits.length > 0 && country.dialCode.replace(/\D/g, "").startsWith(digits))
  );
}

/** Indicatif du pays (drapeau + « +243 », liste avec recherche) et numéro national. */
export function PhoneNumberInput({
  country,
  national,
  onChangeCountry,
  onChangeNational,
  editable = true,
}: PhoneNumberInputProps) {
  const countries = useCountries();
  const insets = useSafeAreaInsets();
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [query, setQuery] = useState("");

  const closePicker = () => {
    setIsPickerOpen(false);
    setQuery("");
  };

  const visibleCountries = countries.filter((item) => matches(item, query));

  return (
    <>
      <View>
        <Text className="mb-1 text-xs text-slate-400">Numéro de téléphone</Text>
        <View className="flex-row gap-2">
          <Pressable
            accessibilityHint="Ouvre la liste des pays"
            accessibilityLabel={`Indicatif ${country.dialCode}, ${country.name}`}
            accessibilityRole="button"
            className="min-h-12 flex-row items-center gap-2 rounded-xl bg-slate-800 px-3 active:bg-slate-700"
            disabled={!editable}
            onPress={() => setIsPickerOpen(true)}
          >
            <Text className="text-xl">{flagEmoji(country.code)}</Text>
            <Text className="font-semibold text-white">{country.dialCode}</Text>
            <ChevronDown color="#94a3b8" size={16} />
          </Pressable>
          <TextInput
            accessibilityLabel="Numéro de téléphone, sans l’indicatif"
            autoComplete="tel"
            className="min-h-12 flex-1 rounded-xl bg-slate-800 px-4 py-3 text-white"
            editable={editable}
            keyboardType="phone-pad"
            onChangeText={onChangeNational}
            placeholder="814 343 139"
            placeholderTextColor="#94a3b8"
            textContentType="telephoneNumber"
            value={national}
          />
        </View>
      </View>

      <Modal
        animationType="slide"
        onRequestClose={closePicker}
        visible={isPickerOpen}
      >
        <View
          className="flex-1 bg-slate-950 px-5"
          style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom }}
        >
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-2xl font-bold text-white">Choisir un pays</Text>
            <Pressable
              accessibilityLabel="Fermer la liste des pays"
              accessibilityRole="button"
              className="h-11 w-11 items-center justify-center rounded-full bg-slate-800 active:bg-slate-700"
              onPress={closePicker}
            >
              <X color="#ffffff" size={20} />
            </Pressable>
          </View>

          <View className="mb-3 flex-row items-center gap-2 rounded-xl bg-slate-800 px-4">
            <Search color="#94a3b8" size={18} />
            <TextInput
              accessibilityLabel="Rechercher un pays ou un indicatif"
              autoCorrect={false}
              className="min-h-12 flex-1 text-white"
              onChangeText={setQuery}
              placeholder="Pays ou indicatif"
              placeholderTextColor="#94a3b8"
              value={query}
            />
          </View>

          <FlatList
            data={visibleCountries}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item.code}
            ListEmptyComponent={
              <Text className="py-6 text-center text-slate-400">
                Aucun pays ne correspond à « {query} ».
              </Text>
            }
            renderItem={({ item }) => {
              const isSelected = item.code === country.code;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  className={`min-h-12 flex-row items-center gap-3 rounded-xl px-3 py-3 active:bg-slate-800 ${isSelected ? "bg-slate-800" : ""}`}
                  onPress={() => {
                    onChangeCountry(item);
                    closePicker();
                  }}
                >
                  <Text className="text-2xl">{flagEmoji(item.code)}</Text>
                  <Text className="flex-1 text-base text-white" numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text className="font-semibold text-slate-300">{item.dialCode}</Text>
                  {isSelected ? <Check color="#60a5fa" size={18} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </>
  );
}

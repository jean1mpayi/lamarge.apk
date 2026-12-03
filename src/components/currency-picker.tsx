import { Pressable, Text, View } from "react-native";

import type { CurrencyOption } from "@/currency";

type CurrencyPickerProps = {
  currencies: CurrencyOption[];
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
};

export function CurrencyPicker({
  currencies,
  value,
  onChange,
  disabled = false,
}: CurrencyPickerProps) {
  return (
    <View className="gap-2">
      <Text className="text-xs text-slate-400">Devise</Text>
      <View className="flex-row gap-3">
        {currencies.map((currency) => {
          const isSelected = value === currency.code;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              className={`flex-1 rounded-xl border px-4 py-3 ${
                isSelected
                  ? "border-blue-400 bg-blue-500/20"
                  : "border-slate-700 bg-slate-800"
              }`}
              disabled={disabled}
              key={currency.code}
              onPress={() => onChange(currency.code)}
            >
              <Text className="text-center font-semibold text-white">
                {currency.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Champs du formulaire de création d'un événement (src/app/create/Evenement.tsx). */
import type { ReactNode } from "react";
import { Pressable, Switch, Text, TextInput, type TextInputProps, View } from "react-native";

import { formatShortDate, formatTime } from "@/events";

export function FormSection({ children, title }: { children: ReactNode; title: string }) {
  return (
    <View className="gap-4 rounded-2xl border border-slate-800 p-4">
      <Text className="text-lg font-bold text-white">{title}</Text>
      {children}
    </View>
  );
}

export function Field({
  children,
  hint,
  label,
}: {
  children: ReactNode;
  hint?: string;
  label: string;
}) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-slate-300">{label}</Text>
      {children}
      {hint ? <Text className="text-xs text-slate-500">{hint}</Text> : null}
    </View>
  );
}

export function Input({ className, ...props }: TextInputProps & { className?: string }) {
  return (
    <TextInput
      className={`rounded-xl bg-slate-800 px-4 py-3 text-white ${className ?? ""}`}
      placeholderTextColor="#94a3b8"
      {...props}
    />
  );
}

export function Choices<T extends string>({
  disabled,
  onChange,
  options,
  value,
}: {
  disabled: boolean;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  value: T;
}) {
  return (
    <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            className={`min-h-11 justify-center rounded-full border px-4 ${isSelected ? "border-blue-500 bg-blue-600" : "border-slate-700 bg-slate-900"}`}
            disabled={disabled}
            key={option.value}
            onPress={() => onChange(option.value)}
          >
            <Text
              className={`text-sm font-semibold ${isSelected ? "text-white" : "text-slate-300"}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PickerButton({
  caption,
  disabled,
  onPress,
  value,
}: {
  caption: string;
  disabled: boolean;
  onPress: () => void;
  value: string;
}) {
  return (
    <Pressable
      accessibilityLabel={`${caption} : ${value}`}
      accessibilityRole="button"
      className="flex-1 rounded-xl bg-slate-800 px-4 py-3"
      disabled={disabled}
      onPress={onPress}
    >
      <Text className="text-xs text-slate-400">{caption}</Text>
      <Text className="mt-1 text-white">{value}</Text>
    </Pressable>
  );
}

export function DateTimeRow({
  disabled,
  label,
  onClear,
  onPress,
  value,
}: {
  disabled: boolean;
  label: string;
  onClear?: () => void;
  onPress: (mode: "date" | "time") => void;
  value: Date | null;
}) {
  return (
    <Field label={label}>
      <View className="flex-row gap-3">
        <PickerButton
          caption="Date"
          disabled={disabled}
          onPress={() => onPress("date")}
          value={value ? formatShortDate(value) : "Choisir"}
        />
        <PickerButton
          caption="Heure"
          disabled={disabled}
          onPress={() => onPress("time")}
          value={value ? formatTime(value) : "Choisir"}
        />
      </View>
      {onClear && value ? (
        <Pressable
          accessibilityLabel={`Retirer : ${label}`}
          accessibilityRole="button"
          className="self-start py-1"
          disabled={disabled}
          onPress={onClear}
        >
          <Text className="text-sm font-medium text-rose-300">Retirer</Text>
        </Pressable>
      ) : null}
    </Field>
  );
}

export function ToggleRow({
  description,
  disabled,
  label,
  onValueChange,
  value,
}: {
  description?: string;
  disabled: boolean;
  label: string;
  onValueChange: (value: boolean) => void;
  value: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <View className="flex-1">
        <Text className="font-medium text-white">{label}</Text>
        {description ? (
          <Text className="mt-0.5 text-xs text-slate-400">{description}</Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        disabled={disabled}
        onValueChange={onValueChange}
        thumbColor="#ffffff"
        trackColor={{ false: "#334155", true: "#2563eb" }}
        value={value}
      />
    </View>
  );
}

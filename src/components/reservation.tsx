import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import api from "@/api";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { useAuth } from "@/context/auth-context";
import { usePacks } from "@/packs";

type ReservationInput = {
  name: string;
  domain: string;
  amount: string;
  pack: string;
  payment_method: string;
  phone_number: string;
  status: string;
};

type SelectField = "pack" | "status" | null;
type PickerField = "shooting" | "publication" | "time" | null;

const statusOptions = [
  { label: "Payé", value: "payé" },
  { label: "À tourner", value: "a_tourner" },
  { label: "À monter", value: "a_monter" },
  { label: "À valider", value: "a_valider" },
  { label: "À publier", value: "a_publier" },
  { label: "Publié", value: "publié" },
  { label: "Annulé", value: "annulé" },
];

const initialForm: ReservationInput = {
  name: "",
  domain: "",
  amount: "50",
  pack: "standard",
  payment_method: "",
  phone_number: "243 000 000 000",
  status: "a_tourner",
};

function formatDate(date: Date) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatTime(date: Date) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function selectedLabel(
  options: { label: string; value: string }[],
  value: string,
) {
  return options.find((option) => option.value === value)?.label ?? value;
}

export default function Reservation() {
  const { accessToken, isRestoringSession } = useAuth();
  const packOptions = usePacks();
  const [form, setForm] = useState<ReservationInput>(initialForm);
  const [shootingDate, setShootingDate] = useState<Date | null>(null);
  const [publicationDate, setPublicationDate] = useState<Date | null>(null);
  const [shootingTime, setShootingTime] = useState<Date | null>(null);
  const [activeSelect, setActiveSelect] = useState<SelectField>(null);
  const [activePicker, setActivePicker] = useState<PickerField>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: keyof ReservationInput, value: string) => {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  };

  const createReservation = async () => {
    if (
      Object.values(form).some((value) => !value.trim()) ||
      !shootingDate ||
      !publicationDate ||
      !shootingTime
    ) {
      const message = "Tous les champs sont obligatoires.";
      setError(message);
      appToast.warning({ title: "Formulaire incomplet", message });
      return;
    }

    setError(null);
    setSuccess(null);
    setIsSubmitting(true);

    try {
      await api.post(
        "reservations/",
        {
          ...form,
          date_of_shooting: formatDate(shootingDate),
          date_of_publication: formatDate(publicationDate),
          time: formatTime(shootingTime),
        },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setForm(initialForm);
      setShootingDate(null);
      setPublicationDate(null);
      setShootingTime(null);
      const message = "La réservation a été créée avec succès.";
      setSuccess(message);
      appToast.success({ title: "Réservation créée", message });
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "Impossible de créer la réservation. Vérifiez les informations saisies.",
      );
      setError(message);
      appToast.error({ title: "Création impossible", message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePickerValueChange = (
    event: DateTimePickerEvent,
    selectedValue?: Date,
  ) => {
    if (!activePicker) {
      return;
    }

    if (event.type === "dismissed") {
      setActivePicker(null);
      return;
    }

    if (!selectedValue) {
      return;
    }

    if (activePicker === "shooting") {
      setShootingDate(selectedValue);
    } else if (activePicker === "publication") {
      setPublicationDate(selectedValue);
    } else {
      setShootingTime(selectedValue);
    }

    if (Platform.OS === "android") {
      setActivePicker(null);
    }
  };

  if (isRestoringSession) return null;
  if (!accessToken) {
    return <Redirect href="/login" />;
  }

  const selectOptions = activeSelect === "pack" ? packOptions : statusOptions;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-slate-950"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerClassName="gap-4 px-6 py-16">
        <View className="mb-2 flex-row items-center justify-between">
          <View>
            <Text className="text-3xl font-bold text-white">
              Nouvelle réservation
            </Text>
            <Text className="mt-1 text-slate-300">
              Renseignez les informations ci-dessous.
            </Text>
          </View>
          <Pressable
            className="rounded-lg bg-slate-800 px-3 py-2"
            onPress={() => router.back()}
          >
            <Text className="font-medium text-white">Retour</Text>
          </Pressable>
        </View>

        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-3 text-white"
          editable={!isSubmitting}
          onChangeText={(value) => updateField("name", value)}
          placeholder="Nom"
          placeholderTextColor="#94a3b8"
          value={form.name}
        />
        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-3 text-white"
          autoCapitalize="none"
          editable={!isSubmitting}
          onChangeText={(value) => updateField("domain", value)}
          placeholder="Domaine"
          placeholderTextColor="#94a3b8"
          value={form.domain}
        />
        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-3 text-white"
          editable={!isSubmitting}
          keyboardType="decimal-pad"
          onChangeText={(value) => updateField("amount", value)}
          placeholder="Montant"
          placeholderTextColor="#94a3b8"
          value={form.amount}
        />

        <Pressable
          className="rounded-xl bg-slate-800 px-4 py-3"
          disabled={isSubmitting}
          onPress={() => setActiveSelect("pack")}
        >
          <Text className="text-xs text-slate-400">Pack</Text>
          <Text className="mt-1 text-white">
            {selectedLabel(packOptions, form.pack)}
          </Text>
        </Pressable>
        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-3 text-white"
          editable={!isSubmitting}
          onChangeText={(value) => updateField("payment_method", value)}
          placeholder="Méthode de paiement"
          placeholderTextColor="#94a3b8"
          value={form.payment_method}
        />
        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-3 text-white"
          editable={!isSubmitting}
          keyboardType="phone-pad"
          onChangeText={(value) => updateField("phone_number", value)}
          placeholder="Numéro de téléphone"
          placeholderTextColor="#94a3b8"
          value={form.phone_number}
        />

        <Pressable
          className="rounded-xl bg-slate-800 px-4 py-3"
          disabled={isSubmitting}
          onPress={() => setActivePicker("shooting")}
        >
          <Text className="text-xs text-slate-400">Date de tournage</Text>
          <Text className="mt-1 text-white">
            {shootingDate ? formatDate(shootingDate) : "Sélectionner une date"}
          </Text>
        </Pressable>
        <Pressable
          className="rounded-xl bg-slate-800 px-4 py-3"
          disabled={isSubmitting}
          onPress={() => setActivePicker("publication")}
        >
          <Text className="text-xs text-slate-400">Date de publication</Text>
          <Text className="mt-1 text-white">
            {publicationDate
              ? formatDate(publicationDate)
              : "Sélectionner une date"}
          </Text>
        </Pressable>
        <Pressable
          className="rounded-xl bg-slate-800 px-4 py-3"
          disabled={isSubmitting}
          onPress={() => setActivePicker("time")}
        >
          <Text className="text-xs text-slate-400">Heure</Text>
          <Text className="mt-1 text-white">
            {shootingTime ? formatTime(shootingTime) : "Sélectionner une heure"}
          </Text>
        </Pressable>

        <Pressable
          className="rounded-xl bg-slate-800 px-4 py-3"
          disabled={isSubmitting}
          onPress={() => setActiveSelect("status")}
        >
          <Text className="text-xs text-slate-400">Statut</Text>
          <Text className="mt-1 text-white">
            {selectedLabel(statusOptions, form.status)}
          </Text>
        </Pressable>

        {activePicker ? (
          <View className="rounded-xl bg-slate-800 p-2">
            <DateTimePicker
              display={Platform.OS === "ios" ? "spinner" : "default"}
              mode={activePicker === "time" ? "time" : "date"}
              onChange={handlePickerValueChange}
              onDismiss={() => setActivePicker(null)}
              value={
                activePicker === "shooting"
                  ? (shootingDate ?? new Date())
                  : activePicker === "publication"
                    ? (publicationDate ?? new Date())
                    : (shootingTime ?? new Date())
              }
            />
            {Platform.OS === "ios" ? (
              <Pressable
                className="items-center py-2"
                onPress={() => setActivePicker(null)}
              >
                <Text className="font-semibold text-blue-400">Terminer</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {error ? <Text className="text-red-400">{error}</Text> : null}
        {success ? <Text className="text-emerald-400">{success}</Text> : null}

        <Pressable
          className="items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
          disabled={isSubmitting}
          onPress={createReservation}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="font-semibold text-white">
              Créer la réservation
            </Text>
          )}
        </Pressable>
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => setActiveSelect(null)}
        transparent
        visible={activeSelect !== null}
      >
        <Pressable
          className="flex-1 justify-end bg-black/60"
          onPress={() => setActiveSelect(null)}
        >
          <Pressable
            className="gap-2 rounded-t-3xl bg-slate-900 p-6"
            onPress={() => undefined}
          >
            <Text className="mb-2 text-xl font-bold text-white">
              {activeSelect === "pack"
                ? "Choisir un pack"
                : "Choisir un statut"}
            </Text>
            {selectOptions.map((option) => (
              <Pressable
                key={option.value}
                className="rounded-xl bg-slate-800 px-4 py-4"
                onPress={() => {
                  updateField(activeSelect ?? "pack", option.value);
                  setActiveSelect(null);
                }}
              >
                <Text className="text-white">{option.label}</Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

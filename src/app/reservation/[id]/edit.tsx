import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from "@react-native-community/datetimepicker";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import api from "@/api";
import { FormScrollView } from "@/components/form-scroll-view";
import { PhoneNumberInput } from "@/components/phone-number-input";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { useAcces, useAuth } from "@/context/auth-context";
import { usePacks } from "@/packs";
import {
  composePhoneNumber,
  DEFAULT_COUNTRY,
  loadCountries,
  splitPhoneNumber,
  type Country,
} from "@/phone";
import { useReservationTypes } from "@/reservation-types";

type ReservationInput = {
  name: string;
  domain: string;
  reservation_type: string;
  amount: string;
  pack: string;
  payment_method: string;
  status: string;
};

type SelectField = "reservation_type" | "pack" | "status" | null;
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

function formatDate(date: Date) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatTime(date: Date) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function parseDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) {
    return new Date();
  }

  return new Date(year, month - 1, day);
}

function parseTime(value: string): Date {
  const [hours = 0, minutes = 0, seconds = 0] = value.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, seconds, 0);
  return date;
}

function selectedLabel(
  options: { label: string; value: string }[],
  value: string,
) {
  return options.find((option) => option.value === value)?.label ?? value;
}

export default function EditReservationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const reservationId = Array.isArray(id) ? id[0] : id;
  const { accessToken, isRestoringSession } = useAuth();
  const acces = useAcces((droits) => droits.reservations.modifier);
  const packOptions = usePacks();
  const typeOptions = useReservationTypes();

  const [form, setForm] = useState<ReservationInput | null>(null);
  const [phoneCountry, setPhoneCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [phoneNational, setPhoneNational] = useState("");
  const [shootingDate, setShootingDate] = useState<Date | null>(null);
  const [publicationDate, setPublicationDate] = useState<Date | null>(null);
  const [shootingTime, setShootingTime] = useState<Date | null>(null);
  const [activeSelect, setActiveSelect] = useState<SelectField>(null);
  const [activePicker, setActivePicker] = useState<PickerField>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const loadReservation = async () => {
      if (!accessToken || !reservationId) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await api.get<
          Omit<ReservationInput, "reservation_type"> & {
            reservation_type?: string | null;
            phone_number: string;
            date_of_shooting: string;
            date_of_publication: string;
            time: string;
          }
        >(`reservations/${reservationId}/`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        const reservationData = response.data;
        // Liste des pays pour retrouver l'indicatif (« +1 876… » = Jamaïque) ; la RDC si elle manque.
        const countries = await loadCountries().catch(() => [DEFAULT_COUNTRY]);
        const phone = splitPhoneNumber(reservationData.phone_number, countries);
        setPhoneCountry(phone.country);
        setPhoneNational(phone.national);
        setForm({
          name: reservationData.name,
          domain: reservationData.domain,
          // Les réservations créées avant l'ajout du type n'en ont pas.
          reservation_type: reservationData.reservation_type ?? "",
          amount: reservationData.amount,
          pack: reservationData.pack,
          payment_method: reservationData.payment_method,
          status: reservationData.status,
        });
        setShootingDate(parseDate(reservationData.date_of_shooting));
        setPublicationDate(parseDate(reservationData.date_of_publication));
        setShootingTime(parseTime(reservationData.time));
      } catch {
        setError("Impossible de charger la réservation à modifier.");
      } finally {
        setIsLoading(false);
      }
    };

    void loadReservation();
  }, [accessToken, reservationId]);

  const updateField = (field: keyof ReservationInput, value: string) => {
    setForm((currentForm) =>
      currentForm ? { ...currentForm, [field]: value } : currentForm,
    );
  };

  const handlePickerValueChange = (
    _event: DateTimePickerChangeEvent,
    selectedValue: Date,
  ) => {
    if (!activePicker) {
      return;
    }

    if (activePicker === "shooting") {
      setShootingDate(selectedValue);
    } else if (activePicker === "publication") {
      setPublicationDate(selectedValue);
    } else {
      setShootingTime(selectedValue);
    }
  };

  const saveReservation = async () => {
    if (!accessToken || !reservationId || !form) {
      return;
    }

    // Le type reste facultatif ici pour ne pas bloquer la modification d'une ancienne réservation.
    const { reservation_type: reservationType, ...requiredFields } = form;
    if (
      Object.values(requiredFields).some((value) => !value.trim()) ||
      !phoneNational.trim() ||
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
    setIsSubmitting(true);

    try {
      await api.patch(
        `reservations/${reservationId}/`,
        {
          ...requiredFields,
          phone_number: composePhoneNumber(phoneCountry, phoneNational),
          ...(reservationType ? { reservation_type: reservationType } : {}),
          date_of_shooting: formatDate(shootingDate),
          date_of_publication: formatDate(publicationDate),
          time: formatTime(shootingTime),
        },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );

      appToast.success({ title: "Réservation modifiée" });
      router.back();
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "La modification n’a pas pu être enregistrée.",
      );
      setError(message);
      appToast.error({ title: "Modification impossible", message });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isRestoringSession) return null;
  if (!accessToken) {
    return <Redirect href="/login" />;
  }
  // Écran de gestion : rien tant que les droits ne sont pas connus, puis retour à l'accueil sans le droit.
  if (acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator color="#60a5fa" size="large" />
      </View>
    );
  }

  if (!form) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950 px-6">
        <Text className="text-center text-slate-300">
          {error ?? "Réservation introuvable."}
        </Text>
        <Pressable
          className="mt-5 rounded-xl bg-slate-800 px-4 py-3"
          onPress={() => router.back()}
        >
          <Text className="font-semibold text-white">Retour</Text>
        </Pressable>
      </View>
    );
  }

  const selectOptions =
    activeSelect === "reservation_type"
      ? typeOptions
      : activeSelect === "pack"
        ? packOptions
        : statusOptions;
  const selectTitle =
    activeSelect === "reservation_type"
      ? "Choisir une catégorie"
      : activeSelect === "pack"
        ? "Choisir un pack"
        : "Choisir un statut";

  return (
    <View className="flex-1 bg-slate-950">
      <FormScrollView contentContainerClassName="gap-4 px-6 py-16">
        <View className="mb-2 flex-row items-center justify-between">
          <View>
            <Text className="text-3xl font-bold text-white">
              Modifier la réservation
            </Text>
            <Text className="mt-1 text-slate-300">
              Mettez à jour les informations ci-dessous.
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
        <Pressable
          accessibilityRole="button"
          className="rounded-xl bg-slate-800 px-4 py-3"
          disabled={isSubmitting}
          onPress={() => setActiveSelect("reservation_type")}
        >
          <Text className="text-xs text-slate-400">Catégorie</Text>
          <Text
            className={`mt-1 ${form.reservation_type ? "text-white" : "text-slate-400"}`}
          >
            {form.reservation_type
              ? selectedLabel(typeOptions, form.reservation_type)
              : "Sélectionner une catégorie"}
          </Text>
        </Pressable>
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
        <PhoneNumberInput
          country={phoneCountry}
          editable={!isSubmitting}
          national={phoneNational}
          onChangeCountry={setPhoneCountry}
          onChangeNational={setPhoneNational}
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
              onDismiss={() => setActivePicker(null)}
              onValueChange={handlePickerValueChange}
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

        <Pressable
          className="items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
          disabled={isSubmitting}
          onPress={saveReservation}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="font-semibold text-white">
              Enregistrer les modifications
            </Text>
          )}
        </Pressable>
      </FormScrollView>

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
            className="max-h-[80%] rounded-t-3xl bg-slate-900 p-6"
            onPress={() => undefined}
          >
            <Text className="mb-4 text-xl font-bold text-white">
              {selectTitle}
            </Text>
            <ScrollView contentContainerClassName="gap-2">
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
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

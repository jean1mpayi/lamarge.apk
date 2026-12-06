import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { isAxiosError } from "axios";
import {
  Redirect,
  router,
  Stack,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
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
import { CurrencyPicker } from "@/components/currency-picker";
import { FormScrollView } from "@/components/form-scroll-view";
import { PhoneNumberInput } from "@/components/phone-number-input";
import { useAcces, useAuth } from "@/context/auth-context";
import { usePacks } from "@/packs";
import { loadCurrencyOptions, type CurrencyOption } from "@/currency";
import { allerALOnglet } from "@/navigation";
import { composePhoneNumber, DEFAULT_COUNTRY, type Country } from "@/phone";
import { useReservationTypes } from "@/reservation-types";

type ReservationInput = {
  name: string;
  domain: string;
  reservation_type: string;
  amount: string;
  devise: string;
  pack: string;
  payment_method: string;
  status: string;
};

type Step = 1 | 2;
type SelectField = "reservation_type" | "pack" | "status" | null;
type PickerField = "shooting" | "time" | null;

/** Champs de l'étape 1 : une erreur du serveur sur l'un d'eux ramène à cette étape. */
const STEP_ONE_FIELDS = [
  "name",
  "domain",
  "reservation_type",
  "pack",
  "phone_number",
];

const STEPS = {
  1: { title: "Le client", hint: "Qui réserve, et pour quelle formule." },
  2: { title: "Le tournage", hint: "Date, heure et paiement." },
} as const;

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
  // Vide : la catégorie doit être choisie à chaque nouvelle réservation.
  reservation_type: "",
  amount: "",
  devise: "",
  pack: "standard",
  payment_method: "",
  status: "a_tourner",
};

function formatDate(date: Date) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseIsoDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const parsedDate = new Date(`${value}T12:00:00`);
  return formatDate(parsedDate) === value ? parsedDate : null;
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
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
  const acces = useAcces((droits) => droits.reservations.ajouter);
  const packOptions = usePacks();
  const typeOptions = useReservationTypes();
  const { shootingDate: initialShootingDate } = useLocalSearchParams<{
    shootingDate?: string;
  }>();
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState<ReservationInput>(initialForm);
  const [phoneCountry, setPhoneCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [phoneNational, setPhoneNational] = useState("");
  const [shootingDate, setShootingDate] = useState<Date | null>(() =>
    parseIsoDate(
      Array.isArray(initialShootingDate)
        ? initialShootingDate[0]
        : initialShootingDate,
    ),
  );
  const [publicationSuggestion, setPublicationSuggestion] = useState<{
    shootingDate: string;
    retry: number;
    date: Date;
  } | null>(null);
  const [publicationRequestError, setPublicationRequestError] = useState<{
    shootingDate: string;
    retry: number;
    message: string;
  } | null>(null);
  const [publicationDateRetry, setPublicationDateRetry] = useState(0);
  const [shootingTime, setShootingTime] = useState<Date | null>(null);
  const [activeSelect, setActiveSelect] = useState<SelectField>(null);
  const [activePicker, setActivePicker] = useState<PickerField>(null);
  const [currencies, setCurrencies] = useState<CurrencyOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!accessToken) return;

    let isCurrentRequest = true;
    void loadCurrencyOptions()
      .then((options) => {
        if (!isCurrentRequest) return;
        setCurrencies(options);
        setForm((current) => ({
          ...current,
          devise: current.devise || options[0].code,
        }));
      })
      .catch((requestError: unknown) => {
        if (isCurrentRequest) {
          setError(
            getApiErrorMessage(
              requestError,
              "Impossible de charger les devises disponibles.",
            ),
          );
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [accessToken]);

  // À l'étape 2, le bouton retour d'Android revient à l'étape 1 au lieu de quitter le formulaire.
  useFocusEffect(
    useCallback(() => {
      if (step !== 2) return;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          setStep(1);
          return true;
        },
      );
      return () => subscription.remove();
    }, [step]),
  );

  const updateField = (field: keyof ReservationInput, value: string) => {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  };

  const shootingDateValue = shootingDate ? formatDate(shootingDate) : null;
  const publicationDate =
    publicationSuggestion?.shootingDate === shootingDateValue &&
    publicationSuggestion.retry === publicationDateRetry
      ? publicationSuggestion.date
      : null;
  const publicationDateError =
    publicationRequestError?.shootingDate === shootingDateValue &&
    publicationRequestError.retry === publicationDateRetry
      ? publicationRequestError.message
      : null;
  const isLoadingPublicationDate =
    Boolean(shootingDateValue) && !publicationDate && !publicationDateError;

  useEffect(() => {
    if (!accessToken || !shootingDateValue) {
      return;
    }

    let isCurrentRequest = true;

    const loadNextPublicationDate = async () => {
      try {
        const response = await api.get<{ date: string }>(
          "reservations/prochaine-date/",
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            params: { tournage: shootingDateValue },
          },
        );
        const suggestedDate = parseIsoDate(response.data.date);
        if (!suggestedDate) {
          throw new Error("Le serveur a renvoyé une date de publication invalide.");
        }
        if (isCurrentRequest) {
          setPublicationSuggestion({
            shootingDate: shootingDateValue,
            retry: publicationDateRetry,
            date: suggestedDate,
          });
        }
      } catch (requestError) {
        if (isCurrentRequest) {
          setPublicationRequestError({
            shootingDate: shootingDateValue,
            retry: publicationDateRetry,
            message: getApiErrorMessage(
              requestError,
              "Impossible de vérifier les dates de publication disponibles.",
            ),
          });
        }
      }
    };

    void loadNextPublicationDate();
    return () => {
      isCurrentRequest = false;
    };
  }, [accessToken, publicationDateRetry, shootingDateValue]);

  const goToStepTwo = () => {
    setError(null);
    if (
      !form.name.trim() ||
      !form.domain.trim() ||
      !form.reservation_type ||
      !form.pack
    ) {
      appToast.warning({
        title: "Étape incomplète",
        message: "Renseignez le nom, le domaine, la catégorie et le pack.",
      });
      return;
    }

    const nationalDigits = phoneNational.replace(/\D/g, "");
    if (nationalDigits.length < 6 || nationalDigits.length > 13) {
      appToast.warning({
        title: "Numéro invalide",
        message: "Vérifiez le numéro de téléphone, sans l’indicatif du pays.",
      });
      return;
    }

    setStep(2);
  };

  const createReservation = async () => {
    setError(null);
    setSuccess(null);

    if (shootingDate && !publicationDate) {
      const message = publicationDateError
        ? "Réessayez de rechercher une date de publication disponible."
        : "Veuillez patienter pendant la recherche d’une date de publication disponible.";
      appToast.warning({ title: "Date de publication", message });
      return;
    }

    if (
      Object.values(form).some((value) => !value.trim()) ||
      !shootingDate ||
      !publicationDate ||
      !shootingTime
    ) {
      const message = "Veuillez remplir tous les champs obligatoires.";
      appToast.warning({ title: "Formulaire incomplet", message });
      return;
    }

    const amount = Number(form.amount.trim().replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      appToast.warning({
        title: "Montant invalide",
        message: "Saisissez un montant numérique supérieur à zéro.",
      });
      return;
    }

    if (
      formatDate(publicationDate) <
      formatDate(addDays(shootingDate, 7))
    ) {
      appToast.warning({
        title: "Dates invalides",
        message:
          "La date de publication doit être au moins 7 jours après le tournage.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      await api.post(
        "reservations/",
        {
          ...form,
          phone_number: composePhoneNumber(phoneCountry, phoneNational),
          amount: String(amount),
          date_of_shooting: formatDate(shootingDate),
          date_of_publication: formatDate(publicationDate),
          time: formatTime(shootingTime),
        },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setForm((current) => ({ ...initialForm, devise: current.devise }));
      setPhoneNational("");
      setShootingDate(null);
      setShootingTime(null);
      setStep(1);
      const message = "La réservation a été créée avec succès.";
      setSuccess(message);
      allerALOnglet("/reservation");
      appToast.success({ title: "Réservation créée", message });
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "Impossible de créer la réservation. Vérifiez les informations saisies.",
      );
      setError(message);
      const errorFields = isAxiosError<Record<string, unknown>>(requestError)
        ? Object.keys(requestError.response?.data ?? {})
        : [];
      if (errorFields.includes("date_of_publication")) {
        setPublicationDateRetry((currentRetry) => currentRetry + 1);
        appToast.warning({
          title: "Date de publication prise",
          message:
            "Une réservation vient d’utiliser cette date. Recherche de la prochaine date disponible.",
        });
      } else {
        if (errorFields.some((field) => STEP_ONE_FIELDS.includes(field))) {
          setStep(1);
        }
        appToast.error({ title: "Création impossible", message });
      }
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
  // Écran de gestion : rien tant que les droits ne sont pas connus, puis retour à l'accueil sans le droit.
  if (acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;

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
      {/* Sur iPhone, glisser depuis le bord ne quitte le formulaire qu'à la première étape. */}
      <Stack.Screen options={{ gestureEnabled: step === 1 }} />
      <FormScrollView contentContainerClassName="gap-4 px-6 py-16">
        <View className="mb-2 flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <Text className="text-3xl font-bold text-white">
              Nouvelle réservation
            </Text>
            <Text className="mt-1 text-slate-300">{STEPS[step].hint}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            className="rounded-lg bg-slate-800 px-3 py-2"
            onPress={() => (step === 2 ? setStep(1) : router.back())}
          >
            <Text className="font-medium text-white">Retour</Text>
          </Pressable>
        </View>

        <View accessibilityRole="progressbar" className="gap-2">
          <View className="flex-row gap-2">
            {([1, 2] as const).map((index) => (
              <View
                key={index}
                className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-blue-500" : "bg-slate-800"}`}
              />
            ))}
          </View>
          <Text className="text-sm font-semibold text-slate-300">
            Étape {step} sur 2 · {STEPS[step].title}
          </Text>
        </View>

        {step === 1 ? (
          <>
            <TextInput
              className="rounded-xl bg-slate-800 px-4 py-3 text-white"
              editable={!isSubmitting}
              onChangeText={(value) => updateField("name", value)}
              placeholder="Nom"
              placeholderTextColor="#94a3b8"
              value={form.name}
            />
            <PhoneNumberInput
              country={phoneCountry}
              editable={!isSubmitting}
              national={phoneNational}
              onChangeCountry={setPhoneCountry}
              onChangeNational={setPhoneNational}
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
            <Pressable
              accessibilityRole="button"
              className="rounded-xl bg-slate-800 px-4 py-3"
              disabled={isSubmitting}
              onPress={() => setActiveSelect("pack")}
            >
              <Text className="text-xs text-slate-400">Pack</Text>
              <Text className="mt-1 text-white">
                {selectedLabel(packOptions, form.pack)}
              </Text>
            </Pressable>

            {error ? <Text className="text-red-400">{error}</Text> : null}

            <Pressable
              accessibilityRole="button"
              className="items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
              onPress={goToStepTwo}
            >
              <Text className="font-semibold text-white">Suivant</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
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
              accessibilityRole="button"
              className="rounded-xl bg-slate-800 px-4 py-3"
              disabled={isSubmitting}
              onPress={() => setActivePicker("time")}
            >
              <Text className="text-xs text-slate-400">Heure</Text>
              <Text className="mt-1 text-white">
                {shootingTime ? formatTime(shootingTime) : "Sélectionner une heure"}
              </Text>
            </Pressable>
            <View className="rounded-xl bg-slate-800 px-4 py-3">
              <Text className="text-xs text-slate-400">Date de publication</Text>
              <Text className="mt-1 font-medium text-white">
                {isLoadingPublicationDate
                  ? "Recherche de la prochaine date libre…"
                  : publicationDate
                    ? formatDate(publicationDate)
                    : shootingDate
                      ? "Date indisponible"
                      : "Choisissez d’abord une date de tournage"}
              </Text>
              <Text className="mt-1 text-xs text-slate-400">
                Calculée automatiquement à partir de J+7, selon les dates déjà
                réservées.
              </Text>
              {publicationDateError ? (
                <Pressable
                  className="mt-2"
                  disabled={isLoadingPublicationDate}
                  onPress={() =>
                    setPublicationDateRetry((currentRetry) => currentRetry + 1)
                  }
                >
                  <Text className="text-sm font-semibold text-rose-300">
                    {publicationDateError} · Toucher pour réessayer
                  </Text>
                </Pressable>
              ) : null}
            </View>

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

            <TextInput
              className="rounded-xl bg-slate-800 px-4 py-3 text-white"
              editable={!isSubmitting}
              keyboardType="decimal-pad"
              onChangeText={(value) => updateField("amount", value)}
              placeholder="Montant"
              placeholderTextColor="#94a3b8"
              value={form.amount}
            />
            <CurrencyPicker
              currencies={currencies}
              disabled={isSubmitting}
              onChange={(devise) => updateField("devise", devise)}
              value={form.devise}
            />
            <TextInput
              className="rounded-xl bg-slate-800 px-4 py-3 text-white"
              editable={!isSubmitting}
              onChangeText={(value) => updateField("payment_method", value)}
              placeholder="Méthode de paiement"
              placeholderTextColor="#94a3b8"
              value={form.payment_method}
            />
            <Pressable
              accessibilityRole="button"
              className="rounded-xl bg-slate-800 px-4 py-3"
              disabled={isSubmitting}
              onPress={() => setActiveSelect("status")}
            >
              <Text className="text-xs text-slate-400">Statut</Text>
              <Text className="mt-1 text-white">
                {selectedLabel(statusOptions, form.status)}
              </Text>
            </Pressable>

            {error ? <Text className="text-red-400">{error}</Text> : null}
            {success ? <Text className="text-emerald-400">{success}</Text> : null}

            <View className="flex-row gap-3">
              <Pressable
                accessibilityRole="button"
                className="items-center rounded-xl bg-slate-800 px-5 py-4 active:bg-slate-700"
                disabled={isSubmitting}
                onPress={() => setStep(1)}
              >
                <Text className="font-semibold text-white">Précédent</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                className="flex-1 items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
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
            </View>
          </>
        )}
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
            {/* 15 catégories : la liste défile au lieu de sortir de l'écran. */}
            <ScrollView contentContainerClassName="gap-2">
              {selectOptions.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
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

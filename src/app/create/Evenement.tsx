/**
 * Création d'un événement en quatre étapes : présentation, date et lieu, billetterie et contact, publication
 * (avec récapitulatif). Chaque étape est contrôlée avant de passer à la suivante ; « Retour » et le bouton retour
 * d'Android reviennent à l'étape précédente. Règles, contrôle et corps envoyé : src/event-form.ts ; étapes :
 * src/components/event-form-steps.tsx.
 */
import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { Redirect, router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, BackHandler, Platform, Pressable, Text, View } from "react-native";

import api from "@/api";
import {
  type ChampDate,
  EtapeBilletterie,
  EtapeDateLieu,
  EtapePresentation,
  EtapePublication,
} from "@/components/event-form-steps";
import { FormScrollView } from "@/components/form-scroll-view";
import { appToast } from "@/components/toast";
import { useAcces, useAuth } from "@/context/auth-context";
import { allerALOnglet, retour } from "@/navigation";
import {
  addHours,
  buildEventFormData,
  combine,
  defaultStart,
  ETAPES_EVENEMENT,
  type EtapeEvenement,
  etapeAReprendre,
  type EventForm,
  eventFormProblem,
  initialForm,
  NOMBRE_ETAPES,
  problemeEtape,
} from "@/event-form";
import { EVENTS_ENDPOINT, eventsApiErrorMessage, type Evenement } from "@/events";

type PickerTarget = {
  field: ChampDate;
  mode: "date" | "time";
} | null;

export default function CreateEventScreen() {
  const { accessToken, isRestoringSession } = useAuth();
  const acces = useAcces((droits) => droits.evenements.ajouter);
  const [form, setForm] = useState<EventForm>(initialForm);
  const [image, setImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [startsAt, setStartsAt] = useState<Date | null>(null);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [doorsOpenAt, setDoorsOpenAt] = useState<Date | null>(null);
  const [activePicker, setActivePicker] = useState<PickerTarget>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [etape, setEtape] = useState<EtapeEvenement>(1);

  // Après la première étape, le bouton retour d'Android revient à l'étape précédente au lieu de quitter.
  useFocusEffect(
    useCallback(() => {
      if (etape === 1) return;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        setEtape((current) => (current > 1 ? ((current - 1) as EtapeEvenement) : current));
        return true;
      });
      return () => subscription.remove();
    }, [etape]),
  );

  if (isRestoringSession) return null;
  if (!accessToken) {
    return <Redirect href="/login" />;
  }
  // Écran de gestion : rien tant que les droits ne sont pas connus, puis retour à l'accueil sans le droit.
  if (acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;

  const setField = <K extends keyof EventForm>(key: K, value: EventForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const resetForm = () => {
    setForm(initialForm);
    setImage(null);
    setStartsAt(null);
    setEndsAt(null);
    setDoorsOpenAt(null);
    setActivePicker(null);
    setEtape(1);
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.9,
      });
      if (!result.canceled) setImage(result.assets[0] ?? null);
    } catch {
      appToast.error({
        title: "Sélection impossible",
        message: "Impossible d’ouvrir la photothèque.",
      });
    }
  };

  const pickerValue = () => {
    if (activePicker?.field === "end") {
      return endsAt ?? (startsAt ? addHours(startsAt, 3) : defaultStart());
    }
    if (activePicker?.field === "doors") {
      return doorsOpenAt ?? (startsAt ? addHours(startsAt, -1) : defaultStart());
    }
    return startsAt ?? defaultStart();
  };

  const handlePickerChange = (
    _event: DateTimePickerChangeEvent,
    picked: Date,
  ) => {
    if (!activePicker) return;
    const { field, mode } = activePicker;
    if (field === "start") {
      setStartsAt((current) => combine(current ?? defaultStart(), picked, mode));
    } else if (field === "end") {
      setEndsAt((current) =>
        combine(
          current ?? (startsAt ? addHours(startsAt, 3) : defaultStart()),
          picked,
          mode,
        ),
      );
    } else {
      setDoorsOpenAt((current) => combine(current ?? picked, picked, "time"));
    }
    if (Platform.OS === "android") setActivePicker(null);
  };

  const renderPicker = (field: ChampDate) =>
    activePicker?.field === field ? (
      <View className="rounded-xl bg-slate-800 p-2">
        <DateTimePicker
          display={Platform.OS === "ios" ? "spinner" : "default"}
          is24Hour
          mode={activePicker.mode}
          onDismiss={() => setActivePicker(null)}
          onValueChange={handlePickerChange}
          value={pickerValue()}
        />
        {Platform.OS === "ios" ? (
          <Pressable
            accessibilityRole="button"
            className="items-center py-2"
            onPress={() => setActivePicker(null)}
          >
            <Text className="font-semibold text-blue-400">Terminer</Text>
          </Pressable>
        ) : null}
      </View>
    ) : null;

  const dates = { startsAt, endsAt, doorsOpenAt };

  const allerAEtape = (suivante: EtapeEvenement) => {
    setActivePicker(null);
    setEtape(suivante);
  };

  const precedente = () => {
    if (etape === 1) retour("/evenements");
    else allerAEtape((etape - 1) as EtapeEvenement);
  };

  const continuer = () => {
    const problem = problemeEtape(etape, form, image !== null, dates);
    if (problem) {
      appToast.warning(problem);
      return;
    }
    if (etape < NOMBRE_ETAPES) allerAEtape((etape + 1) as EtapeEvenement);
  };

  const handleCreate = async () => {
    const problem = eventFormProblem(form, image !== null, dates);
    if (problem || !image || !startsAt) {
      if (problem) appToast.warning(problem);
      // Renvoie à l'étape à reprendre (ne devrait pas arriver : chaque étape a été contrôlée).
      const aReprendre = etapeAReprendre(form, image !== null, dates);
      if (aReprendre) allerAEtape(aReprendre);
      return;
    }
    const formData = buildEventFormData(form, image, startsAt, { endsAt, doorsOpenAt });

    setIsSubmitting(true);
    try {
      const response = await api.post<Evenement>(EVENTS_ENDPOINT, formData);
      appToast.success({
        title: "Événement créé",
        message: form.is_published
          ? "Il apparaît maintenant dans l’agenda."
          : "Enregistré comme brouillon.",
      });
      resetForm();
      const slug = response.data?.slug;
      if (slug) {
        router.replace({ pathname: "/evenements/[slug]", params: { slug } });
      } else {
        allerALOnglet("/evenements");
      }
    } catch (requestError) {
      appToast.error({
        title: "Création impossible",
        message: eventsApiErrorMessage(
          requestError,
          "Vérifiez les informations et réessayez.",
        ),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const disabled = isSubmitting;

  return (
    <>
      {/* Sur iPhone, glisser depuis le bord ne quitte le formulaire qu'à la première étape. */}
      <Stack.Screen options={{ gestureEnabled: etape === 1 }} />
      {/* Recréée à chaque étape : on repart du haut de la page. */}
      <FormScrollView
        key={etape}
        className="flex-1 bg-slate-950"
        contentContainerClassName="gap-5 px-6 pb-28 pt-4"
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-4">
            <Text className="text-3xl font-bold text-white">Nouvel événement</Text>
            <Text className="mt-1 text-slate-300">{ETAPES_EVENEMENT[etape].aide}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            className="rounded-lg bg-slate-800 px-3 py-2"
            disabled={disabled}
            onPress={precedente}
          >
            <Text className="font-medium text-white">Retour</Text>
          </Pressable>
        </View>

        <View accessibilityRole="progressbar" className="gap-2">
          <View className="flex-row gap-2">
            {([1, 2, 3, 4] as const).map((index) => (
              <View
                key={index}
                className={`h-1.5 flex-1 rounded-full ${index <= etape ? "bg-blue-500" : "bg-slate-800"}`}
              />
            ))}
          </View>
          <Text className="text-sm font-semibold text-slate-300">
            Étape {etape} sur {NOMBRE_ETAPES} · {ETAPES_EVENEMENT[etape].titre}
          </Text>
        </View>

        {etape === 1 ? (
          <EtapePresentation
            disabled={disabled}
            form={form}
            image={image}
            onPickImage={() => void pickImage()}
            onRemoveImage={() => setImage(null)}
            setField={setField}
          />
        ) : null}
        {etape === 2 ? (
          <EtapeDateLieu
            disabled={disabled}
            doorsOpenAt={doorsOpenAt}
            endsAt={endsAt}
            form={form}
            onClearDoors={() => setDoorsOpenAt(null)}
            onClearEnd={() => setEndsAt(null)}
            onPick={(field, mode) => setActivePicker({ field, mode })}
            renderPicker={renderPicker}
            setField={setField}
            startsAt={startsAt}
          />
        ) : null}
        {etape === 3 ? (
          <EtapeBilletterie disabled={disabled} form={form} setField={setField} />
        ) : null}
        {etape === 4 ? (
          <EtapePublication
            disabled={disabled}
            endsAt={endsAt}
            form={form}
            image={image}
            onModifier={allerAEtape}
            setField={setField}
            startsAt={startsAt}
          />
        ) : null}

        <View className="flex-row gap-3">
          {etape > 1 ? (
            <Pressable
              accessibilityRole="button"
              className="items-center justify-center rounded-xl border border-slate-700 px-5 py-4"
              disabled={disabled}
              onPress={precedente}
            >
              <Text className="font-semibold text-slate-200">Précédent</Text>
            </Pressable>
          ) : null}
          {etape < NOMBRE_ETAPES ? (
            <Pressable
              accessibilityRole="button"
              className="flex-1 items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
              onPress={continuer}
            >
              <Text className="font-semibold text-white">Continuer</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              className={`flex-1 items-center rounded-xl px-4 py-4 ${isSubmitting ? "bg-blue-800" : "bg-blue-600 active:bg-blue-700"}`}
              disabled={isSubmitting}
              onPress={() => void handleCreate()}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text className="font-semibold text-white">Créer l’événement</Text>
              )}
            </Pressable>
          )}
        </View>
      </FormScrollView>
    </>
  );
}

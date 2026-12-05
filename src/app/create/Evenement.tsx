/**
 * Création d'un événement. Valeurs de départ, contrôle et corps envoyé : src/event-form.ts ; champs :
 * src/components/event-form-fields.tsx.
 */
import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { Redirect, router } from "expo-router";
import { ImagePlus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, Text, View } from "react-native";

import api from "@/api";
import {
  Choices,
  DateTimeRow,
  Field,
  FormSection,
  Input,
  PickerButton,
  ToggleRow,
} from "@/components/event-form-fields";
import { FormScrollView } from "@/components/form-scroll-view";
import { appToast } from "@/components/toast";
import { useAcces, useAuth } from "@/context/auth-context";
import {
  addHours,
  buildEventFormData,
  combine,
  defaultStart,
  type EventForm,
  eventFormProblem,
  initialForm,
  SUMMARY_MAX,
} from "@/event-form";
import {
  EVENTS_ENDPOINT,
  eventCategories,
  eventCurrencies,
  eventsApiErrorMessage,
  eventStatuses,
  formatTime,
  type Evenement,
} from "@/events";

type PickerTarget = {
  field: "start" | "end" | "doors";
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

  const renderPicker = (field: NonNullable<PickerTarget>["field"]) =>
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

  const handleCreate = async () => {
    const problem = eventFormProblem(form, image !== null, { startsAt, endsAt, doorsOpenAt });
    if (problem || !image || !startsAt) {
      if (problem) appToast.warning(problem);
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
        router.replace("/evenements");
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
    <FormScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="gap-5 px-6 pb-28 pt-4"
    >
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-4">
          <Text className="text-3xl font-bold text-white">
            Nouvel événement
          </Text>
          <Text className="mt-1 text-slate-300">
            Les champs marqués * sont obligatoires.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          className="rounded-lg bg-slate-800 px-3 py-2"
          onPress={() => router.back()}
        >
          <Text className="font-medium text-white">Retour</Text>
        </Pressable>
      </View>

      <FormSection title="Présentation">
        <Field label="Titre *">
          <Input
            editable={!disabled}
            maxLength={200}
            onChangeText={(value) => setField("title", value)}
            placeholder="Ex. Concert de fin d’année"
            value={form.title}
          />
        </Field>
        <Field label="Type *">
          <Choices
            disabled={disabled}
            onChange={(value) => setField("category", value)}
            options={eventCategories}
            value={form.category}
          />
        </Field>
        <Field
          hint={`${form.summary.length} / ${SUMMARY_MAX} · affichée sur les cartes et au partage`}
          label="Accroche"
        >
          <Input
            editable={!disabled}
            maxLength={SUMMARY_MAX}
            multiline
            onChangeText={(value) => setField("summary", value)}
            placeholder="Une ou deux phrases"
            textAlignVertical="top"
            value={form.summary}
          />
        </Field>
        <Field hint="Markdown accepté." label="Description">
          <Input
            className="min-h-36"
            editable={!disabled}
            multiline
            onChangeText={(value) => setField("description", value)}
            placeholder="Texte complet de l’événement…"
            textAlignVertical="top"
            value={form.description}
          />
        </Field>
        <Field hint="Séparés par des virgules." label="Artistes / intervenants">
          <Input
            editable={!disabled}
            maxLength={300}
            onChangeText={(value) => setField("artists", value)}
            placeholder="Ex. Fally Ipupa, Innoss’B"
            value={form.artists}
          />
        </Field>
      </FormSection>

      <FormSection title="Image *">
        {image ? (
          <View className="gap-3">
            <Image
              accessibilityIgnoresInvertColors
              className="h-44 w-full rounded-lg"
              resizeMode="cover"
              source={{ uri: image.uri }}
            />
            <Pressable
              accessibilityLabel="Retirer l’image"
              accessibilityRole="button"
              className="self-start flex-row items-center gap-2 rounded-lg bg-slate-800 px-3 py-2"
              disabled={disabled}
              onPress={() => setImage(null)}
            >
              <Trash2 color="#fda4af" size={18} />
              <Text className="text-rose-200">Retirer</Text>
            </Pressable>
          </View>
        ) : (
          <Text className="text-sm text-slate-400">
            Affiche ou visuel principal. Format conseillé : 1200 × 630 px.
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          className="flex-row items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-3"
          disabled={disabled}
          onPress={() => void pickImage()}
        >
          <ImagePlus color="#93c5fd" size={19} />
          <Text className="font-medium text-blue-200">
            {image ? "Changer l’image" : "Choisir une image"}
          </Text>
        </Pressable>
      </FormSection>

      <FormSection title="Date et lieu">
        <DateTimeRow
          disabled={disabled}
          label="Début *"
          onPress={(mode) => setActivePicker({ field: "start", mode })}
          value={startsAt}
        />
        {renderPicker("start")}
        <DateTimeRow
          disabled={disabled}
          label="Fin"
          onClear={() => setEndsAt(null)}
          onPress={(mode) => setActivePicker({ field: "end", mode })}
          value={endsAt}
        />
        {renderPicker("end")}
        <Field label="Ouverture des portes">
          <View className="flex-row gap-3">
            <PickerButton
              caption="Heure"
              disabled={disabled}
              onPress={() => setActivePicker({ field: "doors", mode: "time" })}
              value={doorsOpenAt ? formatTime(doorsOpenAt) : "Choisir"}
            />
            {doorsOpenAt ? (
              <Pressable
                accessibilityLabel="Retirer l’heure d’ouverture des portes"
                accessibilityRole="button"
                className="justify-center px-2"
                disabled={disabled}
                onPress={() => setDoorsOpenAt(null)}
              >
                <Text className="text-sm font-medium text-rose-300">Retirer</Text>
              </Pressable>
            ) : null}
          </View>
        </Field>
        {renderPicker("doors")}
        <Field label="Lieu *">
          <Input
            editable={!disabled}
            maxLength={200}
            onChangeText={(value) => setField("venue_name", value)}
            placeholder="Ex. Salle des fêtes"
            value={form.venue_name}
          />
        </Field>
        <Field label="Adresse">
          <Input
            editable={!disabled}
            maxLength={300}
            onChangeText={(value) => setField("address", value)}
            placeholder="Rue, numéro, commune"
            value={form.address}
          />
        </Field>
        <Field label="Ville">
          <Input
            editable={!disabled}
            maxLength={100}
            onChangeText={(value) => setField("city", value)}
            value={form.city}
          />
        </Field>
        <Field hint="Lien Google Maps ou équivalent." label="Lien de la carte">
          <Input
            autoCapitalize="none"
            autoCorrect={false}
            editable={!disabled}
            keyboardType="url"
            onChangeText={(value) => setField("map_url", value)}
            placeholder="https://maps.google.com/…"
            value={form.map_url}
          />
        </Field>
      </FormSection>

      <FormSection title="Billetterie">
        <Field label="Statut">
          <Choices
            disabled={disabled}
            onChange={(value) => setField("status", value)}
            options={eventStatuses}
            value={form.status}
          />
        </Field>
        <ToggleRow
          disabled={disabled}
          label="Entrée gratuite"
          onValueChange={(value) => {
            setField("is_free", value);
            if (value) setField("price_from", "");
          }}
          value={form.is_free}
        />
        {!form.is_free ? (
          <Field label="Prix à partir de">
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Input
                  editable={!disabled}
                  keyboardType="decimal-pad"
                  onChangeText={(value) => setField("price_from", value)}
                  placeholder="Ex. 15"
                  value={form.price_from}
                />
              </View>
              <View className="flex-row rounded-xl bg-slate-800 p-1">
                {eventCurrencies.map((currency) => {
                  const isSelected = form.currency === currency.value;
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected }}
                      className={`justify-center rounded-lg px-3 ${isSelected ? "bg-blue-600" : ""}`}
                      disabled={disabled}
                      key={currency.value}
                      onPress={() => setField("currency", currency.value)}
                    >
                      <Text className="font-semibold text-white">
                        {currency.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </Field>
        ) : null}
        <Field label="Lien de réservation">
          <Input
            autoCapitalize="none"
            autoCorrect={false}
            editable={!disabled}
            keyboardType="url"
            onChangeText={(value) => setField("booking_url", value)}
            placeholder="https://…"
            value={form.booking_url}
          />
        </Field>
        <Field label="Texte du bouton">
          <Input
            editable={!disabled}
            maxLength={40}
            onChangeText={(value) => setField("booking_label", value)}
            placeholder="Réserver"
            value={form.booking_label}
          />
        </Field>
      </FormSection>

      <FormSection title="Infos pratiques">
        <Field label="Organisateur">
          <Input
            editable={!disabled}
            maxLength={200}
            onChangeText={(value) => setField("organizer", value)}
            value={form.organizer}
          />
        </Field>
        <Field label="Téléphone de contact">
          <Input
            editable={!disabled}
            keyboardType="phone-pad"
            maxLength={40}
            onChangeText={(value) => setField("contact_phone", value)}
            placeholder="+243 …"
            value={form.contact_phone}
          />
        </Field>
        <Field label="E-mail de contact">
          <Input
            autoCapitalize="none"
            autoCorrect={false}
            editable={!disabled}
            keyboardType="email-address"
            onChangeText={(value) => setField("contact_email", value)}
            value={form.contact_email}
          />
        </Field>
        <Field hint="Laisser vide si tout public." label="Âge minimum">
          <Input
            editable={!disabled}
            keyboardType="number-pad"
            maxLength={2}
            onChangeText={(value) =>
              setField("age_restriction", value.replace(/\D/g, ""))
            }
            placeholder="Ex. 18"
            value={form.age_restriction}
          />
        </Field>
      </FormSection>

      <FormSection title="Publication">
        <ToggleRow
          description="Visible dans l’agenda public."
          disabled={disabled}
          label="Publié"
          onValueChange={(value) => setField("is_published", value)}
          value={form.is_published}
        />
        <ToggleRow
          description="Mis en avant sur le site."
          disabled={disabled}
          label="À la une"
          onValueChange={(value) => setField("is_featured", value)}
          value={form.is_featured}
        />
      </FormSection>

      <Pressable
        accessibilityRole="button"
        className={`items-center rounded-xl px-4 py-4 ${isSubmitting ? "bg-blue-800" : "bg-blue-600 active:bg-blue-700"}`}
        disabled={isSubmitting}
        onPress={() => void handleCreate()}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text className="font-semibold text-white">Créer l’événement</Text>
        )}
      </Pressable>
    </FormScrollView>
  );
}

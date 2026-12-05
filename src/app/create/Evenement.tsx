import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { Redirect, router } from "expo-router";
import { ImagePlus, Trash2 } from "lucide-react-native";
import { type ReactNode, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  Switch,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

import api from "@/api";
import { appToast } from "@/components/toast";
import { useAcces, useAuth } from "@/context/auth-context";
import { FormScrollView } from "@/components/form-scroll-view";
import {
  EVENTS_ENDPOINT,
  eventCategories,
  eventCurrencies,
  eventsApiErrorMessage,
  eventStatuses,
  formatShortDate,
  formatTime,
  type EventCategory,
  type EventCurrency,
  type EventStatus,
  type Evenement,
} from "@/events";

type EventForm = {
  title: string;
  category: EventCategory;
  summary: string;
  description: string;
  artists: string;
  venue_name: string;
  address: string;
  city: string;
  map_url: string;
  is_free: boolean;
  price_from: string;
  currency: EventCurrency;
  booking_url: string;
  booking_label: string;
  status: EventStatus;
  organizer: string;
  contact_phone: string;
  contact_email: string;
  age_restriction: string;
  is_published: boolean;
  is_featured: boolean;
};

type PickerTarget = {
  field: "start" | "end" | "doors";
  mode: "date" | "time";
} | null;

const initialForm: EventForm = {
  title: "",
  category: "concert",
  summary: "",
  description: "",
  artists: "",
  venue_name: "",
  address: "",
  city: "Kinshasa",
  map_url: "",
  is_free: false,
  price_from: "",
  currency: "USD",
  booking_url: "",
  booking_label: "Réserver",
  status: "scheduled",
  organizer: "",
  contact_phone: "",
  contact_email: "",
  age_restriction: "",
  is_published: true,
  is_featured: false,
};

const SUMMARY_MAX = 300;
const urlPattern = /^https?:\/\/\S+\.\S+$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const pricePattern = /^\d{1,8}(\.\d{1,2})?$/;

function defaultStart() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  date.setHours(20, 0, 0, 0);
  return date;
}

function addHours(date: Date, hours: number) {
  return new Date(date.getTime() + hours * 3_600_000);
}

/** Remplace la date OU l'heure de `base` par celle choisie. */
function combine(base: Date, picked: Date, mode: "date" | "time") {
  const result = new Date(base);
  if (mode === "date") {
    result.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
  } else {
    result.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
  }
  return result;
}

function joinWithEt(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
}

function appendImage(
  formData: FormData,
  field: string,
  asset: ImagePicker.ImagePickerAsset,
) {
  const filename = asset.fileName ?? `${field}.jpg`;
  if (Platform.OS === "web" && asset.file) {
    formData.append(field, asset.file, filename);
    return;
  }

  formData.append(field, {
    uri: asset.uri,
    name: filename,
    type: asset.mimeType ?? "image/jpeg",
  } as unknown as Blob);
}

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
    const missing = [
      !form.title.trim() && "le titre",
      !image && "l’image",
      !startsAt && "la date de début",
      !form.venue_name.trim() && "le lieu",
    ].filter((item): item is string => Boolean(item));
    if (missing.length > 0 || !image || !startsAt) {
      appToast.warning({
        title: "Formulaire incomplet",
        message: `Ajoutez ${joinWithEt(missing)}.`,
      });
      return;
    }

    const warn = (title: string, message: string) => {
      appToast.warning({ title, message });
    };
    if (endsAt && endsAt.getTime() < startsAt.getTime()) {
      warn("Dates incohérentes", "La fin doit être après le début.");
      return;
    }
    const price = form.price_from.trim().replace(",", ".");
    if (!form.is_free && price && !pricePattern.test(price)) {
      warn("Prix invalide", "Saisissez un montant positif, par ex. 15 ou 12.50.");
      return;
    }
    for (const [value, label] of [
      [form.map_url, "Lien de la carte"],
      [form.booking_url, "Lien de réservation"],
    ] as const) {
      if (value.trim() && !urlPattern.test(value.trim())) {
        warn("Lien invalide", `${label} : commencez par https://`);
        return;
      }
    }
    if (form.contact_email.trim() && !emailPattern.test(form.contact_email.trim())) {
      warn("E-mail invalide", "Vérifiez l’adresse e-mail de contact.");
      return;
    }
    const age = form.age_restriction.trim();
    if (age && !/^\d{1,2}$/.test(age)) {
      warn("Âge invalide", "Saisissez un âge minimum entre 0 et 99.");
      return;
    }

    const formData = new FormData();
    formData.append("title", form.title.trim());
    formData.append("category", form.category);
    formData.append("summary", form.summary.trim());
    formData.append("description", form.description.trim());
    formData.append("artists", form.artists.trim());
    appendImage(formData, "image", image);
    formData.append("starts_at", startsAt.toISOString());
    if (endsAt) formData.append("ends_at", endsAt.toISOString());
    if (doorsOpenAt) formData.append("doors_open_at", formatTime(doorsOpenAt));
    formData.append("venue_name", form.venue_name.trim());
    formData.append("address", form.address.trim());
    formData.append("city", form.city.trim() || "Kinshasa");
    formData.append("map_url", form.map_url.trim());
    formData.append("is_free", String(form.is_free));
    if (!form.is_free && price) formData.append("price_from", price);
    formData.append("currency", form.currency);
    formData.append("booking_url", form.booking_url.trim());
    formData.append("booking_label", form.booking_label.trim() || "Réserver");
    formData.append("status", form.status);
    formData.append("organizer", form.organizer.trim());
    formData.append("contact_phone", form.contact_phone.trim());
    formData.append("contact_email", form.contact_email.trim());
    if (age) formData.append("age_restriction", age);
    formData.append("is_published", String(form.is_published));
    formData.append("is_featured", String(form.is_featured));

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

      <Section title="Présentation">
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
      </Section>

      <Section title="Image *">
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
      </Section>

      <Section title="Date et lieu">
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
      </Section>

      <Section title="Billetterie">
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
      </Section>

      <Section title="Infos pratiques">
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
      </Section>

      <Section title="Publication">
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
      </Section>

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

function Section({ children, title }: { children: ReactNode; title: string }) {
  return (
    <View className="gap-4 rounded-2xl border border-slate-800 p-4">
      <Text className="text-lg font-bold text-white">{title}</Text>
      {children}
    </View>
  );
}

function Field({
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

function Input({ className, ...props }: TextInputProps & { className?: string }) {
  return (
    <TextInput
      className={`rounded-xl bg-slate-800 px-4 py-3 text-white ${className ?? ""}`}
      placeholderTextColor="#94a3b8"
      {...props}
    />
  );
}

function Choices<T extends string>({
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

function PickerButton({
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

function DateTimeRow({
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

function ToggleRow({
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

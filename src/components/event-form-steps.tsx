/**
 * Les quatre étapes de la création d'un événement (src/app/create/Evenement.tsx) : présentation, date et lieu,
 * billetterie et contact, publication avec récapitulatif. Champs de base : src/components/event-form-fields.tsx ;
 * règles de chaque étape : src/event-form.ts.
 */
import type { ImagePickerAsset } from "expo-image-picker";
import { ImagePlus, Trash2 } from "lucide-react-native";
import type { ReactNode } from "react";
import { Image, Pressable, Text, View } from "react-native";

import {
  Choices,
  DateTimeRow,
  Field,
  FormSection,
  Input,
  PickerButton,
  ToggleRow,
} from "@/components/event-form-fields";
import { type EtapeEvenement, type EventForm, normalizedPrice, SUMMARY_MAX } from "@/event-form";
import {
  eventCategories,
  eventCurrencies,
  eventStatuses,
  formatLongDate,
  formatTime,
} from "@/events";

export type ChangerChamp = <K extends keyof EventForm>(key: K, value: EventForm[K]) => void;

type ChampsProps = {
  form: EventForm;
  setField: ChangerChamp;
  disabled: boolean;
};

export type ChampDate = "start" | "end" | "doors";

export function EtapePresentation({
  form,
  setField,
  disabled,
  image,
  onPickImage,
  onRemoveImage,
}: ChampsProps & {
  image: ImagePickerAsset | null;
  onPickImage: () => void;
  onRemoveImage: () => void;
}) {
  return (
    <>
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
              onPress={onRemoveImage}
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
          onPress={onPickImage}
        >
          <ImagePlus color="#93c5fd" size={19} />
          <Text className="font-medium text-blue-200">
            {image ? "Changer l’image" : "Choisir une image"}
          </Text>
        </Pressable>
      </FormSection>
    </>
  );
}

export function EtapeDateLieu({
  form,
  setField,
  disabled,
  startsAt,
  endsAt,
  doorsOpenAt,
  onPick,
  onClearEnd,
  onClearDoors,
  renderPicker,
}: ChampsProps & {
  startsAt: Date | null;
  endsAt: Date | null;
  doorsOpenAt: Date | null;
  onPick: (field: ChampDate, mode: "date" | "time") => void;
  onClearEnd: () => void;
  onClearDoors: () => void;
  /** Sélecteur de date ou d'heure ouvert sous le champ concerné, sinon rien. */
  renderPicker: (field: ChampDate) => ReactNode;
}) {
  return (
    <FormSection title="Date et lieu">
      <DateTimeRow
        disabled={disabled}
        label="Début *"
        onPress={(mode) => onPick("start", mode)}
        value={startsAt}
      />
      {renderPicker("start")}
      <DateTimeRow
        disabled={disabled}
        label="Fin"
        onClear={onClearEnd}
        onPress={(mode) => onPick("end", mode)}
        value={endsAt}
      />
      {renderPicker("end")}
      <Field label="Ouverture des portes">
        <View className="flex-row gap-3">
          <PickerButton
            caption="Heure"
            disabled={disabled}
            onPress={() => onPick("doors", "time")}
            value={doorsOpenAt ? formatTime(doorsOpenAt) : "Choisir"}
          />
          {doorsOpenAt ? (
            <Pressable
              accessibilityLabel="Retirer l’heure d’ouverture des portes"
              accessibilityRole="button"
              className="justify-center px-2"
              disabled={disabled}
              onPress={onClearDoors}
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
  );
}

export function EtapeBilletterie({ form, setField, disabled }: ChampsProps) {
  return (
    <>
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
                      <Text className="font-semibold text-white">{currency.label}</Text>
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
            onChangeText={(value) => setField("age_restriction", value.replace(/\D/g, ""))}
            placeholder="Ex. 18"
            value={form.age_restriction}
          />
        </Field>
      </FormSection>
    </>
  );
}

function LigneRecap({
  label,
  valeur,
  etape,
  onModifier,
  derniere = false,
}: {
  label: string;
  valeur: string;
  etape: EtapeEvenement;
  onModifier: (etape: EtapeEvenement) => void;
  derniere?: boolean;
}) {
  return (
    <View
      className={`flex-row items-start gap-3 py-3 ${derniere ? "" : "border-b border-slate-800"}`}
    >
      <View className="flex-1">
        <Text className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</Text>
        <Text className="mt-1 text-base text-white">{valeur}</Text>
      </View>
      <Pressable
        accessibilityLabel={`Modifier : ${label}`}
        accessibilityRole="button"
        className="min-h-11 justify-center px-2"
        onPress={() => onModifier(etape)}
      >
        <Text className="text-sm font-semibold text-blue-300">Modifier</Text>
      </Pressable>
    </View>
  );
}

export function EtapePublication({
  form,
  setField,
  disabled,
  image,
  startsAt,
  endsAt,
  onModifier,
}: ChampsProps & {
  image: ImagePickerAsset | null;
  startsAt: Date | null;
  endsAt: Date | null;
  onModifier: (etape: EtapeEvenement) => void;
}) {
  const type = eventCategories.find((category) => category.value === form.category)?.label;
  const quand = startsAt
    ? `${formatLongDate(startsAt)} à ${formatTime(startsAt)}${endsAt ? ` → ${formatTime(endsAt)}` : ""}`
    : "—";
  const ou = [form.venue_name.trim(), form.city.trim()].filter(Boolean).join(", ") || "—";
  const prix = form.is_free
    ? "Entrée gratuite"
    : normalizedPrice(form)
      ? `À partir de ${normalizedPrice(form)} ${form.currency}`
      : "Non précisé";

  return (
    <>
      <FormSection title="Récapitulatif">
        {image ? (
          <Image
            accessibilityIgnoresInvertColors
            className="h-36 w-full rounded-lg"
            resizeMode="cover"
            source={{ uri: image.uri }}
          />
        ) : null}
        <View>
          <LigneRecap
            etape={1}
            label="Titre"
            onModifier={onModifier}
            valeur={`${form.title.trim() || "—"}${type ? ` · ${type}` : ""}`}
          />
          <LigneRecap etape={2} label="Date" onModifier={onModifier} valeur={quand} />
          <LigneRecap etape={2} label="Lieu" onModifier={onModifier} valeur={ou} />
          <LigneRecap derniere etape={3} label="Prix" onModifier={onModifier} valeur={prix} />
        </View>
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
    </>
  );
}

import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { CalendarPlus, MessageCircle, Ticket } from "lucide-react-native";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import { agendaDisponible, ajouterALAgenda } from "@/agenda";
import { evenementTournage } from "@/agenda-tournage";
import api from "@/api";
import { memoriserFiches, relire } from "@/cache-reservations";
import { OfflineBanner } from "@/components/offline-banner";
import { appToast, getApiErrorMessage, isOfflineApiError } from "@/components/toast";
import { useAcces, useAuth, useDroits } from "@/context/auth-context";
import { packLabel, usePacks } from "@/packs";
import { formatPhoneNumber, useCountries, whatsappUrl } from "@/phone";
import {
  reservationTypeLabel,
  useReservationTypes,
} from "@/reservation-types";
import {
  ANNULE,
  etapeSuivante,
  statutLabel,
  statutsPermis,
} from "@/statuts-reservation";
import { ouvrirWhatsapp } from "@/whatsapp";

type Reservation = {
  id: string;
  name: string;
  domain: string;
  reservation_type?: string | null;
  // Absents pour un compte qui ne voit pas les finances (rôle Production).
  amount?: string;
  devise?: string;
  devise_label?: string;
  pack?: string;
  payment_method?: string;
  phone_number: string;
  date_of_shooting: string;
  date_of_publication: string;
  time: string;
  status: string;
};

/** Sans le droit de voir les réservations (rédaction) : retour à l'accueil, sans rien demander au serveur. */
export default function ReservationDetailScreen() {
  const { accessToken } = useAuth();
  const acces = useAcces((droits) => droits.reservations.voir);
  if (accessToken && acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;
  return <ReservationDetailContent />;
}

function ReservationDetailContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const reservationId = Array.isArray(id) ? id[0] : id;
  const { accessToken, isRestoringSession } = useAuth();
  const droits = useDroits();
  const canEdit = droits.reservations.modifier;
  // La Production fait évoluer le statut sans pouvoir modifier le reste (src/statuts-reservation.ts).
  const canChangeStatus = droits.reservations.changer_statut;
  // Le ticket et les lignes Pack, Montant et Paiement demandent le droit de voir les finances.
  const canSeeFinances = droits.voir_finances;
  const packs = usePacks();
  const typeOptions = useReservationTypes();
  const countries = useCountries();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Hors ligne : date de la copie affichée (src/cache-reservations.ts). Rien ne peut alors être modifié.
  const [offlineSince, setOfflineSince] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !reservationId) return;
    // La réponse d'une fiche quittée (ou d'un autre identifiant) n'écrase pas l'affichage.
    let isActive = true;
    api
      .get<Reservation>(`reservations/${reservationId}/`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      .then((response) => {
        if (!isActive) return;
        setReservation(response.data);
        setOfflineSince(null);
        void memoriserFiches([response.data]);
      })
      .catch(async (requestError: unknown) => {
        if (isActive && isOfflineApiError(requestError)) {
          const gardee = await relire<Reservation>("fiches", reservationId);
          if (isActive && gardee) {
            setReservation(gardee.data);
            setOfflineSince(gardee.savedAt);
            return;
          }
        }
        if (isActive) setError("Impossible de charger cette réservation.");
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });
    return () => {
      isActive = false;
    };
  }, [accessToken, reservationId]);

  const updateStatus = async (status: string) => {
    if (!accessToken || !reservationId) return;

    setIsUpdatingStatus(true);
    setError(null);
    try {
      // Qui peut modifier passe par la modification, comme avant (aussi avec un serveur plus ancien). Les
      // autres, par l'adresse qui ne change que le statut ; le serveur vérifie lequel est permis.
      const headers = { Authorization: `Bearer ${accessToken}` };
      const response = canEdit
        ? await api.patch<Reservation>(
            `reservations/${reservationId}/`,
            { status },
            { headers },
          )
        : await api.post<Reservation>(
            `reservations/${reservationId}/statut/`,
            { status },
            { headers },
          );
      setReservation(response.data);
      void memoriserFiches([response.data]);
      setIsStatusOpen(false);
      appToast.success({ title: "Statut mis à jour" });
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "Le statut n’a pas pu être mis à jour.",
      );
      setError(message);
      appToast.error({ title: "Mise à jour impossible", message });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (isRestoringSession) return null;
  if (!accessToken) return <Redirect href="/login" />;

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator color="#60a5fa" size="large" />
      </View>
    );
  }

  if (!reservation) {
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

  const statusLabel = statutLabel(reservation.status);
  const isOfflineCopy = offlineSince !== null;
  const allowedStatuses = isOfflineCopy ? [] : statutsPermis(droits, reservation.status);
  const nextStep = etapeSuivante(reservation.status);
  const typeLabel = reservationTypeLabel(
    reservation.reservation_type,
    typeOptions,
  );
  const whatsappLink = whatsappUrl(reservation.phone_number);
  // Ni sur le web, ni pour un tournage annulé ou déjà passé.
  const evenementAgenda = agendaDisponible
    ? evenementTournage(reservation, { typeLabel })
    : null;

  const addToAgenda = async () => {
    if (!evenementAgenda) return;
    try {
      const resultat = await ajouterALAgenda(evenementAgenda);
      if (resultat === "enregistre") {
        appToast.success({ title: "Tournage ajouté à l’agenda" });
      } else if (resultat === "refuse") {
        appToast.warning({
          title: "Agenda inaccessible",
          message: "Autorisez l’accès à l’agenda dans les réglages du téléphone.",
        });
      }
    } catch {
      appToast.error({
        title: "Agenda indisponible",
        message: "L’agenda du téléphone n’a pas pu s’ouvrir.",
      });
    }
  };

  const openWhatsapp = async () => {
    if (!whatsappLink) return;
    try {
      await ouvrirWhatsapp(whatsappLink);
    } catch {
      appToast.error({
        title: "WhatsApp indisponible",
        message: "La conversation n’a pas pu s’ouvrir sur cet appareil.",
      });
    }
  };

  return (
    <>
      <ScrollView
        className="flex-1 bg-slate-950"
        contentContainerClassName="gap-5 px-5 pb-10 pt-4"
      >
        <View className="flex-row items-center justify-between">
          <Pressable
            className="rounded-xl bg-slate-800 px-4 py-3"
            onPress={() => router.back()}
          >
            <Text className="font-semibold text-white">Retour</Text>
          </Pressable>
          {canEdit && !isOfflineCopy ? (
            <Pressable
              className="rounded-xl bg-blue-600 px-4 py-3"
              onPress={() => router.push(`/reservation/${reservation.id}/edit`)}
            >
              <Text className="font-semibold text-white">Modifier</Text>
            </Pressable>
          ) : canChangeStatus && !isOfflineCopy ? null : (
            <View className="rounded-full bg-slate-800 px-3 py-2">
              <Text className="text-xs font-semibold text-slate-300">
                Lecture seule
              </Text>
            </View>
          )}
        </View>

        {offlineSince ? (
          <OfflineBanner libelle="fiche enregistrée" savedAt={offlineSince} />
        ) : null}

        <View className="rounded-3xl bg-blue-600 p-6">
          <Text className="text-sm font-medium uppercase tracking-widest text-blue-100">
            Réservation
          </Text>
          <Text className="mt-2 text-3xl font-bold text-white">
            {reservation.name}
          </Text>
          <Text className="mt-2 text-base text-blue-100">
            {reservation.domain}
          </Text>
        </View>

        <View className="flex-row gap-3">
          {whatsappLink ? (
            <Pressable
              accessibilityHint="Ouvre une conversation WhatsApp avec le client"
              accessibilityRole="link"
              className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 active:bg-emerald-700"
              onPress={() => void openWhatsapp()}
            >
              <MessageCircle color="#ffffff" size={18} />
              <Text className="font-semibold text-white">Contacter</Text>
            </Pressable>
          ) : null}
          {/* Pas de ticket pour une réservation annulée, sans le droit de voir les finances, ni hors ligne
              (l'écran du ticket le demande au serveur). */}
          {canSeeFinances && reservation.status !== "annulé" && !isOfflineCopy ? (
            <Pressable
              accessibilityRole="button"
              className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-3 active:bg-slate-700"
              onPress={() => router.push(`/reservation/${reservation.id}/ticket`)}
            >
              <Ticket color="#ffffff" size={18} />
              <Text className="font-semibold text-white">Voir le ticket</Text>
            </Pressable>
          ) : null}
        </View>

        {evenementAgenda ? (
          <Pressable
            accessibilityHint="Ouvre l’agenda du téléphone avec le tournage prérempli"
            accessibilityRole="button"
            className="min-h-12 flex-row items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-3 active:bg-slate-800"
            onPress={() => void addToAgenda()}
          >
            <CalendarPlus color="#93c5fd" size={18} />
            <Text className="font-semibold text-blue-200">Ajouter à l’agenda</Text>
          </Pressable>
        ) : null}

        <View className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
          <Text className="text-sm font-medium text-slate-400">
            STATUT ACTUEL
          </Text>
          <Text className="mt-2 text-xl font-bold text-white">
            {statusLabel}
          </Text>
          {allowedStatuses.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              className="mt-4 min-h-12 items-center justify-center rounded-xl bg-slate-800 py-3 active:bg-slate-700"
              disabled={isUpdatingStatus}
              onPress={() => setIsStatusOpen(true)}
            >
              <Text className="font-semibold text-blue-300">
                {isUpdatingStatus ? "Mise à jour…" : "Faire évoluer le statut"}
              </Text>
            </Pressable>
          ) : canChangeStatus && reservation.status === ANNULE ? (
            <Text className="mt-3 text-sm text-slate-400">
              Réservation annulée : seule l’administration peut la rétablir.
            </Text>
          ) : null}
        </View>

        {error ? <Text className="text-rose-300">{error}</Text> : null}

        <View className="gap-3 rounded-3xl border border-slate-800 bg-slate-900 p-5">
          <View className="flex-row justify-between">
            <Text className="text-slate-400">Catégorie</Text>
            <Text
              className={
                typeLabel ? "font-semibold text-white" : "text-slate-500"
              }
            >
              {typeLabel ?? "Non renseigné"}
            </Text>
          </View>
          {canSeeFinances ? (
            <>
              <View className="flex-row justify-between">
                <Text className="text-slate-400">Pack</Text>
                <Text className="font-semibold text-white">
                  {reservation.pack ? packLabel(packs, reservation.pack) : "–"}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-slate-400">Montant</Text>
                <Text className="font-semibold text-white">
                  {reservation.amount} {reservation.devise}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-slate-400">Paiement</Text>
                <Text className="font-semibold text-white">
                  {reservation.payment_method}
                </Text>
              </View>
            </>
          ) : null}
          <View className="h-px bg-slate-800" />
          <View className="flex-row justify-between">
            <Text className="text-slate-400">Tournage</Text>
            <Text className="font-semibold text-white">
              {reservation.date_of_shooting} · {reservation.time}
            </Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-slate-400">Publication</Text>
            <Text className="font-semibold text-white">
              {reservation.date_of_publication}
            </Text>
          </View>
          <View className="h-px bg-slate-800" />
          <View className="flex-row justify-between">
            <Text className="text-slate-400">Téléphone</Text>
            <Text className="font-semibold text-white">
              {formatPhoneNumber(reservation.phone_number, countries)}
            </Text>
          </View>
        </View>
      </ScrollView>

      <Modal
        transparent
        animationType="slide"
        visible={allowedStatuses.length > 0 && isStatusOpen}
        onRequestClose={() => setIsStatusOpen(false)}
      >
        <View className="flex-1 justify-end bg-black/60">
          <Pressable
            className="absolute inset-0"
            onPress={() => setIsStatusOpen(false)}
          />
          <View className="gap-2 rounded-t-3xl bg-slate-900 p-6">
            <Text className="text-xl font-bold text-white">
              Nouveau statut
            </Text>
            <Text className="mb-2 text-sm text-slate-400">
              Actuellement : {statusLabel}
            </Text>
            {allowedStatuses.map((value) => {
              const isNext = value === nextStep;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityHint={isNext ? "Étape suivante" : undefined}
                  className={`flex-row items-center justify-between rounded-xl px-4 py-4 ${
                    isNext
                      ? "bg-blue-600 active:bg-blue-700"
                      : "bg-slate-800 active:bg-slate-700"
                  }`}
                  disabled={isUpdatingStatus}
                  onPress={() => void updateStatus(value)}
                >
                  <Text className="font-medium text-white">
                    {statutLabel(value)}
                  </Text>
                  {isNext ? (
                    <Text className="text-xs font-semibold uppercase text-blue-100">
                      Étape suivante
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
            <Pressable
              accessibilityRole="button"
              className="mt-2 min-h-12 items-center justify-center rounded-xl"
              onPress={() => setIsStatusOpen(false)}
            >
              <Text className="font-semibold text-slate-300">Fermer</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

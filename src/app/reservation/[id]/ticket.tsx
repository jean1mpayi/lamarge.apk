/**
 * Ticket d'une réservation, à envoyer au client (WhatsApp…) : carte au format story 540 × 960, mise à
 * l'échelle de l'écran, exportée en PNG 1080 × 1920 et ouverte dans le menu de partage du téléphone.
 * L'image partagée vient d'une copie de la carte dessinée directement à 1080 px de large, cachée sous
 * l'écran : agrandir la carte visible (environ 1 000 px sur un téléphone courant, 650 px sur un écran
 * peu dense) donnerait une image floue.
 *
 * Toutes les données viennent du serveur (`GET reservations/<id>/ticket/`) : libellés, référence,
 * coordonnées et logo de La Marge (modifiables dans « Configuration du site » de l'admin).
 */
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk";
import { Image } from "expo-image";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { Check, Globe, Mail, MapPin, Share2 } from "lucide-react-native";
import { type Ref, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type TextStyle,
} from "react-native";
import Svg, { Line } from "react-native-svg";
import { captureRef } from "react-native-view-shot";

import api from "@/api";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { useAcces, useAuth } from "@/context/auth-context";
import { formatMoney, shortDateLabel } from "@/format";
import { formatPhoneNumber, useCountries } from "@/phone";

type Ticket = {
  reference: string;
  nom: string;
  categorie: string | null;
  domaine: string;
  pack: string;
  montant: string;
  devise: string;
  paiement: string;
  date_tournage: string;
  heure_tournage: string;
  date_publication: string;
  telephone: string;
  statut: { code: string; label: string };
  contact: { site: string; email: string; adresse: string };
  logo: string | null;
};

/** Couleurs de la maquette du ticket. */
const COLORS = {
  accent: "#2563EB",
  background: "#070B16",
  ticket: "#111827",
  text: "#F9FAFB",
  muted: "#9CA3AF",
  link: "#93C5FD",
  contact: "#D1D5DB",
  divider: "#1F2937",
  cut: "#334155",
  bar: "#E5E7EB",
};

/** Pastille du statut : mêmes teintes que la liste des réservations, en version sombre. */
const STATUS_COLORS: Record<string, { background: string; text: string }> = {
  payé: { background: "#022C22", text: "#6EE7B7" },
  a_tourner: { background: "#451A03", text: "#FCD34D" },
  a_monter: { background: "#2E1065", text: "#C4B5FD" },
  a_valider: { background: "#082F49", text: "#7DD3FC" },
  a_publier: { background: "#431407", text: "#FDBA74" },
  publié: { background: "#022C22", text: "#6EE7B7" },
};
const NEUTRAL_STATUS = { background: "#1E293B", text: "#CBD5E1" };

const CARD_WIDTH = 540;
const CARD_HEIGHT = 960;
/** Image partagée : 1080 × 1920 px (Full HD), le format story de WhatsApp. */
const EXPORT_WIDTH = 1080;
const EXPORT_HEIGHT = 1920;
/** La copie exportée, en points : la densité de l'écran la ramène à 1080 px de large. */
const exportCardWidth = () => EXPORT_WIDTH / PixelRatio.get();
/**
 * Taille demandée à react-native-view-shot (version 5) : en pixels sur Android, en points sur iOS
 * (multipliés ensuite par la densité). Diviser par la densité sur Android donnait une image de
 * 384 × 682 px, floue une fois partagée.
 */
const captureSize = () =>
  Platform.OS === "android"
    ? { width: EXPORT_WIDTH, height: EXPORT_HEIGHT }
    : { width: EXPORT_WIDTH / PixelRatio.get(), height: EXPORT_HEIGHT / PixelRatio.get() };

/** Code-barres décoratif, propre à chaque référence (même principe que la maquette HTML). */
function barcodeWidths(seed: string) {
  let hash = 0;
  for (const character of seed) {
    hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  }
  const widths: number[] = [];
  for (let index = 0; index < 70; index += 1) {
    hash = (Math.imul(hash, 1103515245) + 12345) >>> 0;
    widths.push(1 + ((hash >>> 16) % 4));
  }
  return widths;
}

export default function ReservationTicketScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const reservationId = Array.isArray(id) ? id[0] : id;
  const { accessToken, isRestoringSession } = useAuth();
  const acces = useAcces((droits) => droits.reservations.voir && droits.voir_finances);
  const countries = useCountries();
  const { width: screenWidth } = useWindowDimensions();
  const exportRef = useRef<View>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useEffect(() => {
    if (!accessToken || !reservationId) return;
    let isActive = true;
    api
      .get<Ticket>(`reservations/${reservationId}/ticket/`)
      .then(({ data }) => {
        if (isActive) setTicket(data);
      })
      .catch((requestError: unknown) => {
        if (isActive) {
          setError(
            getApiErrorMessage(requestError, "Impossible de charger le ticket."),
          );
        }
      });
    return () => {
      isActive = false;
    };
  }, [accessToken, reservationId]);

  const shareTicket = async () => {
    if (!ticket) return;
    setIsSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        appToast.error({
          title: "Partage indisponible",
          message: "Cet appareil ne permet pas de partager une image.",
        });
        return;
      }
      const uri = await captureRef(exportRef, {
        format: "png",
        quality: 1,
        result: "tmpfile",
        ...captureSize(),
      });
      await Sharing.shareAsync(uri, {
        dialogTitle: `Ticket de ${ticket.nom}`,
        mimeType: "image/png",
        UTI: "public.png",
      });
    } catch {
      appToast.error({
        title: "Partage impossible",
        message: "L’image du ticket n’a pas pu être créée.",
      });
    } finally {
      setIsSharing(false);
    }
  };

  if (isRestoringSession) return null;
  if (!accessToken) return <Redirect href="/login" />;
  // Écran de gestion : rien tant que les droits ne sont pas connus, puis retour à l'accueil sans le droit.
  if (acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;

  if (error || !ticket || !(fontsLoaded || fontError)) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950 px-6">
        {error ? (
          <>
            <Text className="text-center text-slate-300">{error}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-5 rounded-xl bg-slate-800 px-4 py-3"
              onPress={() => router.back()}
            >
              <Text className="font-semibold text-white">Retour</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator color="#60a5fa" size="large" />
        )}
      </View>
    );
  }

  // À l'écran, la carte garde les proportions de la maquette (540 × 960) à la largeur de l'écran.
  const cardWidth = Math.min(screenWidth - 32, CARD_WIDTH);
  const phone = formatPhoneNumber(ticket.telephone, countries);
  const useSystemFont = Boolean(fontError);

  return (
    <View className="flex-1 bg-slate-950">
      {/* Copie de l'image partagée, à 1080 px de large : dessinée sous l'écran (la page, opaque, la
          recouvre) et cachée aux lecteurs d'écran. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        <TicketCard
          phone={phone}
          ref={exportRef}
          ticket={ticket}
          useSystemFont={useSystemFont}
          width={exportCardWidth()}
        />
      </View>
      <ScrollView
        className="flex-1 bg-slate-950"
        contentContainerClassName="items-center gap-5 px-4 pb-10 pt-4"
      >
        <View className="w-full flex-row items-center justify-between">
          <Pressable
            accessibilityRole="button"
            className="rounded-xl bg-slate-800 px-4 py-3"
            onPress={() => router.back()}
          >
            <Text className="font-semibold text-white">Retour</Text>
          </Pressable>
          <Text className="text-lg font-bold text-white">Ticket</Text>
        </View>

        <TicketCard
          phone={phone}
          ticket={ticket}
          useSystemFont={useSystemFont}
          width={cardWidth}
        />

        <Pressable
          accessibilityRole="button"
          className="min-h-12 flex-row items-center gap-2 rounded-full bg-white px-6 py-3 active:opacity-80"
          disabled={isSharing}
          onPress={() => void shareTicket()}
        >
          {isSharing ? (
            <ActivityIndicator color="#111827" />
          ) : (
            <Share2 color="#111827" size={18} />
          )}
          <Text className="font-semibold text-slate-900">
            {isSharing ? "Préparation…" : "Partager le ticket"}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

/** La carte du ticket, dessinée à la largeur demandée (toutes les mesures suivent la maquette 540 × 960). */
function TicketCard({
  ticket,
  width: cardWidth,
  phone,
  useSystemFont,
  ref,
}: {
  ticket: Ticket;
  width: number;
  phone: string;
  useSystemFont: boolean;
  ref?: Ref<View>;
}) {
  const k = cardWidth / CARD_WIDTH;
  const size = (value: number) => value * k;
  const font = (
    family: string,
    fontSize: number,
    extra: TextStyle = {},
  ): TextStyle => ({
    // Polices non chargées : police du système, à la même graisse (« _700Bold » → 700).
    ...(useSystemFont
      ? { fontWeight: (family.match(/_(\d00)/)?.[1] ?? "400") as TextStyle["fontWeight"] }
      : { fontFamily: family }),
    fontSize: size(fontSize),
    color: COLORS.text,
    ...extra,
  });
  const label = font("Inter_600SemiBold", 12, {
    color: COLORS.muted,
    letterSpacing: size(12 * 0.12),
    textTransform: "uppercase",
  });
  const value = font("Inter_600SemiBold", 18);
  const statusColors = STATUS_COLORS[ticket.statut.code] ?? NEUTRAL_STATUS;
  const ticketWidth = cardWidth - size(32) * 2;
  const isLongName = ticket.nom.length > 14;

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width: cardWidth,
        height: size(CARD_HEIGHT),
        paddingVertical: size(36),
        paddingHorizontal: size(32),
        backgroundColor: COLORS.background,
        gap: size(20),
      }}
    >
      <View className="flex-row items-center justify-between">
        {ticket.logo ? (
          <Image
            accessibilityLabel="La Marge"
            contentFit="contain"
            contentPosition="left"
            source={{ uri: ticket.logo }}
            style={{ height: size(60), width: size(200) }}
          />
        ) : (
          <Text style={font("SpaceGrotesk_700Bold", 28)}>La Marge</Text>
        )}
        <Text style={font("Inter_400Regular", 13, { color: COLORS.muted })}>
          Ticket de réservation
        </Text>
      </View>

      <View
        style={{
          flexGrow: 1,
          borderRadius: size(28),
          overflow: "hidden",
          backgroundColor: COLORS.ticket,
        }}
      >
        {/* Bandeau */}
        <View
          style={{
            backgroundColor: COLORS.accent,
            paddingTop: size(32),
            paddingHorizontal: size(30),
            paddingBottom: size(36),
            gap: size(14),
          }}
        >
          <View className="flex-row items-center" style={{ gap: size(8) }}>
            <Check color="#ffffff" size={size(16)} strokeWidth={2.5} />
            <Text
              style={font("Inter_600SemiBold", 13, {
                color: "#ffffff",
                letterSpacing: size(13 * 0.12),
              })}
            >
              RÉSERVATION CONFIRMÉE
            </Text>
          </View>
          <Text
            style={font("SpaceGrotesk_700Bold", isLongName ? 42 : 56, {
              color: "#ffffff",
              lineHeight: size(isLongName ? 44 : 58),
              letterSpacing: size((isLongName ? 42 : 56) * -0.02),
            })}
          >
            {ticket.nom}
          </Text>
          <View className="flex-row flex-wrap" style={{ gap: size(8) }}>
            {[ticket.categorie ?? ticket.domaine, `Pack ${ticket.pack}`].map(
              (chip) => (
                <View
                  key={chip}
                  style={{
                    paddingVertical: size(6),
                    paddingHorizontal: size(14),
                    borderRadius: 999,
                    backgroundColor: "rgba(255, 255, 255, 0.18)",
                  }}
                >
                  <Text
                    style={font("Inter_500Medium", 14, { color: "#ffffff" })}
                  >
                    {chip}
                  </Text>
                </View>
              ),
            )}
          </View>
        </View>

        {/* Ligne de découpe, avec les deux encoches */}
        <View style={{ height: size(2) }}>
          <Svg height={size(2)} width={ticketWidth}>
            <Line
              stroke={COLORS.cut}
              strokeDasharray={`${size(6)},${size(6)}`}
              strokeWidth={size(2)}
              x1={0}
              x2={ticketWidth}
              y1={size(1)}
              y2={size(1)}
            />
          </Svg>
          {[{ left: -size(16) }, { right: -size(16) }].map((side, index) => (
            <View
              key={index}
              style={{
                position: "absolute",
                top: -size(16),
                width: size(32),
                height: size(32),
                borderRadius: size(16),
                backgroundColor: COLORS.background,
                ...side,
              }}
            />
          ))}
        </View>

        {/* Détails */}
        <View style={{ padding: size(30), gap: size(26) }}>
          <View style={{ gap: size(6) }}>
            <Text style={label}>Tournage</Text>
            <Text
              style={font("SpaceGrotesk_700Bold", 34, { lineHeight: size(38) })}
            >
              {shortDateLabel(ticket.date_tournage)}
            </Text>
            <Text
              style={font("Inter_600SemiBold", 20, { color: COLORS.link })}
            >
              à {ticket.heure_tournage.replace(":", "h")}
            </Text>
          </View>

          <View className="flex-row flex-wrap" style={{ rowGap: size(22) }}>
            {[
              { title: "Publication", text: shortDateLabel(ticket.date_publication) },
              { title: "Statut", text: ticket.statut.label, isStatus: true },
              {
                title: "Montant",
                text: `${formatMoney(ticket.montant)} ${ticket.devise}`,
              },
              { title: "Paiement", text: ticket.paiement },
            ].map((field) => (
              <View
                key={field.title}
                style={{ width: "50%", gap: size(4), paddingRight: size(16) }}
              >
                <Text style={label}>{field.title}</Text>
                {field.isStatus ? (
                  <View
                    style={{
                      alignSelf: "flex-start",
                      paddingVertical: size(3),
                      paddingHorizontal: size(12),
                      borderRadius: 999,
                      backgroundColor: statusColors.background,
                    }}
                  >
                    <Text
                      style={font("Inter_600SemiBold", 15, {
                        color: statusColors.text,
                      })}
                    >
                      {field.text}
                    </Text>
                  </View>
                ) : (
                  <Text style={value}>{field.text}</Text>
                )}
              </View>
            ))}
          </View>

          <View style={{ gap: size(4) }}>
            <Text style={label}>Téléphone</Text>
            <Text style={value}>
              {phone}
            </Text>
          </View>
        </View>

        {/* Coordonnées de La Marge */}
        <View
          style={{
            marginTop: "auto",
            marginHorizontal: size(30),
            paddingTop: size(20),
            paddingBottom: size(22),
            borderTopWidth: 1,
            borderTopColor: COLORS.divider,
            gap: size(10),
          }}
        >
          {[
            { Icon: Globe, text: ticket.contact.site },
            { Icon: Mail, text: ticket.contact.email },
            { Icon: MapPin, text: ticket.contact.adresse },
          ].map(({ Icon, text }) => (
            <View
              key={text}
              className="flex-row items-start"
              style={{ gap: size(10) }}
            >
              <Icon color={COLORS.link} size={size(16)} strokeWidth={2} />
              <Text
                style={font("Inter_400Regular", 14, {
                  color: COLORS.contact,
                  lineHeight: size(14 * 1.4),
                  flexShrink: 1,
                })}
              >
                {text}
              </Text>
            </View>
          ))}
        </View>

        {/* Code-barres et référence */}
        <View
          style={{
            paddingHorizontal: size(30),
            paddingBottom: size(26),
            gap: size(8),
          }}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              height: size(44),
              flexDirection: "row",
              gap: size(3),
              opacity: 0.85,
            }}
          >
            {barcodeWidths(ticket.reference).map((barWidth, index) => (
              <View
                key={index}
                style={{ width: size(barWidth), backgroundColor: COLORS.bar }}
              />
            ))}
          </View>
          <View className="flex-row justify-between">
            <Text style={font("Inter_400Regular", 12, { color: COLORS.muted })}>
              N° {ticket.reference}
            </Text>
            <Text style={font("Inter_400Regular", 12, { color: COLORS.muted })}>
              Présentez ce ticket le jour J
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

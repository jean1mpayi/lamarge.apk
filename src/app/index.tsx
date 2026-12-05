import { Redirect, router, useFocusEffect } from "expo-router";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Eye,
  EyeOff,
  FileCheck2,
  Ticket,
  WifiOff,
} from "lucide-react-native";
import { type ReactNode, useCallback, useState } from "react";
import { isAxiosError } from "axios";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

import { PressableScale } from "@/components/pressable-scale";
import { getApiErrorMessage } from "@/components/toast";
import { useAuth, useDroits } from "@/context/auth-context";
import { estRedactionSeulement } from "@/droits";
import { shortSchedule, whenLabel } from "@/events";
import {
  dayChip,
  formatMoney,
  fromIsoDate,
  longDayLabel,
  relativeDayLabel,
  shortTime,
} from "@/format";
import {
  type HomeReservation,
  type HomeSummary,
  loadHomeSummary,
  mergeWhenOffline,
  PRODUCTION_STAGES,
  UPCOMING_DAYS,
  verifyBalancePin,
} from "@/home";

const statusStyles: Record<
  string,
  { label: string; text: string; background: string; dot: string }
> = {
  payé: { label: "Payé", text: "text-emerald-300", background: "bg-emerald-400/15", dot: "bg-emerald-400" },
  a_tourner: { label: "À tourner", text: "text-amber-300", background: "bg-amber-400/15", dot: "bg-amber-400" },
  a_monter: { label: "À monter", text: "text-violet-300", background: "bg-violet-400/15", dot: "bg-violet-400" },
  a_valider: { label: "À valider", text: "text-sky-300", background: "bg-sky-400/15", dot: "bg-sky-400" },
  a_publier: { label: "À publier", text: "text-orange-300", background: "bg-orange-400/15", dot: "bg-orange-400" },
  publié: { label: "Publié", text: "text-emerald-300", background: "bg-emerald-400/15", dot: "bg-emerald-400" },
  annulé: { label: "Annulé", text: "text-rose-300", background: "bg-rose-400/15", dot: "bg-rose-400" },
};

const tabular = { fontVariant: ["tabular-nums" as const] };

function greeting(now: Date) {
  const hour = now.getHours();
  return hour >= 18 || hour < 4 ? "Bonsoir" : "Bonjour";
}

function plural(count: number, word: string) {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

export default function HomeScreen() {
  const { accessToken, isRestoringSession, profil } = useAuth();
  const droits = useDroits();
  // Rien n'est demandé au serveur avant de connaître les droits du compte (sinon : des refus inutiles).
  const hasProfil = profil !== null;
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [isBalanceVisible, setIsBalanceVisible] = useState(false);
  const [isPinModalVisible, setIsPinModalVisible] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  const loadHome = useCallback(async (isActive: () => boolean) => {
    const result = await loadHomeSummary(droits);
    if (!isActive()) return;
    // Hors ligne, les derniers blocs connus restent affichés.
    setSummary((previous) =>
      result.offline ? mergeWhenOffline(previous, result.summary) : result.summary,
    );
    setIsOffline(result.offline);
    setNow(new Date());
  }, [droits]);

  useFocusEffect(
    useCallback(() => {
      if (!accessToken || !hasProfil) return;
      let isActive = true;
      void loadHome(() => isActive);
      return () => {
        isActive = false;
        // Les soldes se masquent à nouveau dès qu'on quitte l'accueil.
        setIsBalanceVisible(false);
      };
    }, [accessToken, hasProfil, loadHome]),
  );

  const refresh = async () => {
    setIsRefreshing(true);
    await loadHome(() => true);
    setIsRefreshing(false);
  };

  const closePinModal = () => {
    setIsPinModalVisible(false);
    setPinInput("");
    setPinError(null);
  };

  // Le code est vérifié par le serveur (variable d'environnement SOLDES_PIN), qui renvoie alors les soldes à jour.
  const confirmBalancePin = async () => {
    if (isVerifyingPin) return;
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError("Saisissez les 4 chiffres du code.");
      return;
    }
    setIsVerifyingPin(true);
    setPinError(null);
    try {
      const comptes = await verifyBalancePin(pinInput);
      setSummary((current) => (current ? { ...current, comptes } : current));
      setIsBalanceVisible(true);
      closePinModal();
    } catch (error) {
      setPinInput("");
      setPinError(
        isAxiosError(error) && error.response?.status === 429
          ? "Trop d’essais. Réessayez dans une minute."
          : getApiErrorMessage(error, "Vérification impossible. Réessayez."),
      );
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const toggleBalance = () => {
    if (isBalanceVisible) {
      setIsBalanceVisible(false);
      return;
    }
    setPinInput("");
    setPinError(null);
    setIsPinModalVisible(true);
  };

  if (isRestoringSession) return null;
  if (!accessToken) return <Redirect href="/login" />;
  if (!summary) return <HomeSkeleton />;

  const {
    comptes,
    aujourdhui,
    semaine,
    production,
    dernieres_transactions: transactions,
    articles_a_valider: pendingArticles,
    mes_articles: myArticles,
    prochain_evenement: nextEvent,
  } = summary;
  const hasTodo = (pendingArticles ?? 0) > 0 || nextEvent !== null;
  // Rédaction (Journaliste, Journaliste certifié, Rédacteur en chef) : l'accueil commence par ses articles,
  // comme l'espace journaliste du site. Ailleurs, le bloc ne s'affiche que pour qui a déjà écrit.
  const redactionOnly = estRedactionSeulement(droits);
  const myArticlesTotal = myArticles
    ? myArticles.publies + myArticles.en_attente + myArticles.brouillons
    : 0;
  const showMyArticles =
    droits.articles.rediger && (redactionOnly || myArticlesTotal > 0);
  const openMyArticles = () =>
    router.push({ pathname: "/articles", params: { onglet: "mes" } });
  const myArticlesSection = showMyArticles ? (
    <Section
      actionLabel="Tout voir"
      onAction={openMyArticles}
      subtitle="Vos articles écrits sur le site"
      title="Mes articles"
    >
      {myArticles === null ? (
        <EmptyCard text="Impossible de charger vos articles." />
      ) : (
        <View className="gap-3">
          {[
            [
              { label: "Publiés", value: myArticles.publies, dot: "bg-emerald-400" },
              { label: "En attente", value: myArticles.en_attente, dot: "bg-amber-400" },
            ],
            [
              { label: "Brouillons", value: myArticles.brouillons, dot: "bg-slate-400" },
              { label: "Lecteurs", value: myArticles.lecteurs, dot: "bg-blue-400" },
            ],
          ].map((row, rowIndex) => (
            <View className="flex-row gap-3" key={rowIndex}>
              {row.map(({ label, value, dot }) => (
                <PressableScale
                  accessibilityLabel={`${label} : ${value}`}
                  accessibilityRole="button"
                  className="rounded-3xl bg-slate-900 p-4"
                  key={label}
                  onPress={openMyArticles}
                  wrapperStyle={{ flex: 1 }}
                >
                  <View className="flex-row items-center gap-2">
                    <View className={`h-2 w-2 rounded-full ${dot}`} />
                    <Text className="text-sm font-medium text-slate-300">{label}</Text>
                  </View>
                  <Text
                    className="mt-2 text-3xl font-extrabold tracking-tight text-white"
                    style={tabular}
                  >
                    {value}
                  </Text>
                </PressableScale>
              ))}
            </View>
          ))}
          {myArticlesTotal === 0 ? (
            <EmptyCard text="Aucun article pour l’instant : écrivez votre premier article sur le site." />
          ) : null}
        </View>
      )}
    </Section>
  ) : null;

  return (
    <>
      <ScrollView
        className="flex-1 bg-slate-950"
        contentContainerClassName="gap-7 px-5 pb-16 pt-5"
        refreshControl={
          <RefreshControl
            colors={["#60a5fa"]}
            onRefresh={() => void refresh()}
            refreshing={isRefreshing}
            tintColor="#60a5fa"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View className="px-1">
          <Text className="text-sm font-semibold text-slate-400">
            {longDayLabel(now)}
          </Text>
          <Text
            accessibilityRole="header"
            className="mt-1 text-[34px] font-extrabold leading-[40px] tracking-tight text-white"
          >
            {greeting(now)}
          </Text>
        </View>

        {isOffline ? (
          <View className="flex-row items-center gap-3 rounded-2xl bg-amber-400/10 px-4 py-3">
            <WifiOff color="#fcd34d" size={18} />
            <Text className="flex-1 text-sm leading-5 text-amber-100">
              Hors ligne : les informations affichées peuvent dater.
            </Text>
          </View>
        ) : null}

        {/* Soldes : seulement pour les comptes qui ont le droit de les voir */}
        {droits.soldes ? (
          <View className="rounded-[28px] bg-blue-600 p-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-semibold uppercase tracking-widest text-blue-100">
                Soldes des comptes
              </Text>
              <PressableScale
                accessibilityLabel={
                  isBalanceVisible ? "Masquer les soldes" : "Afficher les soldes"
                }
                accessibilityRole="button"
                className="h-11 w-11 items-center justify-center rounded-full bg-white/15"
                hitSlop={6}
                onPress={toggleBalance}
              >
                {isBalanceVisible ? (
                  <EyeOff color="#ffffff" size={20} />
                ) : (
                  <Eye color="#ffffff" size={20} />
                )}
              </PressableScale>
            </View>

            {comptes && comptes.length > 0 ? (
              comptes.map((compte, index) => (
                <View
                  accessible
                  accessibilityLabel={
                    isBalanceVisible
                      ? `${compte.devise_label} : ${formatMoney(compte.solde)} ${compte.devise}`
                      : `${compte.devise_label} : solde masqué`
                  }
                  className={index > 0 ? "mt-4 border-t border-white/15 pt-4" : "mt-3"}
                  key={compte.devise}
                >
                  <Text className="text-sm font-medium text-blue-100">
                    {compte.devise_label}
                  </Text>
                  <View className="mt-1 flex-row items-baseline gap-2">
                    <Text
                      adjustsFontSizeToFit
                      className="shrink text-[32px] font-extrabold tracking-tight text-white"
                      numberOfLines={1}
                      style={tabular}
                    >
                      {isBalanceVisible ? formatMoney(compte.solde) : "••••••"}
                    </Text>
                    <Text className="text-base font-bold text-blue-100">
                      {compte.devise}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text className="mt-3 leading-6 text-blue-50">
                {comptes === null
                  ? "Soldes indisponibles pour le moment. Tirez vers le bas pour réessayer."
                  : "Aucun compte."}
              </Text>
            )}

            {droits.transactions.voir ? (
              <PressableScale
                accessibilityRole="button"
                className="mt-5 min-h-12 flex-row items-center justify-between rounded-2xl bg-white/10 px-4"
                onPress={() => router.push("/transaction")}
              >
                <Text className="font-semibold text-white">
                  Historique des transactions
                </Text>
                <ChevronRight color="#ffffff" size={18} />
              </PressableScale>
            ) : null}
          </View>
        ) : null}

        {redactionOnly ? myArticlesSection : null}

        {/* Tournages et chaîne de production : seulement pour qui voit les réservations (pas la rédaction) */}
        {droits.reservations.voir ? (
        <>
        <Section
          subtitle={
            aujourdhui && aujourdhui.length > 0
              ? `${plural(aujourdhui.length, "tournage")} prévu${aujourdhui.length > 1 ? "s" : ""}`
              : undefined
          }
          title="Aujourd’hui"
        >
          {aujourdhui === null ? (
            <EmptyCard text="Impossible de charger les réservations." />
          ) : aujourdhui.length === 0 ? (
            <EmptyCard text="Aucun tournage prévu aujourd’hui." />
          ) : (
            <GroupedList>
              {aujourdhui.map((reservation, index) => (
                <ListRow
                  first={index === 0}
                  key={reservation.id}
                  onPress={() => router.push(`/reservation/${reservation.id}`)}
                >
                  <Text className="w-14 text-lg font-bold text-white" style={tabular}>
                    {shortTime(reservation.time)}
                  </Text>
                  <ReservationText reservation={reservation} />
                  <StatusPill status={reservation.status} />
                </ListRow>
              ))}
            </GroupedList>
          )}
        </Section>

        <Section
          actionLabel="Planning"
          onAction={() => router.push("/reservation")}
          subtitle="Du paiement à la mise en ligne"
          title="Production"
        >
          <View className="gap-3">
            {[
              PRODUCTION_STAGES.slice(0, 2),
              PRODUCTION_STAGES.slice(2, 4),
              PRODUCTION_STAGES.slice(4),
            ].map((row, rowIndex) => (
              <View className="flex-row gap-3" key={rowIndex}>
                {row.map(({ status, hint }) => {
                  const style = statusStyles[status];
                  const count = production ? production[status] : null;
                  return (
                    <PressableScale
                      accessibilityLabel={`${style.label}, ${hint} : ${count ?? "indisponible"}`}
                      accessibilityRole="button"
                      className="rounded-3xl bg-slate-900 p-4"
                      key={status}
                      onPress={() => router.push("/reservation")}
                      wrapperStyle={{ flex: 1 }}
                    >
                      <View className="flex-row items-center gap-2">
                        <View className={`h-2 w-2 rounded-full ${style.dot}`} />
                        <Text className="text-sm font-medium text-slate-300">
                          {style.label}
                        </Text>
                      </View>
                      <Text
                        className="mt-2 text-3xl font-extrabold tracking-tight text-white"
                        style={tabular}
                      >
                        {count ?? "–"}
                      </Text>
                      <Text className="mt-0.5 text-xs text-slate-500" numberOfLines={1}>
                        {hint}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            ))}
          </View>
        </Section>

        <Section
          actionLabel="Calendrier"
          onAction={() => router.push("/reservation")}
          subtitle={
            semaine
              ? `${plural(semaine.nb_tournages, "tournage")} · ${plural(semaine.nb_publications, "publication")} sur ${UPCOMING_DAYS} jours`
              : undefined
          }
          title="Cette semaine"
        >
          {semaine === null ? (
            <EmptyCard text="Impossible de charger les réservations." />
          ) : semaine.tournages.length === 0 ? (
            <EmptyCard text={`Aucun tournage dans les ${UPCOMING_DAYS} prochains jours.`} />
          ) : (
            <GroupedList>
              {semaine.tournages.map((reservation, index) => {
                const chip = dayChip(fromIsoDate(reservation.date_of_shooting));
                return (
                  <ListRow
                    first={index === 0}
                    key={reservation.id}
                    onPress={() => router.push(`/reservation/${reservation.id}`)}
                  >
                    <View className="h-12 w-12 items-center justify-center rounded-2xl bg-slate-800">
                      <Text className="text-[10px] font-bold tracking-widest text-blue-300">
                        {chip.weekday}
                      </Text>
                      <Text className="text-lg font-bold leading-5 text-white" style={tabular}>
                        {chip.day}
                      </Text>
                    </View>
                    <ReservationText
                      prefix={shortTime(reservation.time)}
                      reservation={reservation}
                    />
                    <StatusPill status={reservation.status} />
                  </ListRow>
                );
              })}
            </GroupedList>
          )}
        </Section>
        </>
        ) : null}

        {hasTodo ? (
          <Section title="À traiter">
            <GroupedList>
              {pendingArticles ? (
                <ListRow
                  first
                  onPress={() =>
                    router.push({ pathname: "/articles", params: { onglet: "validation" } })
                  }
                >
                  <IconBadge className="bg-amber-400/15">
                    <FileCheck2 color="#fcd34d" size={20} />
                  </IconBadge>
                  <View className="flex-1">
                    <Text className="font-semibold text-white">
                      {plural(pendingArticles, "article")} à valider
                    </Text>
                    <Text className="text-sm text-slate-400">
                      Publier ou renvoyer à l’auteur
                    </Text>
                  </View>
                  <ChevronRight color="#64748b" size={18} />
                </ListRow>
              ) : null}
              {nextEvent ? (
                <ListRow
                  first={!pendingArticles}
                  onPress={() =>
                    router.push({
                      pathname: "/evenements/[slug]",
                      params: { slug: nextEvent.slug },
                    })
                  }
                >
                  <IconBadge className="bg-blue-500/15">
                    <Ticket color="#93c5fd" size={20} />
                  </IconBadge>
                  <View className="flex-1">
                    <Text className="font-semibold text-white" numberOfLines={1}>
                      {nextEvent.title}
                    </Text>
                    <Text className="text-sm text-slate-400" numberOfLines={1}>
                      {[whenLabel(nextEvent, now), shortSchedule(nextEvent)]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                  <ChevronRight color="#64748b" size={18} />
                </ListRow>
              ) : null}
            </GroupedList>
          </Section>
        ) : null}

        {!redactionOnly && showMyArticles ? myArticlesSection : null}

        {droits.transactions.voir ? (
          <Section
            actionLabel="Tout voir"
            onAction={() => router.push("/transaction")}
            title="Dernières transactions"
          >
            {transactions === null ? (
              <EmptyCard text="Impossible de charger les transactions." />
            ) : transactions.length === 0 ? (
              <EmptyCard text="Aucune transaction enregistrée." />
            ) : (
              <GroupedList>
                {transactions.map((transaction, index) => {
                  const isIncome = transaction.transaction_type === "ajout";
                  return (
                    <ListRow
                      first={index === 0}
                      key={transaction.id}
                      onPress={() => router.push(`/transaction/${transaction.id}`)}
                    >
                      <IconBadge
                        className={isIncome ? "bg-emerald-400/15" : "bg-rose-400/15"}
                      >
                        {isIncome ? (
                          <ArrowDownLeft color="#6ee7b7" size={20} />
                        ) : (
                          <ArrowUpRight color="#fda4af" size={20} />
                        )}
                      </IconBadge>
                      <View className="flex-1">
                        <Text className="font-semibold text-white" numberOfLines={1}>
                          {transaction.detail || (isIncome ? "Ajout" : "Dépense")}
                        </Text>
                        <Text className="text-sm text-slate-400">
                          {relativeDayLabel(transaction.created_at, now)}
                        </Text>
                      </View>
                      <Text
                        className={`font-bold ${isIncome ? "text-emerald-300" : "text-rose-300"}`}
                        style={tabular}
                      >
                        {isBalanceVisible
                          ? `${isIncome ? "+" : "−"}${formatMoney(transaction.amount)} ${transaction.devise}`
                          : `•••• ${transaction.devise}`}
                      </Text>
                    </ListRow>
                  );
                })}
              </GroupedList>
            )}
          </Section>
        ) : null}
      </ScrollView>

      <Modal
        animationType="fade"
        onRequestClose={closePinModal}
        transparent
        visible={isPinModalVisible}
      >
        {/* Le contenu remonte au-dessus du clavier (y compris dans une Modal sur Android). */}
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View className="flex-1 items-center justify-center bg-black/70 px-6">
            <View className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-6">
              <Text className="text-xl font-bold text-white">
                Vérifier le code PIN
              </Text>
              <Text className="mt-2 leading-6 text-slate-400">
                Saisissez votre code à 4 chiffres pour afficher les soldes.
              </Text>
              <TextInput
                accessibilityLabel="Code PIN à quatre chiffres"
                autoComplete="off"
                autoFocus
                className="mt-5 rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-center text-2xl font-bold tracking-[12px] text-white"
                keyboardType="number-pad"
                maxLength={4}
                onChangeText={(value) => {
                  setPinInput(value.replace(/\D/g, ""));
                  setPinError(null);
                }}
                editable={!isVerifyingPin}
                onSubmitEditing={() => void confirmBalancePin()}
                placeholder="••••"
                placeholderTextColor="#64748b"
                secureTextEntry
                value={pinInput}
              />
              {pinError ? (
                <Text
                  accessibilityRole="alert"
                  className="mt-3 text-center text-sm text-rose-300"
                >
                  {pinError}
                </Text>
              ) : null}
              <View className="mt-5 flex-row gap-3">
                <PressableScale
                  accessibilityRole="button"
                  className="min-h-12 items-center justify-center rounded-xl bg-slate-800 px-4"
                  onPress={closePinModal}
                  wrapperStyle={{ flex: 1 }}
                >
                  <Text className="font-semibold text-slate-200">Annuler</Text>
                </PressableScale>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ busy: isVerifyingPin, disabled: isVerifyingPin }}
                  className="min-h-12 items-center justify-center rounded-xl bg-blue-600 px-4"
                  disabled={isVerifyingPin}
                  onPress={() => void confirmBalancePin()}
                  wrapperStyle={{ flex: 1 }}
                >
                  {isVerifyingPin ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text className="font-semibold text-white">Valider</Text>
                  )}
                </PressableScale>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

// --- Briques d'interface --------------------------------------------------------------

function Section({
  actionLabel,
  children,
  onAction,
  subtitle,
  title,
}: {
  actionLabel?: string;
  children: ReactNode;
  onAction?: () => void;
  subtitle?: string;
  title: string;
}) {
  return (
    <View className="gap-3">
      <View className="flex-row items-end justify-between gap-3 px-1">
        <View className="flex-1">
          <Text
            accessibilityRole="header"
            className="text-xl font-bold tracking-tight text-white"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text className="mt-0.5 text-sm text-slate-400">{subtitle}</Text>
          ) : null}
        </View>
        {actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            className="min-h-11 justify-center"
            hitSlop={8}
            onPress={onAction}
          >
            <Text className="font-semibold text-blue-300">{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function GroupedList({ children }: { children: ReactNode }) {
  return <View className="overflow-hidden rounded-3xl bg-slate-900">{children}</View>;
}

/** Ligne de liste : surlignage immédiat à l'appui, séparateur fin entre les lignes. */
function ListRow({
  children,
  first,
  onPress,
}: {
  children: ReactNode;
  first: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className={`min-h-16 flex-row items-center gap-3 px-4 py-3 active:bg-slate-800 ${first ? "" : "border-t border-slate-800"}`}
      onPress={onPress}
    >
      {children}
    </Pressable>
  );
}

function ReservationText({
  prefix,
  reservation,
}: {
  prefix?: string;
  reservation: HomeReservation;
}) {
  return (
    <View className="flex-1">
      <Text className="font-semibold text-white" numberOfLines={1}>
        {reservation.name}
      </Text>
      <Text className="text-sm text-slate-400" numberOfLines={1}>
        {[prefix, reservation.domain].filter(Boolean).join(" · ")}
      </Text>
    </View>
  );
}

function StatusPill({ status }: { status: string }) {
  const style = statusStyles[status];
  return (
    <View className={`rounded-full px-2.5 py-1 ${style?.background ?? "bg-slate-800"}`}>
      <Text className={`text-xs font-bold ${style?.text ?? "text-slate-300"}`}>
        {style?.label ?? status}
      </Text>
    </View>
  );
}

function IconBadge({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  return (
    <View className={`h-10 w-10 items-center justify-center rounded-full ${className}`}>
      {children}
    </View>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <View className="rounded-3xl bg-slate-900 px-4 py-5">
      <Text className="text-slate-400">{text}</Text>
    </View>
  );
}

/** Ébauche statique pendant le premier chargement : la mise en page apparaît tout de suite. */
function HomeSkeleton() {
  return (
    <View
      accessibilityLabel="Chargement de l’accueil"
      accessible
      className="flex-1 gap-7 bg-slate-950 px-5 pt-5"
    >
      <View className="gap-2 px-1">
        <View className="h-4 w-40 rounded-full bg-slate-800" />
        <View className="h-9 w-44 rounded-xl bg-slate-800" />
      </View>
      <View className="h-60 rounded-[28px] bg-slate-900" />
      <View className="gap-3">
        <View className="h-6 w-32 rounded-lg bg-slate-800" />
        <View className="h-20 rounded-3xl bg-slate-900" />
      </View>
      <View className="gap-3">
        <View className="h-6 w-28 rounded-lg bg-slate-800" />
        <View className="flex-row gap-3">
          <View className="h-24 flex-1 rounded-3xl bg-slate-900" />
          <View className="h-24 flex-1 rounded-3xl bg-slate-900" />
        </View>
      </View>
    </View>
  );
}

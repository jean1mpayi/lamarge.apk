/**
 * Accueil : soldes (src/components/balances-card.tsx, code PIN : balance-pin-modal.tsx), tournages, chaîne de
 * production, choses à traiter, articles et dernières transactions, selon les droits du compte. Données :
 * src/home.ts ; briques d'interface : src/components/home-ui.tsx.
 */
import { Redirect, router, useFocusEffect } from "expo-router";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  FileCheck2,
  Ticket,
  WifiOff,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";

import { BalancePinModal } from "@/components/balance-pin-modal";
import { BalancesCard } from "@/components/balances-card";
import {
  EmptyCard,
  GroupedList,
  HomeSkeleton,
  homeStatusStyles,
  IconBadge,
  ListRow,
  plural,
  ReservationText,
  Section,
  StatusPill,
  tabular,
} from "@/components/home-ui";
import { PressableScale } from "@/components/pressable-scale";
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
  type HomeSummary,
  loadHomeSummary,
  mergeWhenOffline,
  PRODUCTION_STAGES,
  UPCOMING_DAYS,
} from "@/home";

function greeting(now: Date) {
  const hour = now.getHours();
  return hour >= 18 || hour < 4 ? "Bonsoir" : "Bonjour";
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

  const toggleBalance = () => {
    if (isBalanceVisible) {
      setIsBalanceVisible(false);
      return;
    }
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
          <BalancesCard
            comptes={comptes}
            isVisible={isBalanceVisible}
            onToggle={toggleBalance}
            showTransactionsLink={droits.transactions.voir}
          />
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
                      const style = homeStatusStyles[status];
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

      <BalancePinModal
        onClose={() => setIsPinModalVisible(false)}
        onVerified={(nextComptes) => {
          setSummary((current) => (current ? { ...current, comptes: nextComptes } : current));
          setIsBalanceVisible(true);
          setIsPinModalVisible(false);
        }}
        visible={isPinModalVisible}
      />
    </>
  );
}

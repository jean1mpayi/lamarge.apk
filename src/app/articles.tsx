import { Redirect, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Eye, Heart, MessageCircle, Trash2 } from "lucide-react-native";

import {
  type Article,
  categoryLabel,
  confirmDelete,
  confirmReview,
  deleteArticle,
  fetchArticles,
  fetchMyArticles,
  fetchPendingArticles,
  isNotFoundError,
  REVIEW_UNAVAILABLE,
  reviewArticle,
  reviewErrorMessage,
  type ReviewDecision,
  shortDate,
  statusInfo,
} from "@/articles";
import { ArticleReviewActions } from "@/components/article-review-actions";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { useAcces, useAuth, useDroits } from "@/context/auth-context";
import { type Droits, estRedactionSeulement } from "@/droits";

/** Onglets de l'écran, comme les pages du site : « Mes articles » (/blog/dashboard/), les articles publiés,
 * « À valider » (/blog/validation/). Chacun avec le droit qui l'affiche. */
type ArticlesTab = "mes" | "articles" | "validation";

const TAB_RULES: Record<ArticlesTab, (droits: Droits) => boolean> = {
  mes: (droits) => droits.articles.rediger,
  articles: () => true,
  validation: (droits) => droits.articles.valider,
};

function isTab(value: unknown): value is ArticlesTab {
  return value === "mes" || value === "articles" || value === "validation";
}

type BusyState = { slug: string; action: ReviewDecision | "supprimer" } | null;

type ListState = { items: Article[]; error: string | null };

const EMPTY_LIST: ListState = { items: [], error: null };

export default function ArticlesScreen() {
  const { accessToken, isRestoringSession } = useAuth();
  const acces = useAcces((droits) => droits.articles.voir);
  if (isRestoringSession) return null;
  if (!accessToken) return <Redirect href="/login" />;
  if (acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;
  return <ArticlesContent />;
}

function ArticlesContent() {
  const droits = useDroits();
  const { onglet } = useLocalSearchParams<{ onglet?: string }>();
  const tabs = (Object.keys(TAB_RULES) as ArticlesTab[]).filter((value) =>
    TAB_RULES[value](droits),
  );
  // Onglet de départ : celui demandé par le lien (accueil, notification), sinon « Mes articles » pour la
  // rédaction, les articles publiés pour l'administration.
  const defaultTab: ArticlesTab =
    isTab(onglet) && tabs.includes(onglet)
      ? onglet
      : estRedactionSeulement(droits) && droits.articles.rediger
        ? "mes"
        : "articles";
  const [selectedTab, setTab] = useState<ArticlesTab | null>(null);
  const tab = selectedTab && tabs.includes(selectedTab) ? selectedTab : defaultTab;
  const [lists, setLists] = useState<Record<ArticlesTab, ListState>>({
    mes: EMPTY_LIST,
    articles: EMPTY_LIST,
    validation: EMPTY_LIST,
  });
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busy, setBusy] = useState<BusyState>(null);
  const canWrite = droits.articles.rediger;
  const canReview = droits.articles.valider;

  const loadAll = useCallback(
    async (isActive: () => boolean) => {
      // Pas de requête vers ce que le compte n'a pas le droit de voir : le serveur la refuserait.
      const [mine, published, pending] = await Promise.allSettled([
        canWrite ? fetchMyArticles() : Promise.resolve([]),
        fetchArticles(),
        canReview ? fetchPendingArticles() : Promise.resolve([]),
      ]);
      if (!isActive()) return;

      const toState = (
        result: PromiseSettledResult<Article[]>,
        message: (reason: unknown) => string,
      ): ListState =>
        result.status === "fulfilled"
          ? { items: result.value, error: null }
          : { items: [], error: message(result.reason) };

      setLists({
        mes: toState(mine, (reason) =>
          getApiErrorMessage(reason, "Impossible de charger vos articles."),
        ),
        articles: toState(published, (reason) =>
          getApiErrorMessage(reason, "Impossible de charger les articles."),
        ),
        validation: toState(pending, (reason) =>
          reviewErrorMessage(
            reason,
            "Impossible de charger les articles à valider.",
            REVIEW_UNAVAILABLE,
          ),
        ),
      });
      setHasLoaded(true);
    },
    [canReview, canWrite],
  );

  // Recharge à chaque retour sur l'écran (ex. après une décision prise depuis la fiche).
  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      void loadAll(() => isActive);
      return () => {
        isActive = false;
      };
    }, [loadAll]),
  );

  const removeFrom = (keys: ArticlesTab[], slug: string) =>
    setLists((current) => {
      const next = { ...current };
      for (const key of keys) {
        next[key] = {
          ...current[key],
          items: current[key].items.filter((item) => item.slug !== slug),
        };
      }
      return next;
    });

  const refresh = async () => {
    setIsRefreshing(true);
    await loadAll(() => true);
    setIsRefreshing(false);
  };

  const runReview = async (article: Article, decision: ReviewDecision) => {
    setBusy({ slug: article.slug, action: decision });
    try {
      await reviewArticle(article.slug, decision);
      removeFrom(["validation"], article.slug);
      appToast.success(
        decision === "approuver"
          ? { title: "Article publié", message: `« ${article.title} » est en ligne.` }
          : {
              title: "Renvoyé en brouillon",
              message: `« ${article.title} » est retourné à son auteur.`,
            },
      );
      void loadAll(() => true);
    } catch (requestError) {
      appToast.error({
        title: "Action impossible",
        message: reviewErrorMessage(
          requestError,
          "Impossible d’enregistrer la décision.",
        ),
      });
      // Déjà traité par quelqu'un d'autre : on resynchronise la file.
      if (isNotFoundError(requestError)) void loadAll(() => true);
    } finally {
      setBusy(null);
    }
  };

  const runDelete = async (article: Article) => {
    setBusy({ slug: article.slug, action: "supprimer" });
    try {
      await deleteArticle(article.slug);
      removeFrom(["mes", "articles", "validation"], article.slug);
      appToast.success({ title: "Article supprimé" });
    } catch (requestError) {
      appToast.error({
        title: "Suppression impossible",
        message: getApiErrorMessage(
          requestError,
          "Impossible de supprimer cet article.",
        ),
      });
    } finally {
      setBusy(null);
    }
  };

  if (!hasLoaded) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator color="#60a5fa" size="large" />
      </View>
    );
  }

  const isValidation = tab === "validation";
  const { items, error } = lists[tab];
  const pendingCount = lists.validation.items.length;
  const tabLabels: Record<ArticlesTab, string> = {
    mes: "Mes articles",
    articles: "Publiés",
    validation: pendingCount > 0 ? `À valider (${pendingCount})` : "À valider",
  };
  const emptyTexts: Record<ArticlesTab, [string, string]> = {
    mes: [
      "Aucun article pour l’instant",
      "Vos articles s’écrivent sur le site : ils apparaîtront ici avec leur statut.",
    ],
    articles: ["Aucun article publié", "Les nouvelles publications apparaîtront ici."],
    validation: [
      "Aucun article en attente",
      "Les articles soumis par les journalistes apparaîtront ici.",
    ],
  };
  const intro = canReview
    ? "Suivez vos articles, consultez les publications et validez les articles soumis par les journalistes."
    : canWrite
      ? "Suivez vos articles et leur statut, et consultez les publications. L’écriture se fait sur le site."
      : "Consultez les publications de La Marge.";

  return (
    <ScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="gap-5 px-5 pb-12 pt-4"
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
      <View>
        <Text className="text-sm font-semibold uppercase tracking-widest text-emerald-300">
          La Marge
        </Text>
        <Text className="mt-2 text-3xl font-bold text-white">Articles</Text>
        <Text className="mt-2 leading-6 text-slate-400">{intro}</Text>
      </View>

      {tabs.length > 1 ? (
        <View accessibilityRole="tablist" className="flex-row rounded-xl bg-slate-800 p-1">
          {tabs.map((value) => {
            const isSelected = tab === value;
            return (
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                className={`flex-1 items-center rounded-lg px-2 py-3 ${isSelected ? "bg-blue-600" : ""}`}
                key={value}
                onPress={() => setTab(value)}
              >
                <Text
                  className={`text-center font-semibold ${isSelected ? "text-white" : "text-slate-300"}`}
                  numberOfLines={1}
                >
                  {tabLabels[value]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {error ? (
        <Pressable
          accessibilityRole="button"
          className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-4"
          onPress={() => void refresh()}
        >
          <Text className="font-semibold text-rose-300">
            Erreur de chargement
          </Text>
          <Text className="mt-1 leading-5 text-rose-200">{error}</Text>
          <Text className="mt-3 font-semibold text-white">Réessayer</Text>
        </Pressable>
      ) : null}

      {!error && items.length === 0 ? (
        <View className="items-center rounded-3xl border border-dashed border-slate-700 bg-slate-900 px-6 py-10">
          <Text className="text-center text-lg font-bold text-white">
            {emptyTexts[tab][0]}
          </Text>
          <Text className="mt-2 text-center leading-5 text-slate-400">
            {emptyTexts[tab][1]}
          </Text>
        </View>
      ) : null}

      {items.map((article) => {
        const busyAction = busy?.slug === article.slug ? busy.action : null;
        return (
          <ArticleCard
            article={article}
            busyAction={busyAction}
            key={article.slug}
            onDelete={() => confirmDelete(article, () => void runDelete(article))}
            onReview={
              isValidation
                ? (decision) =>
                    confirmReview(article, decision, () =>
                      void runReview(article, decision),
                    )
                : undefined
            }
            otherActionRunning={busy !== null && busyAction === null}
            showEveryStatus={tab === "mes"}
          />
        );
      })}
    </ScrollView>
  );
}

type ArticleCardProps = {
  article: Article;
  busyAction: ReviewDecision | "supprimer" | null;
  otherActionRunning: boolean;
  onDelete: () => void;
  /** Présent dans l'onglet « À valider » : affiche les boutons de décision. */
  onReview?: (decision: ReviewDecision) => void;
  /** « Mes articles » : le statut s'affiche aussi pour un article publié. */
  showEveryStatus?: boolean;
};

function ArticleCard({
  article,
  busyAction,
  onDelete,
  onReview,
  otherActionRunning,
  showEveryStatus = false,
}: ArticleCardProps) {
  const category = categoryLabel(article.category);
  const status =
    showEveryStatus || article.status !== "PB" ? statusInfo(article.status) : null;
  const submittedOn = shortDate(article.updated_at ?? article.created_at);
  const isBusy = busyAction !== null;

  return (
    <View className="overflow-hidden border-b border-slate-800 pb-5">
      <Pressable
        accessibilityRole="button"
        className="active:opacity-80"
        onPress={() =>
          router.push({
            pathname: "/articles/[slug]",
            params: { slug: article.slug },
          })
        }
      >
        {article.image ? (
          <Image
            accessibilityIgnoresInvertColors
            className="mb-4 h-52 w-full rounded-lg bg-slate-800"
            resizeMode="cover"
            source={{ uri: article.image }}
          />
        ) : null}
        <View className="flex-row flex-wrap items-center gap-2">
          {category ? (
            <Text className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
              {category}
            </Text>
          ) : null}
          {status ? (
            <View className={`rounded-full px-2.5 py-1 ${status.background}`}>
              <Text className={`text-[11px] font-bold ${status.text}`}>
                {status.label}
              </Text>
            </View>
          ) : null}
        </View>
        <Text className="mt-1 text-xl font-bold text-white">{article.title}</Text>
        {article.content ? (
          <Text className="mt-2 leading-6 text-slate-400" numberOfLines={3}>
            {article.content}
          </Text>
        ) : null}
        <Text className="mt-3 font-semibold text-blue-300">
          {onReview ? "Relire l’article" : "Lire l’article"}
        </Text>
      </Pressable>

      {article.author ? (
        <View className="mt-4 flex-row items-center gap-2">
          {article.author.photo ? (
            <Image
              accessibilityIgnoresInvertColors
              className="h-8 w-8 rounded-full bg-slate-800"
              source={{ uri: article.author.photo }}
            />
          ) : null}
          <Text className="flex-1 text-sm text-slate-300">
            Par {article.author.name}
            {onReview && submittedOn ? (
              <Text className="text-slate-500"> · soumis le {submittedOn}</Text>
            ) : null}
          </Text>
        </View>
      ) : null}

      <View className="mt-4 flex-row items-center gap-5">
        {!onReview ? (
          <>
            <View className="flex-row items-center gap-1.5">
              <Eye color="#94a3b8" size={16} />
              <Text className="text-sm text-slate-400">
                {article.readers_count ?? 0}
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <Heart color="#fda4af" size={16} />
              <Text className="text-sm text-slate-400">
                {article.likes_count ?? 0}
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <MessageCircle color="#93c5fd" size={16} />
              <Text className="text-sm text-slate-400">
                {article.comments_count ?? 0}
              </Text>
            </View>
          </>
        ) : null}
        {article.can_delete ? (
          <Pressable
            accessibilityLabel={`Supprimer ${article.title}`}
            accessibilityRole="button"
            className="ml-auto h-11 w-11 items-center justify-center"
            disabled={isBusy || otherActionRunning}
            onPress={onDelete}
          >
            {busyAction === "supprimer" ? (
              <ActivityIndicator color="#fda4af" />
            ) : (
              <Trash2 color="#fda4af" size={18} />
            )}
          </Pressable>
        ) : null}
      </View>

      {onReview ? (
        <View className="mt-3">
          <ArticleReviewActions
            busy={
              busyAction === "approuver" || busyAction === "refuser"
                ? busyAction
                : null
            }
            disabled={busyAction === "supprimer" || otherActionRunning}
            onApprove={() => onReview("approuver")}
            onReject={() => onReview("refuser")}
          />
        </View>
      ) : null}
    </View>
  );
}

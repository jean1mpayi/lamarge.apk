/**
 * Articles dans l'app, avec les rôles du site (lamarge/docs/PLAN_ROLES.md) : consultation, « Mes articles »
 * (comme l'espace journaliste), validation des articles en attente (rédacteur en chef) et suppression.
 * L'écriture d'articles se fait sur le site, pas dans l'app.
 *
 * API (lamarge/blog/api.py, calquée sur /blog/dashboard/ et /blog/validation/ du site) :
 *   GET    api/articles/?auteur=moi                    → tous les articles du compte, quel que soit leur statut
 *   GET    api/articles/validation/                    → articles en attente (PD), les plus anciens d'abord
 *   POST   api/articles/validation/<slug>/approuver/   → publie l'article (PB)
 *   POST   api/articles/validation/<slug>/refuser/     → le renvoie en brouillon à son auteur (DF)
 *   GET    api/articles/<slug>/                        → renvoie aussi les articles en attente à qui valide
 *   DELETE api/articles/<slug>/                        → l'auteur, ou l'équipe ; `can_delete` le dit
 */
import { isAxiosError } from "axios";
import { Alert, Platform } from "react-native";

import api from "@/api";
import { getApiErrorMessage } from "@/components/toast";

export type ArticleStatus = "DF" | "PD" | "PB";

export type Article = {
  id: number;
  slug: string;
  title: string;
  content?: string;
  image?: string | null;
  category?: string | number | { name?: string } | null;
  status?: ArticleStatus | string;
  created_at?: string;
  updated_at?: string;
  published_at?: string;
  author?: { id: number; name: string; photo: string | null; bio: string };
  readers_count?: number;
  likes_count?: number;
  comments_count?: number;
  liked_by_me?: boolean;
  can_delete?: boolean;
};

export type ArticleListResponse = Article[] | { results: Article[] };

export type ReviewDecision = "approuver" | "refuser";

const REVIEW_ENDPOINT = "articles/validation/";

export const articleStatuses: Record<
  ArticleStatus,
  { label: string; background: string; text: string }
> = {
  PB: { label: "Publié", background: "bg-emerald-400/15", text: "text-emerald-300" },
  PD: { label: "En attente", background: "bg-amber-400/15", text: "text-amber-300" },
  DF: { label: "Brouillon", background: "bg-slate-700", text: "text-slate-200" },
};

export function statusInfo(status: Article["status"]) {
  return status && status in articleStatuses
    ? articleStatuses[status as ArticleStatus]
    : null;
}

export function articleList(data: ArticleListResponse) {
  return Array.isArray(data) ? data : data.results;
}

export function categoryLabel(category: Article["category"]) {
  if (category == null) return null;
  if (typeof category === "object") return category.name ?? null;
  return String(category);
}

/** « 14/11/2026 » à partir d'une date ISO. */
export function shortDate(value: string | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (number: number) => number.toString().padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

// --- Appels à l'API -------------------------------------------------------------

/** Articles publiés (la liste du serveur y ajoute ceux du compte : ils sont dans « Mes articles »). */
export async function fetchArticles() {
  const response = await api.get<ArticleListResponse>("articles/");
  return articleList(response.data).filter(
    (article) => !article.status || article.status === "PB",
  );
}

/** « Mes articles » : tous les articles du compte connecté, brouillons et articles en attente compris. */
export async function fetchMyArticles() {
  const response = await api.get<ArticleListResponse>("articles/", {
    params: { auteur: "moi" },
  });
  return articleList(response.data);
}

export type MyArticlesSummary = {
  publies: number;
  en_attente: number;
  brouillons: number;
  lecteurs: number;
};

/** Chiffres de l'espace journaliste du site : articles par statut et lecteurs au total. */
export function summarizeMyArticles(articles: Article[]): MyArticlesSummary {
  const count = (status: ArticleStatus) =>
    articles.filter((article) => article.status === status).length;
  return {
    publies: count("PB"),
    en_attente: count("PD"),
    brouillons: count("DF"),
    lecteurs: articles.reduce(
      (total, article) => total + (article.readers_count ?? 0),
      0,
    ),
  };
}

export async function fetchPendingArticles() {
  const response = await api.get<ArticleListResponse>(REVIEW_ENDPOINT);
  return articleList(response.data);
}

export function reviewArticle(slug: string, decision: ReviewDecision) {
  return api.post(`${REVIEW_ENDPOINT}${encodeURIComponent(slug)}/${decision}/`);
}

export function deleteArticle(slug: string) {
  return api.delete(`articles/${encodeURIComponent(slug)}/`);
}

export function isNotFoundError(error: unknown) {
  return isAxiosError(error) && error.response?.status === 404;
}

/** 403 : pas le droit ; 404 : file pas encore déployée, ou article déjà traité. */
export function reviewErrorMessage(
  error: unknown,
  fallback: string,
  notFound = "Cet article n’est plus en attente de validation.",
) {
  if (isAxiosError(error)) {
    if (error.response?.status === 403) {
      return "Votre compte n’a pas le droit de valider les articles.";
    }
    if (error.response?.status === 404) return notFound;
  }
  return getApiErrorMessage(error, fallback);
}

export const REVIEW_UNAVAILABLE =
  "La validation des articles n’est pas encore disponible sur le serveur.";

// --- Confirmations ----------------------------------------------------------------

export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  destructive: boolean,
  onConfirm: () => void,
) {
  if (Platform.OS === "web") {
    // Alert.alert ne fait rien sur le web (react-native-web) : boîte de confirmation du navigateur.
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Annuler", style: "cancel" },
    {
      text: confirmLabel,
      style: destructive ? "destructive" : "default",
      onPress: onConfirm,
    },
  ]);
}

export function confirmReview(
  article: Article,
  decision: ReviewDecision,
  onConfirm: () => void,
) {
  const approve = decision === "approuver";
  confirmAction(
    approve ? "Publier l’article" : "Renvoyer en brouillon",
    approve
      ? `« ${article.title} » sera visible par tous sur le site.`
      : `« ${article.title} » retournera en brouillon chez son auteur, qui pourra le corriger et le soumettre à nouveau.`,
    approve ? "Publier" : "Renvoyer",
    !approve,
    onConfirm,
  );
}

export function confirmDelete(article: Article, onConfirm: () => void) {
  confirmAction(
    "Supprimer l’article",
    `Voulez-vous supprimer « ${article.title} » ? Cette action est définitive.`,
    "Supprimer",
    true,
    onConfirm,
  );
}

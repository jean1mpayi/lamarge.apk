import { Redirect, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Eye,
  Heart,
  Hourglass,
  MessageCircle,
  Reply,
  Trash2,
  UserRound,
} from "lucide-react-native";

import api from "@/api";
import {
  type Article,
  confirmAction,
  confirmDelete,
  confirmReview,
  deleteArticle,
  reviewArticle,
  reviewErrorMessage,
  type ReviewDecision,
  shortDate,
  statusInfo,
} from "@/articles";
import { ArticleReviewActions } from "@/components/article-review-actions";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { FormScrollView } from "@/components/form-scroll-view";
import { useAcces, useAuth, useDroits } from "@/context/auth-context";
import { retour } from "@/navigation";

type ArticleComment = {
  id: string | number;
  parent_id?: number | null;
  display_name: string;
  body: string;
  created_at?: string;
  likes_count?: number;
  liked_by_me?: boolean;
  /** Vrai pour l'auteur du commentaire et pour qui a le droit blog.delete_comment. */
  can_delete?: boolean;
  replies?: ArticleComment[];
};

const COMMENT_MAX_LENGTH = 2000;

type CommentListResponse = ArticleComment[] | { results: ArticleComment[] };

function commentList(data: CommentListResponse) {
  return Array.isArray(data) ? data : data.results;
}

function updateCommentTree(
  currentComments: ArticleComment[],
  commentId: ArticleComment["id"],
  update: (comment: ArticleComment) => ArticleComment,
): ArticleComment[] {
  return currentComments.map((comment) =>
    comment.id === commentId
      ? update(comment)
      : {
          ...comment,
          replies: updateCommentTree(comment.replies ?? [], commentId, update),
        },
  );
}

/** Nombre de commentaires d'un fil (le commentaire et toutes ses réponses). */
function countThread(comment: ArticleComment): number {
  return 1 + (comment.replies ?? []).reduce((total, reply) => total + countThread(reply), 0);
}

/** Retire un commentaire (et ses réponses) ; renvoie aussi le nombre de commentaires retirés. */
function removeFromTree(
  currentComments: ArticleComment[],
  commentId: ArticleComment["id"],
): [ArticleComment[], number] {
  let removed = 0;
  const walk = (items: ArticleComment[]): ArticleComment[] =>
    items.flatMap((item) => {
      if (item.id === commentId) {
        removed += countThread(item);
        return [];
      }
      return [{ ...item, replies: walk(item.replies ?? []) }];
    });
  const next = walk(currentComments);
  return [next, removed];
}

function containsComment(comment: ArticleComment, commentId: ArticleComment["id"]): boolean {
  return (
    comment.id === commentId ||
    (comment.replies ?? []).some((reply) => containsComment(reply, commentId))
  );
}

type CommentThreadProps = {
  comment: ArticleComment;
  depth: number;
  onDelete: (comment: ArticleComment) => void;
  onLike: (comment: ArticleComment) => void;
  onReply: (comment: ArticleComment) => void;
  deletingCommentId: ArticleComment["id"] | null;
  likingCommentId: ArticleComment["id"] | null;
};

function CommentThread({
  comment,
  deletingCommentId,
  depth,
  likingCommentId,
  onDelete,
  onLike,
  onReply,
}: CommentThreadProps) {
  const isLiking = likingCommentId === comment.id;
  const isDeleting = deletingCommentId === comment.id;

  return (
    <View style={{ marginLeft: Math.min(depth, 4) * 12 }} className="gap-2 border-b border-slate-800 py-4">
      <Text className="font-semibold text-blue-200">{comment.display_name}</Text>
      <Text className="leading-6 text-slate-300">{comment.body}</Text>
      <View className="flex-row items-center gap-5">
        <Pressable
          accessibilityLabel={comment.liked_by_me ? "Retirer le j’aime" : "Aimer le commentaire"}
          accessibilityRole="button"
          disabled={isLiking}
          onPress={() => onLike(comment)}
          className="flex-row items-center gap-1.5 py-1"
        >
          <Heart
            color={comment.liked_by_me ? "#fb7185" : "#94a3b8"}
            fill={comment.liked_by_me ? "#fb7185" : "transparent"}
            size={16}
          />
          <Text className="text-sm text-slate-400">{comment.likes_count ?? 0}</Text>
        </Pressable>
        <Pressable
          accessibilityLabel={`Répondre à ${comment.display_name}`}
          accessibilityRole="button"
          onPress={() => onReply(comment)}
          className="flex-row items-center gap-1.5 py-1"
        >
          <Reply color="#93c5fd" size={16} />
          <Text className="text-sm font-medium text-blue-300">Répondre</Text>
        </Pressable>
        {comment.can_delete ? (
          <Pressable
            accessibilityLabel={`Supprimer le commentaire de ${comment.display_name}`}
            accessibilityRole="button"
            className="ml-auto flex-row items-center gap-1.5 py-1"
            disabled={deletingCommentId !== null}
            onPress={() => onDelete(comment)}
          >
            {isDeleting ? (
              <ActivityIndicator color="#fda4af" size="small" />
            ) : (
              <>
                <Trash2 color="#fda4af" size={16} />
                <Text className="text-sm font-medium text-rose-300">Supprimer</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
      {(comment.replies ?? []).map((reply) => (
        <CommentThread
          comment={reply}
          deletingCommentId={deletingCommentId}
          depth={depth + 1}
          key={reply.id}
          likingCommentId={likingCommentId}
          onDelete={onDelete}
          onLike={onLike}
          onReply={onReply}
        />
      ))}
    </View>
  );
}

export default function ArticleDetailScreen() {
  const { accessToken, isRestoringSession } = useAuth();
  const acces = useAcces((droits) => droits.articles.voir);
  if (isRestoringSession) return null;
  if (!accessToken) return <Redirect href="/login" />;
  if (acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;
  return <ArticleDetailContent />;
}

function ArticleDetailContent() {
  // Publier ou renvoyer : seulement pour qui valide (rédacteur en chef), comme /blog/validation/ du site.
  const canReview = useDroits().articles.valider;
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const articleSlug = Array.isArray(slug) ? slug[0] : slug;
  const [article, setArticle] = useState<Article | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [comments, setComments] = useState<ArticleComment[]>([]);
  // Les commentaires ne bloquent pas la fiche : sans route côté API, la section est masquée.
  const [commentsAvailable, setCommentsAvailable] = useState(false);
  const [body, setBody] = useState("");
  const [replyingTo, setReplyingTo] = useState<ArticleComment | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLikingArticle, setIsLikingArticle] = useState(false);
  const [likingCommentId, setLikingCommentId] = useState<ArticleComment["id"] | null>(null);
  const [deletingCommentId, setDeletingCommentId] = useState<ArticleComment["id"] | null>(null);
  const [busyAction, setBusyAction] = useState<ReviewDecision | "supprimer" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadArticle = useCallback(
    async (isActive: () => boolean) => {
      if (!articleSlug) return;
      const encodedSlug = encodeURIComponent(articleSlug);
      const [articleResult, commentsResult] = await Promise.allSettled([
        api.get<Article>(`articles/${encodedSlug}/`),
        api.get<CommentListResponse>(`articles/${encodedSlug}/comments/`),
      ]);
      if (!isActive()) return;
      if (articleResult.status === "fulfilled") {
        setArticle(articleResult.value.data);
        setError(null);
      } else {
        setArticle(null);
        setError(
          getApiErrorMessage(
            articleResult.reason,
            "Impossible de charger cet article.",
          ),
        );
      }
      if (commentsResult.status === "fulfilled") {
        setComments(commentList(commentsResult.value.data));
        setCommentsAvailable(true);
      } else {
        setComments([]);
        setCommentsAvailable(false);
      }
      setReplyingTo(null);
      setLoadedSlug(articleSlug);
    },
    [articleSlug],
  );

  // Rechargée à chaque affichage : une décision prise depuis la liste doit se refléter ici.
  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      void loadArticle(() => isActive);
      return () => {
        isActive = false;
      };
    }, [loadArticle]),
  );

  const toggleArticleLike = async () => {
    if (!articleSlug || isLikingArticle) return;
    setIsLikingArticle(true);
    try {
      const response = await api.post<{ liked: boolean; likes_count: number }>(
        `articles/${encodeURIComponent(articleSlug)}/like/`,
        {},
      );
      setArticle((current) =>
        current
          ? {
              ...current,
              liked_by_me: response.data.liked,
              likes_count: response.data.likes_count,
            }
          : current,
      );
    } catch (requestError) {
      appToast.error({
        title: "Action impossible",
        message: getApiErrorMessage(requestError, "Impossible d’aimer cet article."),
      });
    } finally {
      setIsLikingArticle(false);
    }
  };

  const toggleCommentLike = async (comment: ArticleComment) => {
    if (!articleSlug || likingCommentId !== null) return;
    setLikingCommentId(comment.id);
    try {
      const response = await api.post<{ liked: boolean; likes_count: number }>(
        `articles/${encodeURIComponent(articleSlug)}/comments/${comment.id}/like/`,
        {},
      );
      setComments((current) =>
        updateCommentTree(current, comment.id, (item) => ({
          ...item,
          liked_by_me: response.data.liked,
          likes_count: response.data.likes_count,
        })),
      );
    } catch (requestError) {
      appToast.error({
        title: "Action impossible",
        message: getApiErrorMessage(requestError, "Impossible d’aimer ce commentaire."),
      });
    } finally {
      setLikingCommentId(null);
    }
  };

  const submitComment = async () => {
    if (!articleSlug || !body.trim()) {
      appToast.warning({
        title: "Commentaire vide",
        message: "Écrivez votre commentaire avant de publier.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await api.post<ArticleComment>(
        `articles/${encodeURIComponent(articleSlug)}/comments/`,
        // Publié au nom du compte connecté (l'auteur est fixé par le serveur).
        {
          body: body.trim(),
          ...(replyingTo ? { parent_id: replyingTo.id } : {}),
        },
      );
      if (replyingTo) {
        setComments((current) =>
          updateCommentTree(current, replyingTo.id, (parent) => ({
            ...parent,
            replies: [...(parent.replies ?? []), response.data],
          })),
        );
      } else {
        setComments((current) => [...current, response.data]);
      }
      setArticle((current) =>
        current
          ? { ...current, comments_count: (current.comments_count ?? 0) + 1 }
          : current,
      );
      setBody("");
      setReplyingTo(null);
      appToast.success({ title: replyingTo ? "Réponse publiée" : "Commentaire publié" });
    } catch (requestError) {
      appToast.error({
        title: "Envoi impossible",
        message: getApiErrorMessage(
          requestError,
          "Impossible d’envoyer le commentaire.",
        ),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteComment = async (comment: ArticleComment) => {
    if (!articleSlug) return;
    setDeletingCommentId(comment.id);
    try {
      await api.delete(
        `articles/${encodeURIComponent(articleSlug)}/comments/${comment.id}/`,
      );
      const [nextComments, removed] = removeFromTree(comments, comment.id);
      setComments(nextComments);
      setArticle((current) =>
        current
          ? {
              ...current,
              comments_count: Math.max(0, (current.comments_count ?? 0) - removed),
            }
          : current,
      );
      if (replyingTo && containsComment(comment, replyingTo.id)) {
        setReplyingTo(null);
      }
      appToast.success({
        title: "Commentaire supprimé",
        message: removed > 1 ? `Ses ${removed - 1} réponse(s) ont aussi été supprimées.` : undefined,
      });
    } catch (requestError) {
      appToast.error({
        title: "Suppression impossible",
        message: getApiErrorMessage(
          requestError,
          "Impossible de supprimer ce commentaire.",
        ),
      });
    } finally {
      setDeletingCommentId(null);
    }
  };

  const confirmDeleteComment = (comment: ArticleComment) => {
    const replies = countThread(comment) - 1;
    confirmAction(
      "Supprimer le commentaire",
      replies > 0
        ? `Le commentaire de ${comment.display_name} et ses ${replies} réponse(s) seront supprimés définitivement.`
        : `Le commentaire de ${comment.display_name} sera supprimé définitivement.`,
      "Supprimer",
      true,
      () => void deleteComment(comment),
    );
  };

  const runReview = async (current: Article, decision: ReviewDecision) => {
    setBusyAction(decision);
    try {
      await reviewArticle(current.slug, decision);
      const nextStatus = decision === "approuver" ? "PB" : "DF";
      setArticle((item) => (item ? { ...item, status: nextStatus } : item));
      appToast.success(
        decision === "approuver"
          ? { title: "Article publié", message: "Il est maintenant en ligne." }
          : { title: "Renvoyé en brouillon", message: "L’auteur pourra le corriger." },
      );
    } catch (requestError) {
      appToast.error({
        title: "Action impossible",
        message: reviewErrorMessage(
          requestError,
          "Impossible d’enregistrer la décision.",
        ),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const runDelete = async (current: Article) => {
    setBusyAction("supprimer");
    try {
      await deleteArticle(current.slug);
      appToast.success({ title: "Article supprimé" });
      retour("/articles");
    } catch (requestError) {
      appToast.error({
        title: "Suppression impossible",
        message: getApiErrorMessage(
          requestError,
          "Impossible de supprimer cet article.",
        ),
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (!articleSlug) {
    return (
      <View className="flex-1 justify-center bg-slate-950 px-6">
        <Text className="text-xl font-bold text-white">
          Article indisponible
        </Text>
      </View>
    );
  }

  if (loadedSlug !== articleSlug) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator color="#60a5fa" size="large" />
      </View>
    );
  }

  if (!article) {
    return (
      <View className="flex-1 justify-center gap-4 bg-slate-950 px-6">
        <Text className="text-xl font-bold text-white">
          Article indisponible
        </Text>
        <Text className="text-slate-400">
          {error ?? "Cet article n’existe pas ou n’est plus publié."}
        </Text>
        <View className="flex-row gap-3">
          <Pressable
            accessibilityRole="button"
            className="rounded-lg bg-slate-800 px-4 py-3"
            onPress={() => retour("/articles")}
          >
            <Text className="font-semibold text-white">Retour</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className="rounded-lg bg-blue-600 px-4 py-3"
            onPress={() => {
              setLoadedSlug(null);
              void loadArticle(() => true);
            }}
          >
            <Text className="font-semibold text-white">Réessayer</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const isPending = article.status === "PD";
  const status = article.status !== "PB" ? statusInfo(article.status) : null;
  const submittedOn = shortDate(article.updated_at ?? article.created_at);
  const reviewBusy =
    busyAction === "approuver" || busyAction === "refuser" ? busyAction : null;

  return (
    <FormScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="gap-5 px-5 pb-12 pt-4"
    >
      <View className="flex-row items-center justify-between gap-3">
        <Pressable
          accessibilityRole="button"
          className="rounded-lg bg-slate-800 px-3 py-2"
          onPress={() => retour("/articles")}
        >
          <Text className="font-medium text-white">Retour</Text>
        </Pressable>
        <View className="flex-row items-center gap-2">
          <Text className="text-sm font-semibold uppercase tracking-widest text-emerald-300">
            Article
          </Text>
          {article.can_delete ? (
            <Pressable
              accessibilityLabel={`Supprimer ${article.title}`}
              accessibilityRole="button"
              className="h-11 w-11 items-center justify-center rounded-lg bg-slate-800"
              disabled={busyAction !== null}
              onPress={() => confirmDelete(article, () => void runDelete(article))}
            >
              {busyAction === "supprimer" ? (
                <ActivityIndicator color="#fda4af" />
              ) : (
                <Trash2 color="#fda4af" size={18} />
              )}
            </Pressable>
          ) : null}
        </View>
      </View>

      {isPending ? (
        <View className="flex-row items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
          <Hourglass color="#fcd34d" size={20} />
          <View className="flex-1">
            <Text className="font-semibold text-amber-200">
              En attente de validation
            </Text>
            <Text className="mt-1 text-sm leading-5 text-amber-100/80">
              {submittedOn ? `Soumis le ${submittedOn}. ` : ""}
              {canReview
                ? "Relisez l’article, puis publiez-le ou renvoyez-le à son auteur en bas de page."
                : "Un rédacteur en chef va le relire : vous serez prévenu de sa décision."}
            </Text>
          </View>
        </View>
      ) : status ? (
        <View className={`self-start rounded-full px-3 py-1.5 ${status.background}`}>
          <Text className={`text-xs font-bold ${status.text}`}>{status.label}</Text>
        </View>
      ) : null}

      {article.image ? (
        <Image
          accessibilityIgnoresInvertColors
          className="h-60 w-full rounded-lg bg-slate-800"
          resizeMode="cover"
          source={{ uri: article.image }}
        />
      ) : null}
      <View className="flex-row items-center gap-3">
        {article.author?.photo ? (
          <Image
            accessibilityIgnoresInvertColors
            className="h-11 w-11 rounded-full bg-slate-800"
            source={{ uri: article.author.photo }}
          />
        ) : (
          <View className="h-11 w-11 items-center justify-center rounded-full bg-slate-800">
            <UserRound color="#94a3b8" size={20} />
          </View>
        )}
        <View className="flex-1">
          <Text className="text-sm font-semibold text-slate-200">
            {article.author?.name ?? "Auteur"}
          </Text>
          {article.author?.bio ? (
            <Text className="mt-1 text-xs leading-5 text-slate-400" numberOfLines={2}>
              {article.author.bio}
            </Text>
          ) : null}
        </View>
      </View>
      <Text className="text-3xl font-bold text-white">{article.title}</Text>
      <Text className="text-base leading-7 text-slate-200">
        {article.content}
      </Text>

      {isPending && canReview ? (
        <View className="gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <Text className="font-semibold text-white">Votre décision</Text>
          <ArticleReviewActions
            busy={reviewBusy}
            disabled={busyAction === "supprimer"}
            onApprove={() =>
              confirmReview(article, "approuver", () =>
                void runReview(article, "approuver"),
              )
            }
            onReject={() =>
              confirmReview(article, "refuser", () =>
                void runReview(article, "refuser"),
              )
            }
          />
        </View>
      ) : null}

      {!isPending ? (
        <View className="flex-row items-center justify-between border-y border-slate-800 py-4">
          <View className="flex-row items-center gap-1.5">
            <Eye color="#94a3b8" size={17} />
            <Text className="text-sm text-slate-300">
              {article.readers_count ?? 0}
            </Text>
          </View>
          <Pressable
            accessibilityLabel={article.liked_by_me ? "Retirer le j’aime" : "Aimer l’article"}
            accessibilityRole="button"
            disabled={isLikingArticle}
            onPress={toggleArticleLike}
            className="flex-row items-center gap-1.5 py-1"
          >
            <Heart
              color={article.liked_by_me ? "#fb7185" : "#fda4af"}
              fill={article.liked_by_me ? "#fb7185" : "transparent"}
              size={18}
            />
            <Text className="text-sm text-slate-300">
              {article.likes_count ?? 0}
            </Text>
          </Pressable>
          <View className="flex-row items-center gap-1.5">
            <MessageCircle color="#93c5fd" size={17} />
            <Text className="text-sm text-slate-300">
              {article.comments_count ?? comments.length}
            </Text>
          </View>
        </View>
      ) : null}

      {commentsAvailable && !isPending ? (
        <>
          <View className="gap-4 border-t border-slate-800 pt-5">
            <Text className="text-xl font-bold text-white">
              Commentaires{" "}
              <Text className="text-slate-400">
                ({article.comments_count ?? comments.length})
              </Text>
            </Text>
            {comments.length === 0 ? (
              <Text className="text-slate-400">
                Aucun commentaire pour le moment.
              </Text>
            ) : (
              comments.map((comment) => (
                <CommentThread
                  comment={comment}
                  deletingCommentId={deletingCommentId}
                  depth={0}
                  key={comment.id}
                  likingCommentId={likingCommentId}
                  onDelete={confirmDeleteComment}
                  onLike={toggleCommentLike}
                  onReply={setReplyingTo}
                />
              ))
            )}
          </View>

          <View className="gap-3 rounded-xl border border-slate-800 p-4">
            <View className="flex-row items-center justify-between gap-3">
              <Text className="font-semibold text-white">
                {replyingTo
                  ? `Répondre à ${replyingTo.display_name}`
                  : "Ajouter un commentaire"}
              </Text>
              {replyingTo ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setReplyingTo(null)}
                >
                  <Text className="text-sm font-medium text-blue-300">Annuler</Text>
                </Pressable>
              ) : null}
            </View>
            <Text className="-mt-1 text-xs text-slate-400">
              Publié au nom de votre compte.
            </Text>
            <TextInput
              accessibilityLabel="Votre commentaire"
              className="min-h-28 rounded-lg bg-slate-800 px-4 py-3 align-top text-white"
              editable={!isSubmitting}
              maxLength={COMMENT_MAX_LENGTH}
              multiline
              onChangeText={setBody}
              placeholder="Votre commentaire"
              placeholderTextColor="#94a3b8"
              textAlignVertical="top"
              value={body}
            />
            <Pressable
              accessibilityRole="button"
              className="items-center rounded-lg bg-blue-600 px-4 py-3"
              disabled={isSubmitting}
              onPress={submitComment}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text className="font-semibold text-white">Publier</Text>
              )}
            </Pressable>
          </View>
        </>
      ) : null}
    </FormScrollView>
  );
}

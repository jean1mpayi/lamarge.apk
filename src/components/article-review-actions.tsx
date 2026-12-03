import { CircleCheck, Undo2 } from "lucide-react-native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import type { ReviewDecision } from "@/articles";

type ArticleReviewActionsProps = {
  /** Décision en cours d'envoi (affiche un indicateur sur le bouton concerné). */
  busy: ReviewDecision | null;
  disabled?: boolean;
  onApprove: () => void;
  onReject: () => void;
};

/** Boutons « Renvoyer en brouillon » / « Publier » d'un article en attente. */
export function ArticleReviewActions({
  busy,
  disabled = false,
  onApprove,
  onReject,
}: ArticleReviewActionsProps) {
  const isDisabled = disabled || busy !== null;

  return (
    <View className="flex-row gap-3">
      <Pressable
        accessibilityHint="Renvoie l’article en brouillon à son auteur"
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, busy: busy === "refuser" }}
        className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-slate-600 px-3 active:bg-slate-800"
        disabled={isDisabled}
        onPress={onReject}
      >
        {busy === "refuser" ? (
          <ActivityIndicator color="#e2e8f0" />
        ) : (
          <>
            <Undo2 color="#e2e8f0" size={18} />
            <Text className="font-semibold text-slate-100">Renvoyer</Text>
          </>
        )}
      </Pressable>
      <Pressable
        accessibilityHint="Publie l’article sur le site"
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, busy: busy === "approuver" }}
        className={`min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl px-3 ${isDisabled ? "bg-emerald-800" : "bg-emerald-600 active:bg-emerald-700"}`}
        disabled={isDisabled}
        onPress={onApprove}
      >
        {busy === "approuver" ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <>
            <CircleCheck color="#ffffff" size={18} />
            <Text className="font-semibold text-white">Publier</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

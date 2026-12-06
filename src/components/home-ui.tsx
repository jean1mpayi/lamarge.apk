/** Briques d'interface de l'accueil (src/app/(tabs)/index.tsx) : sections, listes groupées, pastilles, ébauche. */
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import type { HomeReservation } from "@/home";

export const homeStatusStyles: Record<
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

/** Chiffres de même largeur, pour que les montants et les heures restent alignés. */
export const tabular = { fontVariant: ["tabular-nums" as const] };

export function plural(count: number, word: string) {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

export function Section({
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

export function GroupedList({ children }: { children: ReactNode }) {
  return <View className="overflow-hidden rounded-3xl bg-slate-900">{children}</View>;
}

/** Ligne de liste : surlignage immédiat à l'appui, séparateur fin entre les lignes. */
export function ListRow({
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

export function ReservationText({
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

export function StatusPill({ status }: { status: string }) {
  const style = homeStatusStyles[status];
  return (
    <View className={`rounded-full px-2.5 py-1 ${style?.background ?? "bg-slate-800"}`}>
      <Text className={`text-xs font-bold ${style?.text ?? "text-slate-300"}`}>
        {style?.label ?? status}
      </Text>
    </View>
  );
}

export function IconBadge({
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

export function EmptyCard({ text }: { text: string }) {
  return (
    <View className="rounded-3xl bg-slate-900 px-4 py-5">
      <Text className="text-slate-400">{text}</Text>
    </View>
  );
}

/** Ébauche statique pendant le premier chargement : la mise en page apparaît tout de suite. */
export function HomeSkeleton() {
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

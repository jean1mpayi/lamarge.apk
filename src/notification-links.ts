/**
 * Où mène une notification : un rappel de tournage ou de publication ouvre la réservation,
 * une notification de transaction ouvre sa fiche, une notification d'article (à valider, publié,
 * renvoyé en brouillon) ouvre l'article, le reste ouvre la liste des notifications.
 * Les clés viennent du champ `data` envoyé par le backend (reservation/push_notifications.py,
 * reservation/views.py et blog/notifications.py). Sans le droit qui va avec (rôle Production,
 * rédaction), la notification ouvre la liste.
 */
import type { Href } from "expo-router";

import type { Droits } from "@/droits";

export function stringValue(value: unknown) {
  return typeof value === "string" && value ? value : null;
}

export function notificationTarget(
  data: Record<string, unknown>,
  droits?: Droits,
): Href {
  const reservationId = stringValue(data.reservation_id);
  if (reservationId && (!droits || droits.reservations.voir)) {
    return `/reservation/${encodeURIComponent(reservationId)}`;
  }
  const transactionId = stringValue(data.transaction_id);
  if (transactionId && (!droits || droits.transactions.voir)) {
    return `/transaction/${encodeURIComponent(transactionId)}`;
  }
  const articleSlug = stringValue(data.article_slug);
  if (articleSlug && (!droits || droits.articles.voir)) {
    return `/articles/${encodeURIComponent(articleSlug)}`;
  }
  return "/notifications";
}

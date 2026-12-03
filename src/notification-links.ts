/**
 * Où mène une notification : un rappel de tournage ou de publication ouvre la réservation,
 * une notification de transaction ouvre sa fiche, le reste ouvre la liste des notifications.
 * Les clés viennent du champ `data` envoyé par le backend (reservation/push_notifications.py
 * et reservation/views.py).
 */
import type { Href } from "expo-router";

export function stringValue(value: unknown) {
  return typeof value === "string" && value ? value : null;
}

export function notificationTarget(data: Record<string, unknown>): Href {
  const reservationId = stringValue(data.reservation_id);
  if (reservationId) return `/reservation/${encodeURIComponent(reservationId)}`;
  const transactionId = stringValue(data.transaction_id);
  if (transactionId) return `/transaction/${encodeURIComponent(transactionId)}`;
  return "/notifications";
}

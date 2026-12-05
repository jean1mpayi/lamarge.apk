import { describe, expect, it } from "@jest/globals";

import { notificationTarget } from "@/notification-links";

import { droits } from "./profils";

describe("où mène un clic sur une notification", () => {
  it("un rappel de tournage ouvre la réservation pour qui la voit", () => {
    const data = { reservation_id: "42" };
    expect(notificationTarget(data, droits("admin"))).toBe("/reservation/42");
    expect(notificationTarget(data, droits("production"))).toBe("/reservation/42");
  });

  it("la rédaction ne peut pas ouvrir une réservation : liste des notifications", () => {
    expect(notificationTarget({ reservation_id: "42" }, droits("journaliste"))).toBe("/notifications");
  });

  it("une transaction ne s'ouvre que pour qui voit les transactions", () => {
    const data = { transaction_id: "7" };
    expect(notificationTarget(data, droits("admin"))).toBe("/transaction/7");
    expect(notificationTarget(data, droits("production"))).toBe("/notifications");
  });

  it("un article ouvre sa fiche pour la rédaction, pas pour la Production", () => {
    const data = { article_slug: "concert-au-stade" };
    expect(notificationTarget(data, droits("journaliste"))).toBe("/articles/concert-au-stade");
    expect(notificationTarget(data, droits("redacteur_en_chef"))).toBe("/articles/concert-au-stade");
    expect(notificationTarget(data, droits("production"))).toBe("/notifications");
  });

  it("encode l'adresse", () => {
    expect(notificationTarget({ article_slug: "a/b c" }, droits("journaliste"))).toBe("/articles/a%2Fb%20c");
  });

  it("sans donnée utilisable : liste des notifications", () => {
    expect(notificationTarget({}, droits("admin"))).toBe("/notifications");
    expect(notificationTarget({ reservation_id: "" }, droits("admin"))).toBe("/notifications");
    expect(notificationTarget({ reservation_id: 42 }, droits("admin"))).toBe("/notifications");
  });

  it("droits pas encore connus : comportement d'avant les rôles", () => {
    expect(notificationTarget({ transaction_id: "7" })).toBe("/transaction/7");
  });
});

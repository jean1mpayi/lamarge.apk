/** Lecture des types de notifications réglables (src/preferences-notifications.ts). */
import { describe, expect, it } from "@jest/globals";

import { avecPreference, lirePreferences } from "@/preferences-notifications";

// Réponse du serveur pour un compte Production (lamarge/reservation/categories_notifications.py).
const reponseProduction = {
  categories: [
    { cle: "nouvelles_reservations", libelle: "Nouvelles réservations", description: "Réservation créée…", active: true },
    { cle: "rappels_tournage", libelle: "Rappels de tournage", description: "La veille…", active: false },
    { cle: "rappels_publication", libelle: "Rappels de publication", description: "Le matin…", active: true },
  ],
};

describe("types de notifications", () => {
  it("lit la réponse du serveur dans son ordre", () => {
    const types = lirePreferences(reponseProduction);
    expect(types.map((type) => type.cle)).toEqual(["nouvelles_reservations", "rappels_tournage", "rappels_publication"]);
    expect(types[1].active).toBe(false);
  });

  it("ignore les entrées illisibles et considère un type sans état comme reçu", () => {
    const types = lirePreferences({
      categories: [null, { libelle: "Sans clé" }, { cle: "transactions", libelle: "Transactions" }],
    });
    expect(types).toEqual([{ cle: "transactions", libelle: "Transactions", description: "", active: true }]);
    expect(lirePreferences(null)).toEqual([]);
    expect(lirePreferences({ detail: "Erreur" })).toEqual([]);
  });

  it("change un seul type, sans toucher à la liste d'origine", () => {
    const types = lirePreferences(reponseProduction);
    const modifies = avecPreference(types, "rappels_tournage", true);
    expect(modifies.map((type) => type.active)).toEqual([true, true, true]);
    expect(types[1].active).toBe(false);
  });
});

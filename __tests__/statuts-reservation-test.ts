/** Statuts proposés selon le rôle : même règle que le serveur (lamarge/reservation/statuts.py). */
import { describe, expect, it } from "@jest/globals";

import { etapeSuivante, statutLabel, statutsPermis } from "@/statuts-reservation";

import { droits } from "./profils";

describe("statuts proposés", () => {
  it("l'administration a tous les statuts sauf l'actuel", () => {
    expect(statutsPermis(droits("admin"), "a_tourner")).toEqual([
      "payé",
      "a_monter",
      "a_valider",
      "a_publier",
      "publié",
      "annulé",
    ]);
    expect(statutsPermis(droits("admin"), "annulé")).toContain("payé");
  });

  it("la Production n'a que la chaîne de production, en avant comme en arrière", () => {
    expect(statutsPermis(droits("production"), "a_valider")).toEqual(["a_tourner", "a_monter", "a_publier", "publié"]);
    expect(statutsPermis(droits("production"), "payé")).toEqual([
      "a_tourner",
      "a_monter",
      "a_valider",
      "a_publier",
      "publié",
    ]);
  });

  it("la Production ne peut ni annuler, ni marquer payé, ni toucher à une réservation annulée", () => {
    const permis = statutsPermis(droits("production"), "a_tourner");
    expect(permis).not.toContain("annulé");
    expect(permis).not.toContain("payé");
    expect(statutsPermis(droits("production"), "annulé")).toEqual([]);
  });

  it.each(["journaliste", "journaliste_certifie", "redacteur_en_chef"] as const)("%s n'a aucun statut", (role) => {
    expect(statutsPermis(droits(role), "a_tourner")).toEqual([]);
  });
});

describe("étape suivante et libellés", () => {
  it("suit la chaîne de production", () => {
    expect(etapeSuivante("payé")).toBe("a_tourner");
    expect(etapeSuivante("a_tourner")).toBe("a_monter");
    expect(etapeSuivante("a_publier")).toBe("publié");
    expect(etapeSuivante("publié")).toBeNull();
    expect(etapeSuivante("annulé")).toBeNull();
  });

  it("garde un statut inconnu tel quel", () => {
    expect(statutLabel("a_monter")).toBe("À monter");
    expect(statutLabel("archive")).toBe("archive");
  });
});

import { describe, expect, it } from "@jest/globals";

import {
  DROITS_RESTREINTS,
  estRedactionSeulement,
  parseProfil,
  PROFIL_AVANT_LES_ROLES,
} from "@/droits";

import { droits, profil, reponsesDuServeur, ROLES_TESTES } from "./profils";

describe("lecture du profil envoyé par le serveur", () => {
  it.each(ROLES_TESTES)("garde le rôle %s et ses droits tels quels", (role) => {
    const resultat = profil(role);
    expect(resultat.role).toBe(role);
    expect(resultat.droits).toEqual(reponsesDuServeur[role].droits);
  });

  it("classe un rôle inconnu de l'app comme « equipe », avec le libellé du serveur", () => {
    const resultat = parseProfil({ ...reponsesDuServeur.production, role: "stagiaire", role_label: "Stagiaire" });
    expect(resultat?.role).toBe("equipe");
    expect(resultat?.role_label).toBe("Stagiaire");
  });

  it("refuse un droit absent, ou qui n'est pas exactement « true »", () => {
    const resultat = parseProfil({
      role: "admin",
      droits: { voir_finances: "true", reservations: { voir: 1 }, soldes: null },
    });
    expect(resultat?.droits.voir_finances).toBe(false);
    expect(resultat?.droits.reservations.voir).toBe(false);
    expect(resultat?.droits.soldes).toBe(false);
    expect(resultat?.droits.transactions).toEqual({ voir: false, ajouter: false, modifier: false, supprimer: false });
    expect(resultat?.droits.articles.valider).toBe(false);
  });

  it("ne lit rien d'une réponse sans droits", () => {
    expect(parseProfil(null)).toBeNull();
    expect(parseProfil("admin")).toBeNull();
    expect(parseProfil({ username: "x", role: "admin" })).toBeNull();
  });
});

describe("droits d'argent : seule l'administration les a", () => {
  it.each(ROLES_TESTES.filter((role) => role !== "admin"))("%s ne voit ni montant, ni pack, ni solde, ni transaction", (role) => {
    const d = droits(role);
    expect(d.voir_finances).toBe(false);
    expect(d.soldes).toBe(false);
    expect(d.transactions.voir).toBe(false);
  });

  it("la Production lit les réservations et fait seulement évoluer leur statut", () => {
    expect(droits("production").reservations).toEqual({
      voir: true,
      ajouter: false,
      modifier: false,
      supprimer: false,
      changer_statut: true,
    });
  });
});

describe("droit de changer le statut", () => {
  it.each(["journaliste", "journaliste_certifie", "redacteur_en_chef"] as const)("%s ne l'a pas", (role) => {
    expect(droits(role).reservations.changer_statut).toBe(false);
  });

  it("serveur d'avant ce droit : qui peut modifier peut changer le statut, la lecture seule non", () => {
    const admin = parseProfil({
      role: "admin",
      droits: { reservations: { voir: true, ajouter: true, modifier: true, supprimer: true } },
    });
    const production = parseProfil({
      role: "production",
      droits: { reservations: { voir: true, ajouter: false, modifier: false, supprimer: false } },
    });
    expect(admin?.droits.reservations.changer_statut).toBe(true);
    expect(production?.droits.reservations.changer_statut).toBe(false);
  });
});

describe("compte de la rédaction seulement", () => {
  it.each(["journaliste", "journaliste_certifie", "redacteur_en_chef"] as const)("%s s'organise autour des articles", (role) => {
    expect(estRedactionSeulement(droits(role))).toBe(true);
  });

  it.each(["admin", "production"] as const)("%s n'est pas un compte de la rédaction", (role) => {
    expect(estRedactionSeulement(droits(role))).toBe(false);
  });
});

describe("droits par défaut", () => {
  it("avant le chargement du profil : pas d'argent, pas de création, pas d'articles", () => {
    expect(DROITS_RESTREINTS.voir_finances).toBe(false);
    expect(DROITS_RESTREINTS.soldes).toBe(false);
    expect(DROITS_RESTREINTS.transactions.voir).toBe(false);
    expect(DROITS_RESTREINTS.reservations.ajouter).toBe(false);
    expect(DROITS_RESTREINTS.reservations.changer_statut).toBe(false);
    expect(DROITS_RESTREINTS.articles.voir).toBe(false);
  });

  it("serveur sans adresse moi/ : comportement d'avant les rôles (tout voir)", () => {
    expect(PROFIL_AVANT_LES_ROLES.role).toBe("admin");
    expect(PROFIL_AVANT_LES_ROLES.droits.voir_finances).toBe(true);
    expect(PROFIL_AVANT_LES_ROLES.droits.transactions.voir).toBe(true);
  });
});

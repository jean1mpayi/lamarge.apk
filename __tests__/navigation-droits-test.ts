import { describe, expect, it } from "@jest/globals";

import { type Droits, DROITS_RESTREINTS } from "@/droits";
import { creationsPermises, MENU, ongletVisible } from "@/navigation-droits";

import { droits, type NomDuRole } from "./profils";

const ONGLETS = ["index", "reservation", "articles", "transaction", "settings"];

function onglets(d: Droits) {
  return ONGLETS.filter((route) => ongletVisible(route, d));
}

function menu(d: Droits) {
  return (Object.keys(MENU) as (keyof typeof MENU)[]).filter((href) => MENU[href](d));
}

// Ce que chaque rôle doit voir (lamarge/docs/PLAN_ROLES.md, section 1).
const attendu: Record<NomDuRole, { onglets: string[]; menu: string[]; plus: boolean }> = {
  admin: {
    onglets: ["index", "reservation", "transaction", "settings"],
    menu: ["/reservation", "/articles", "/evenements", "/transaction", "/settings"],
    plus: true,
  },
  production: {
    onglets: ["index", "reservation", "settings"],
    menu: ["/reservation", "/evenements", "/settings"],
    plus: false,
  },
  journaliste: { onglets: ["index", "articles", "settings"], menu: ["/articles", "/settings"], plus: false },
  journaliste_certifie: { onglets: ["index", "articles", "settings"], menu: ["/articles", "/settings"], plus: false },
  redacteur_en_chef: { onglets: ["index", "articles", "settings"], menu: ["/articles", "/settings"], plus: false },
};

describe.each(Object.keys(attendu) as NomDuRole[])("navigation du rôle %s", (role) => {
  it("onglets du bas", () => {
    expect(onglets(droits(role))).toEqual(attendu[role].onglets);
  });

  it("menu latéral", () => {
    expect(menu(droits(role))).toEqual(attendu[role].menu);
  });

  it("bouton « + »", () => {
    expect(!creationsPermises(droits(role)).aucune).toBe(attendu[role].plus);
  });
});

describe("cas particuliers", () => {
  it("l'administration peut tout créer depuis le bouton « + »", () => {
    expect(creationsPermises(droits("admin"))).toEqual({
      evenement: true,
      reservation: true,
      transaction: true,
      aucune: false,
    });
  });

  it("un écran sans onglet (fiche, formulaire, connexion) n'en a jamais", () => {
    for (const route of ["login", "reservation/[id]", "createReservation", "inconnu"]) {
      expect(ongletVisible(route, droits("admin"))).toBe(false);
    }
  });

  it("avant le chargement du profil : ni transactions, ni articles, ni « + »", () => {
    expect(onglets(DROITS_RESTREINTS)).toEqual(["index", "reservation", "settings"]);
    expect(creationsPermises(DROITS_RESTREINTS).aucune).toBe(true);
  });
});

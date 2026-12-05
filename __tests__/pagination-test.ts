/** Lecture des pages de la liste des réservations (src/pagination.ts). */
import { describe, expect, it } from "@jest/globals";

import { ajouterPage, lirePage, TAILLE_MAX, tailleRechargement } from "@/pagination";

const r = (id: string) => ({ id });

describe("lecture d'une réponse du serveur", () => {
  it("lit une page et sait s'il en reste", () => {
    const page = lirePage({ count: 45, next: "https://api/reservations/?page=2", previous: null, results: [r("a")] });
    expect(page).toEqual({ results: [r("a")], count: 45, hasMore: true });
    expect(lirePage({ count: 45, next: null, results: [r("b")] }).hasMore).toBe(false);
  });

  it("accepte le tableau d'un serveur plus ancien : tout est chargé", () => {
    expect(lirePage([r("a"), r("b")])).toEqual({ results: [r("a"), r("b")], count: 2, hasMore: false });
  });

  it("ne plante pas sur une réponse illisible", () => {
    expect(lirePage(null)).toEqual({ results: [], count: 0, hasMore: false });
    expect(lirePage({ detail: "Page non valide." })).toEqual({ results: [], count: 0, hasMore: false });
  });
});

describe("rechargement et ajout de pages", () => {
  it("recharge ce qui était affiché, sans dépasser le plafond du serveur", () => {
    expect(tailleRechargement(1)).toBe(20);
    expect(tailleRechargement(3)).toBe(60);
    expect(tailleRechargement(12)).toBe(TAILLE_MAX);
    expect(tailleRechargement(0)).toBe(20);
  });

  it("ajoute une page sans doublon", () => {
    expect(ajouterPage([r("a"), r("b")], [r("b"), r("c")])).toEqual([r("a"), r("b"), r("c")]);
  });
});

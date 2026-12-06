/** Filtres de la liste des réservations (src/reservation-list.ts). */
import { describe, expect, it } from "@jest/globals";

import {
  activeFilterCount,
  bornesDuMois,
  getInitials,
  initialFilters,
  listParams,
  moisLabel,
  type ReservationFilters,
  sortOptionsFor,
  TOUS_LES_STATUTS,
} from "@/reservation-list";

const decembre = new Date(2026, 11, 1);

describe("paramètres envoyés au serveur", () => {
  it("par défaut : le mois du calendrier, sans les publiées ni les annulées", () => {
    expect(listParams(initialFilters, "", true, decembre)).toEqual({
      ordering: "date_of_shooting",
      exclure_statut: "publié,annulé",
      du: "2026-12-01",
      au: "2026-12-31",
    });
  });

  it("montre les publiées ou annulées seulement si on choisit leur statut, ou tous", () => {
    expect(listParams({ ...initialFilters, status: "publié" }, "", true, decembre)).toMatchObject({
      status: "publié",
    });
    const tous = listParams({ ...initialFilters, status: TOUS_LES_STATUTS }, "", true, decembre);
    expect(tous).not.toHaveProperty("status");
    expect(tous).not.toHaveProperty("exclure_statut");
  });

  it("toutes les dates : ni du ni au", () => {
    const params = listParams({ ...initialFilters, period: "toutes" }, "", true, decembre);
    expect(params).not.toHaveProperty("du");
    expect(params).not.toHaveProperty("au");
  });

  it("une recherche porte sur toutes les dates et tous les statuts", () => {
    expect(listParams(initialFilters, "Zetri", true, decembre)).toEqual({
      ordering: "date_of_shooting",
      search: "Zetri",
    });
  });

  it("envoie chaque filtre rempli, la date précise à la place du mois", () => {
    const filters: ReservationFilters = {
      reservationType: "musique",
      category: "premium",
      status: "a_monter",
      shootingDate: new Date(2026, 11, 5, 12),
      period: "mois",
      ordering: "-created_at",
    };
    expect(listParams(filters, "", true, decembre)).toEqual({
      ordering: "-created_at",
      reservation_type: "musique",
      category: "premium",
      status: "a_monter",
      date_tournage: "2026-12-05",
    });
    expect(listParams(filters, "Zetri", true, decembre)).toEqual({
      ordering: "-created_at",
      reservation_type: "musique",
      category: "premium",
      status: "a_monter",
      date_tournage: "2026-12-05",
      search: "Zetri",
    });
  });

  it("n'envoie pas le pack sans le droit de voir les finances", () => {
    const params = listParams({ ...initialFilters, category: "premium" }, "", false, decembre);
    expect(params).not.toHaveProperty("category");
  });
});

describe("tri, compteur et initiales", () => {
  it("ne propose pas le tri par pack sans le droit de voir les finances", () => {
    expect(sortOptionsFor(false).map((option) => option.value)).not.toContain("pack");
    expect(sortOptionsFor(true).map((option) => option.value)).toContain("pack");
  });

  it("compte les filtres actifs", () => {
    expect(activeFilterCount(initialFilters)).toBe(0);
    expect(activeFilterCount({ ...initialFilters, status: "a_tourner", shootingDate: new Date() })).toBe(2);
    expect(activeFilterCount({ ...initialFilters, period: "toutes" })).toBe(1);
  });

  it("donne les bornes et le nom du mois, février et années bissextiles compris", () => {
    expect(bornesDuMois(new Date(2028, 1, 1))).toEqual({ du: "2028-02-01", au: "2028-02-29" });
    expect(moisLabel(decembre)).toBe("décembre 2026");
  });

  it("prend les deux premières initiales", () => {
    expect(getInitials("  Kinshasa Talks Show ")).toBe("KT");
    expect(getInitials("zetri")).toBe("Z");
  });
});

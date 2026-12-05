/** Filtres de la liste des réservations (src/reservation-list.ts). */
import { describe, expect, it } from "@jest/globals";

import {
  activeFilterCount,
  getInitials,
  initialFilters,
  listParams,
  sortOptionsFor,
} from "@/reservation-list";

describe("paramètres envoyés au serveur", () => {
  it("n'envoie que le tri sans filtre", () => {
    expect(listParams(initialFilters, "", true)).toEqual({ ordering: "date_of_shooting" });
  });

  it("envoie chaque filtre rempli, la date au format AAAA-MM-JJ", () => {
    const filters = {
      reservationType: "musique",
      category: "premium",
      status: "a_monter",
      shootingDate: new Date(2026, 11, 5, 12),
      ordering: "-created_at",
    };
    expect(listParams(filters, "Zetri", true)).toEqual({
      ordering: "-created_at",
      reservation_type: "musique",
      category: "premium",
      status: "a_monter",
      date_tournage: "2026-12-05",
      search: "Zetri",
    });
  });

  it("n'envoie pas le pack sans le droit de voir les finances", () => {
    const params = listParams({ ...initialFilters, category: "premium" }, "", false);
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
  });

  it("prend les deux premières initiales", () => {
    expect(getInitials("  Kinshasa Talks Show ")).toBe("KT");
    expect(getInitials("zetri")).toBe("Z");
  });
});

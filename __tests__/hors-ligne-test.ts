/** Consultation hors ligne : règles (src/hors-ligne.ts) et magasins (src/cache-reservations.ts). */
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import {
  memoriser,
  memoriserFiches,
  relire,
  viderCacheReservations,
} from "@/cache-reservations";
import { depuis, lireMagasin, type Magasin, ranger } from "@/hors-ligne";

// Fichiers simulés en mémoire : le module du téléphone (expo-file-system) n'est pas chargé. Jest remonte
// jest.mock avant les imports ; `mockFichiers` n'est lu qu'à l'appel des fonctions.
const mockFichiers = new Map<string, string>();
jest.mock("@/stockage-local", () => ({
  lireTexte: async (nom: string) => mockFichiers.get(nom) ?? null,
  ecrireTexte: async (nom: string, texte: string) => {
    mockFichiers.set(nom, texte);
  },
  viderStockage: async () => {
    mockFichiers.clear();
  },
}));

describe("rangement des copies", () => {
  const t0 = new Date("2026-12-06T10:00:00Z");
  const t1 = new Date("2026-12-06T11:00:00Z");

  it("remplace une entrée existante et date chaque copie", () => {
    const magasin = ranger<number>({}, [{ cle: "a", data: 1 }], t0, 5);
    const suivant = ranger(magasin, [{ cle: "a", data: 2 }], t1, 5);
    expect(suivant).toEqual({ a: { data: 2, savedAt: t1.toISOString() } });
  });

  it("ne garde que les plus récentes au-delà de la limite", () => {
    const ancien: Magasin<number> = ranger({}, [{ cle: "vieux", data: 0 }], t0, 3);
    const suivant = ranger(
      ancien,
      [
        { cle: "a", data: 1 },
        { cle: "b", data: 2 },
        { cle: "c", data: 3 },
      ],
      t1,
      3,
    );
    expect(Object.keys(suivant).sort()).toEqual(["a", "b", "c"]);
  });

  it("lit un fichier abîmé ou d'une autre forme comme un magasin vide", () => {
    expect(lireMagasin(null)).toEqual({});
    expect(lireMagasin("{pas du json")).toEqual({});
    expect(lireMagasin("[1, 2]")).toEqual({});
    expect(lireMagasin('{"a": {"data": 1}, "b": {"data": 2, "savedAt": "x"}}')).toEqual({
      b: { data: 2, savedAt: "x" },
    });
  });
});

describe("date de la copie", () => {
  const now = new Date(2026, 11, 6, 15, 0);

  it("dit aujourd'hui, hier ou la date", () => {
    expect(depuis(new Date(2026, 11, 6, 14, 5).toISOString(), now)).toBe("aujourd’hui à 14:05");
    expect(depuis(new Date(2026, 11, 5, 9, 12).toISOString(), now)).toBe("hier à 09:12");
    expect(depuis(new Date(2026, 11, 3, 18, 0).toISOString(), now)).toMatch(/^le 3 déc\.? à 18:00$/);
    expect(depuis("n'importe quoi", now)).toBe("à une date inconnue");
  });
});

describe("magasins des réservations", () => {
  beforeEach(async () => {
    await viderCacheReservations();
  });

  it("relit la liste gardée pour les mêmes filtres seulement", async () => {
    await memoriser("listes", [{ cle: '{"status":"a_monter"}', data: { totalCount: 5 } }]);
    expect((await relire<{ totalCount: number }>("listes", '{"status":"a_monter"}'))?.data).toEqual({
      totalCount: 5,
    });
    expect(await relire("listes", '{"status":"publié"}')).toBeNull();
  });

  it("garde chaque réservation vue comme fiche, sans perdre d'écriture simultanée", async () => {
    await Promise.all([
      memoriserFiches([{ id: "r1", name: "Zetri" }]),
      memoriserFiches([{ id: "r2", name: "Kinshasa Talks" }]),
    ]);
    expect((await relire<{ name: string }>("fiches", "r1"))?.data.name).toBe("Zetri");
    expect((await relire<{ name: string }>("fiches", "r2"))?.data.name).toBe("Kinshasa Talks");
  });

  it("efface tout, y compris une copie demandée juste avant", async () => {
    const enCours = memoriserFiches([{ id: "r3", name: "Ancien compte" }]);
    await viderCacheReservations();
    await enCours;
    expect(await relire("fiches", "r3")).toBeNull();
  });
});

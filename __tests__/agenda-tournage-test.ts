/** Événement d'agenda d'un tournage (src/agenda-tournage.ts). */
import { describe, expect, it } from "@jest/globals";

import { debutTournage, evenementTournage, type TournagePourAgenda } from "@/agenda-tournage";

const tournage: TournagePourAgenda = {
  name: "Zetri Lds",
  domain: "Musique",
  phone_number: "+243990000000",
  date_of_shooting: "2026-12-12",
  time: "10:00:00",
  status: "a_tourner",
};
const avant = new Date("2026-12-06T09:00:00Z");

describe("heure du tournage", () => {
  it("lit l'heure de Kinshasa (UTC+1), quel que soit le fuseau du téléphone", () => {
    expect(debutTournage("2026-12-12", "10:00:00")?.toISOString()).toBe("2026-12-12T09:00:00.000Z");
    expect(debutTournage("2026-12-12", "14:30")?.toISOString()).toBe("2026-12-12T13:30:00.000Z");
  });

  it("refuse une date ou une heure illisible ou impossible", () => {
    expect(debutTournage("2026-02-31", "10:00")).toBeNull();
    expect(debutTournage("12/12/2026", "10:00")).toBeNull();
    expect(debutTournage("2026-12-12", "25:00")).toBeNull();
    expect(debutTournage("2026-12-12", "")).toBeNull();
  });
});

describe("événement proposé", () => {
  it("dure deux heures et reprend le domaine, la catégorie et le téléphone", () => {
    const evenement = evenementTournage(tournage, { now: avant, typeLabel: "Gospel" });
    expect(evenement?.title).toBe("Tournage : Zetri Lds");
    expect(evenement?.endDate.toISOString()).toBe("2026-12-12T11:00:00.000Z");
    expect(evenement?.notes).toBe(
      "Domaine : Musique\nCatégorie : Gospel\nTéléphone : +243990000000\nRéservation La Marge",
    );
  });

  it("n'est pas proposé pour un tournage annulé ou terminé", () => {
    expect(evenementTournage({ ...tournage, status: "annulé" }, { now: avant })).toBeNull();
    expect(evenementTournage(tournage, { now: new Date("2026-12-12T11:00:00Z") })).toBeNull();
    // Commencé mais pas fini : encore proposé.
    expect(evenementTournage(tournage, { now: new Date("2026-12-12T10:00:00Z") })).not.toBeNull();
  });

  it("laisse de côté les informations absentes", () => {
    const evenement = evenementTournage(
      { ...tournage, domain: "", phone_number: null },
      { now: avant },
    );
    expect(evenement?.notes).toBe("Réservation La Marge");
  });
});

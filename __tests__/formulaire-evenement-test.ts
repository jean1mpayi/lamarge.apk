/** Formulaire de création d'un événement (src/event-form.ts). */
import { describe, expect, it } from "@jest/globals";
import type { ImagePickerAsset } from "expo-image-picker";

import {
  buildEventFormData,
  combine,
  defaultStart,
  type EventForm,
  eventFormProblem,
  initialForm,
  joinWithEt,
} from "@/event-form";

const debut = new Date(2026, 11, 20, 20, 0);
const rempli: EventForm = { ...initialForm, title: "Concert", venue_name: "Salle des fêtes" };
const dates = { startsAt: debut, endsAt: null, doorsOpenAt: null };

describe("contrôle avant envoi", () => {
  it("cite tous les champs obligatoires manquants dans un seul message", () => {
    expect(eventFormProblem(initialForm, false, { ...dates, startsAt: null })).toEqual({
      title: "Formulaire incomplet",
      message: "Ajoutez le titre, l’image, la date de début et le lieu.",
    });
  });

  it("laisse partir un formulaire complet", () => {
    expect(eventFormProblem(rempli, true, dates)).toBeNull();
  });

  it("refuse une fin avant le début", () => {
    const endsAt = new Date(2026, 11, 20, 18, 0);
    expect(eventFormProblem(rempli, true, { ...dates, endsAt })?.title).toBe("Dates incohérentes");
  });

  it("accepte la virgule décimale et refuse un prix négatif", () => {
    expect(eventFormProblem({ ...rempli, price_from: "12,50" }, true, dates)).toBeNull();
    expect(eventFormProblem({ ...rempli, price_from: "-5" }, true, dates)?.title).toBe(
      "Prix invalide",
    );
    // Entrée gratuite : le prix n'est pas regardé.
    expect(eventFormProblem({ ...rempli, is_free: true, price_from: "-5" }, true, dates)).toBeNull();
  });

  it("vérifie les liens, l'e-mail et l'âge", () => {
    expect(eventFormProblem({ ...rempli, booking_url: "billets.cd" }, true, dates)?.message).toBe(
      "Lien de réservation : commencez par https://",
    );
    expect(eventFormProblem({ ...rempli, contact_email: "contact@" }, true, dates)?.title).toBe(
      "E-mail invalide",
    );
    expect(eventFormProblem({ ...rempli, age_restriction: "120" }, true, dates)?.title).toBe(
      "Âge invalide",
    );
  });
});

describe("dates et textes", () => {
  it("propose par défaut dans une semaine à 20 h", () => {
    const start = defaultStart(new Date(2026, 11, 6, 9, 30));
    expect([start.getDate(), start.getHours(), start.getMinutes()]).toEqual([13, 20, 0]);
  });

  it("ne remplace que la date ou que l'heure", () => {
    const picked = new Date(2027, 0, 2, 7, 15);
    expect(combine(debut, picked, "date")).toEqual(new Date(2027, 0, 2, 20, 0));
    expect(combine(debut, picked, "time")).toEqual(new Date(2026, 11, 20, 7, 15));
  });

  it("relie les éléments par des virgules et « et »", () => {
    expect(joinWithEt(["a"])).toBe("a");
    expect(joinWithEt(["a", "b", "c"])).toBe("a, b et c");
  });
});

describe("corps envoyé au serveur", () => {
  const image = { uri: "file:///affiche.jpg", width: 1200, height: 630 } as ImagePickerAsset;

  it("n'envoie pas de prix pour une entrée gratuite et garde les valeurs par défaut", () => {
    const body = buildEventFormData(
      { ...rempli, is_free: true, price_from: "15", city: " ", booking_label: "" },
      image,
      debut,
      { endsAt: null, doorsOpenAt: new Date(2026, 11, 20, 19, 0) },
    );
    expect(body.get("price_from")).toBeNull();
    expect(body.get("is_free")).toBe("true");
    expect(body.get("city")).toBe("Kinshasa");
    expect(body.get("booking_label")).toBe("Réserver");
    expect(body.get("doors_open_at")).toBe("19:00");
    expect(body.get("starts_at")).toBe(debut.toISOString());
  });
});

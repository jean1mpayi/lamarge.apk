/** Bouton « Contacter » : WhatsApp Business d'abord, ouverture habituelle sinon (src/whatsapp.ts). */
import { describe, expect, it, jest } from "@jest/globals";

import { ouvrirAvecRepli } from "@/whatsapp";

const lien = "https://wa.me/243810000000";

describe("ouverture de WhatsApp", () => {
  it("s'arrête là si WhatsApp Business a reçu le lien", async () => {
    const repli = jest.fn(async () => true);
    await ouvrirAvecRepli(lien, async () => true, repli);
    expect(repli).not.toHaveBeenCalled();
  });

  it("ouvre le lien comme avant si WhatsApp Business est absent ou en erreur", async () => {
    const repli = jest.fn(async (_url: string) => true);
    await ouvrirAvecRepli(lien, async () => false, repli);
    await ouvrirAvecRepli(lien, async () => {
      throw new Error("module indisponible");
    }, repli);
    expect(repli.mock.calls).toEqual([[lien], [lien]]);
  });

  it("ouvre le lien comme avant sur un téléphone sans le module", async () => {
    const repli = jest.fn(async (_url: string) => true);
    await ouvrirAvecRepli(lien, null, repli);
    expect(repli).toHaveBeenCalledWith(lien);
  });
});

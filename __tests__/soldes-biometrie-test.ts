/** Soldes avec l'empreinte : règles (src/soldes-biometrie.ts). */
import { describe, expect, it } from "@jest/globals";
import { AxiosError, AxiosHeaders } from "axios";

import { codeRefuse, issueBiometrie, nomBiometrie } from "@/soldes-biometrie";

function erreurHttp(status: number) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError("refus", undefined, config, undefined, {
    status,
    statusText: "",
    data: {},
    headers: {},
    config,
  });
}

describe("nom de la méthode", () => {
  it("nomme l'empreinte d'abord, selon le système", () => {
    expect(nomBiometrie([2, 1], "android")).toBe("l’empreinte digitale");
    expect(nomBiometrie([1], "ios")).toBe("Touch ID");
    expect(nomBiometrie([2], "ios")).toBe("Face ID");
    expect(nomBiometrie([2], "android")).toBe("la reconnaissance faciale");
    expect(nomBiometrie([], "android")).toBe("la biométrie");
  });
});

describe("suite donnée à la biométrie", () => {
  const nom = "l’empreinte digitale";

  it("affiche les soldes quand elle réussit", () => {
    expect(issueBiometrie({ success: true }, nom)).toEqual({ ok: true });
  });

  it("passe au code sans message quand la personne annule ou choisit le code", () => {
    for (const error of ["user_cancel", "user_fallback", "system_cancel", "app_cancel"]) {
      expect(issueBiometrie({ success: false, error }, nom)).toEqual({ ok: false, message: null });
    }
  });

  it("explique pourquoi le code est demandé dans les autres cas", () => {
    expect(issueBiometrie({ success: false, error: "lockout" }, nom)).toEqual({
      ok: false,
      message: "Trop d’essais avec l’empreinte digitale : saisissez le code.",
    });
    expect(issueBiometrie({ success: false, error: "not_enrolled" }, nom)).toEqual({
      ok: false,
      message: "L’empreinte digitale n’est plus disponible : saisissez le code.",
    });
    expect(issueBiometrie({ success: false, error: "authentication_failed" }, nom)).toEqual({
      ok: false,
      message: "Identification impossible : saisissez le code.",
    });
  });
});

describe("code mémorisé refusé", () => {
  it("n'oublie le code que si le serveur le refuse (400)", () => {
    expect(codeRefuse(erreurHttp(400))).toBe(true);
    expect(codeRefuse(erreurHttp(429))).toBe(false);
    expect(codeRefuse(new Error("hors ligne"))).toBe(false);
  });
});

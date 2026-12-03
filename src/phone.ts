/**
 * Numéros de téléphone des clients : pays et indicatifs, découpage, affichage et lien WhatsApp.
 *
 * La liste des pays vient du serveur (`GET reservations/indicatifs/`), chargée une fois par lancement.
 * Les numéros sont enregistrés au format international sans espaces (« +243814343139 ») ; les anciennes
 * réservations ont un format local congolais (« 0990000000 »), lu comme un numéro de la RDC.
 */
import { useEffect, useState } from "react";
import api from "@/api";

export type Country = {
  /** Code ISO à deux lettres (« CD ») : le drapeau en est tiré. */
  code: string;
  name: string;
  /** « +243 », ou « +1 876 » pour les pays nord-américains à indicatif régional. */
  dialCode: string;
};

type CountryResponse = { code: string; nom: string; indicatif: string }[];

export const DEFAULT_COUNTRY: Country = {
  code: "CD",
  name: "République démocratique du Congo",
  dialCode: "+243",
};

/** Indicatifs partagés par plusieurs pays : celui à choisir pour un numéro déjà enregistré. */
const PREFERRED_FOR_SHARED_CODE = ["CD", "US", "GB", "RU", "IT", "GP", "RE"];

let loadedCountries: Country[] | null = null;
let pendingRequest: Promise<Country[]> | null = null;

function parseCountries(data: unknown): Country[] {
  if (!Array.isArray(data)) return [];
  return (data as Partial<CountryResponse[number]>[]).flatMap((country) =>
    typeof country?.code === "string" &&
    typeof country.nom === "string" &&
    typeof country.indicatif === "string"
      ? [{ code: country.code, name: country.nom, dialCode: country.indicatif }]
      : [],
  );
}

export function loadCountries(): Promise<Country[]> {
  if (loadedCountries) return Promise.resolve(loadedCountries);

  pendingRequest ??= api
    .get<unknown>("reservations/indicatifs/")
    .then(({ data }) => {
      const countries = parseCountries(data);
      if (countries.length === 0) {
        throw new Error("Le serveur n'a renvoyé aucun pays.");
      }
      loadedCountries = countries;
      return countries;
    })
    .finally(() => {
      pendingRequest = null;
    });

  return pendingRequest;
}

/** Pays du sélecteur : la RDC tout de suite, la liste complète dès qu'elle arrive du serveur. */
export function useCountries() {
  const [countries, setCountries] = useState<Country[]>(
    () => loadedCountries ?? [DEFAULT_COUNTRY],
  );

  useEffect(() => {
    let isActive = true;
    void loadCountries()
      .then((serverCountries) => {
        if (isActive) setCountries(serverCountries);
      })
      .catch(() => {
        // Hors ligne ou adresse pas encore déployée : la RDC reste proposée.
      });
    return () => {
      isActive = false;
    };
  }, []);

  return countries;
}

/** « CD » → 🇨🇩 (lettres régionales Unicode). */
export function flagEmoji(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return "🏳️";
  return String.fromCodePoint(
    ...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65),
  );
}

export function dialDigits(country: Country) {
  return country.dialCode.replace(/\D/g, "");
}

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** Numéro international sans « + » ; le format local des anciennes réservations est lu comme congolais. */
export function internationalDigits(value: string | null | undefined) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("+")) return onlyDigits(trimmed);
  const digits = onlyDigits(trimmed);
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `${dialDigits(DEFAULT_COUNTRY)}${digits.slice(1)}`;
  return digits;
}

/** Pays dont l'indicatif est le plus long début du numéro international. */
function countryOf(digits: string, countries: Country[]) {
  let best: Country | null = null;
  for (const country of countries) {
    const code = dialDigits(country);
    if (!digits.startsWith(code)) continue;
    const bestCode = best ? dialDigits(best) : "";
    if (
      code.length > bestCode.length ||
      (code.length === bestCode.length &&
        PREFERRED_FOR_SHARED_CODE.includes(country.code) &&
        !PREFERRED_FOR_SHARED_CODE.includes(best?.code ?? ""))
    ) {
      best = country;
    }
  }
  return best;
}

/** Numéro enregistré → pays + numéro national, pour préremplir le champ en modification. */
export function splitPhoneNumber(
  value: string | null | undefined,
  countries: Country[],
): { country: Country; national: string } {
  const digits = internationalDigits(value);
  const country = countryOf(digits, countries);
  if (!country) {
    return { country: DEFAULT_COUNTRY, national: onlyDigits(value ?? "") };
  }
  return { country, national: digits.slice(dialDigits(country).length) };
}

/** Pays + saisie → « +243814343139 ». Le 0 de début du numéro national est retiré (0814… → 814…),
 * sauf en Italie et au Vatican où il fait partie du numéro. */
export function composePhoneNumber(country: Country, national: string) {
  let digits = onlyDigits(national);
  if (!["IT", "VA"].includes(country.code)) {
    digits = digits.replace(/^0+/, "");
  }
  return digits ? `+${dialDigits(country)}${digits}` : "";
}

function groupDigits(digits: string) {
  return digits.match(/.{1,3}/g)?.join(" ") ?? digits;
}

/** « +243814343139 » → « +243 814 343 139 » ; « 0990000000 » → « +243 990 000 000 ». */
export function formatPhoneNumber(
  value: string | null | undefined,
  countries: Country[] = [DEFAULT_COUNTRY],
) {
  const digits = internationalDigits(value);
  if (!digits) return "—";
  const country = countryOf(digits, countries);
  if (!country) return `+${groupDigits(digits)}`;
  return `${country.dialCode} ${groupDigits(digits.slice(dialDigits(country).length))}`;
}

/** Lien qui ouvre une conversation WhatsApp avec ce numéro, ou `null` s'il est trop court. */
export function whatsappUrl(value: string | null | undefined) {
  const digits = internationalDigits(value);
  return digits.length >= 7 ? `https://wa.me/${digits}` : null;
}

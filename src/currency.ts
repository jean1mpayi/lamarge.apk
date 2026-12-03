import api from "@/api";

export type CurrencyOption = {
  code: string;
  label: string;
};

type AccountResponse = {
  devises_disponibles: CurrencyOption[];
};

export async function loadCurrencyOptions() {
  const response = await api.get<AccountResponse>("reservations/compte/");
  const currencies = response.data.devises_disponibles;

  if (!Array.isArray(currencies) || currencies.length === 0) {
    throw new Error("Le serveur n'a renvoyé aucune devise disponible.");
  }

  return currencies;
}

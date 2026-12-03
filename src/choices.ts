/**
 * Listes de choix servies par le backend (packs, catégories…) : chargées une fois par lancement de
 * l'app, pour qu'une valeur ajoutée côté serveur apparaisse sans nouvelle version de l'app.
 *
 * En attendant la réponse, hors ligne ou si le serveur ne fournit pas encore l'adresse, l'app affiche
 * la liste connue à sa sortie.
 */
import { useEffect, useState } from "react";
import api from "@/api";

export type ChoiceOption = { label: string; value: string };

type ChoiceResponse = { code: string; label: string }[];

function parseChoices(data: unknown): ChoiceOption[] {
  if (!Array.isArray(data)) return [];
  return (data as Partial<ChoiceResponse[number]>[]).flatMap((choice) =>
    typeof choice?.code === "string" && typeof choice.label === "string"
      ? [{ label: choice.label, value: choice.code }]
      : [],
  );
}

/** Chargement unique par lancement + hook d'affichage, pour une adresse `[{code, label}]`. */
export function createServerChoices(endpoint: string, known: ChoiceOption[]) {
  let loaded: ChoiceOption[] | null = null;
  let pending: Promise<ChoiceOption[]> | null = null;

  function load(): Promise<ChoiceOption[]> {
    if (loaded) return Promise.resolve(loaded);

    pending ??= api
      .get<unknown>(endpoint)
      .then(({ data }) => {
        const choices = parseChoices(data);
        if (choices.length === 0) {
          throw new Error(`Le serveur n'a renvoyé aucun choix (${endpoint}).`);
        }
        loaded = choices;
        return choices;
      })
      .finally(() => {
        pending = null;
      });

    return pending;
  }

  /** La liste connue tout de suite, remplacée par celle du serveur dès qu'elle arrive. */
  function useChoices() {
    const [choices, setChoices] = useState<ChoiceOption[]>(() => loaded ?? known);

    useEffect(() => {
      let isActive = true;
      void load()
        .then((serverChoices) => {
          if (isActive) setChoices(serverChoices);
        })
        .catch(() => {
          // Serveur injoignable ou adresse pas encore déployée : on garde la liste connue.
        });
      return () => {
        isActive = false;
      };
    }, []);

    return choices;
  }

  return { load, useChoices };
}

/** Libellé d'une valeur ; la valeur brute si elle est inconnue (ajoutée depuis, liste pas encore chargée). */
export function choiceLabel(options: ChoiceOption[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

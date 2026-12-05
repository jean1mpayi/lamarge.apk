/**
 * Web : pas de suivi des plantages (src/suivi-erreurs.ts sert aux builds Android et iOS). Sentry n'est pas chargé
 * du tout sur le web : son import, même sans l'initialiser, s'inscrit dans des registres globaux à chaque rendu
 * côté serveur de l'aperçu web, et Metro finissait par manquer de mémoire.
 */
import type { ComponentType } from "react";

export const suiviActif = false;

export const suivreNavigation: (navigationRef: unknown) => void = () => undefined;

export const definirRole: (role: string | null) => void = () => undefined;

export const signalerErreur: (error: unknown) => void = () => undefined;

export function envelopperRacine<P extends Record<string, unknown>>(Racine: ComponentType<P>) {
  return Racine;
}

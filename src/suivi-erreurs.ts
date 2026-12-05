/**
 * Suivi des plantages avec Sentry (README, « Suivi des plantages »).
 *
 * - Actif seulement dans les builds Android et iOS qui ont reçu la variable `EXPO_PUBLIC_SENTRY_DSN` (build ou
 *   mise à jour EAS). En développement ou sans cette variable, Sentry n'est même pas initialisé : rien n'est envoyé
 *   et rien ne s'accroche à l'app. Sur le web, c'est suivi-erreurs.web.ts qui est chargé, sans Sentry.
 * - Aucune donnée personnelle : ni adresse IP, ni nom, ni courriel, ni capture d'écran. Seul le rôle du compte
 *   (admin, production, journaliste…) accompagne une erreur, pour retrouver un problème lié aux droits.
 * - Importé en tout premier par src/app/_layout.tsx, pour attraper aussi les erreurs du démarrage.
 */
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";
import type { ComponentType } from "react";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

export const suiviActif = Boolean(dsn) && !__DEV__;

/** Écrans parcourus avant une erreur ; reliée au routeur dans src/app/_layout.tsx. */
const integrationNavigation = suiviActif ? Sentry.reactNavigationIntegration() : null;

if (suiviActif) {
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    // « production » ou « preview » : le canal des mises à jour du build (eas.json).
    environment: Updates.channel || "production",
    // Une navigation sur dix mesurée : assez pour voir les écrans lents sans dépasser l'offre gratuite.
    tracesSampleRate: 0.1,
    integrations: integrationNavigation ? [integrationNavigation] : [],
  });
}

export function suivreNavigation(navigationRef: unknown) {
  integrationNavigation?.registerNavigationContainer(navigationRef);
}

export function definirRole(role: string | null) {
  if (suiviActif) Sentry.setTag("role", role ?? "deconnecte");
}

export function signalerErreur(error: unknown) {
  if (suiviActif) Sentry.captureException(error);
}

/** Composant racine enveloppé par Sentry quand le suivi est actif, inchangé sinon. */
export function envelopperRacine<P extends Record<string, unknown>>(Racine: ComponentType<P>) {
  return suiviActif ? Sentry.wrap(Racine) : Racine;
}

/** Web : seulement la version (pas de mises à jour EAS, expo-updates n'est pas chargé). Voir version-app.ts. */
import Constants from "expo-constants";

export function versionLabel() {
  return `La Marge · version ${Constants.expoConfig?.version ?? "?"}`;
}

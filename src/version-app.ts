/**
 * Version installée, et mise à jour reçue s'il y en a une (EAS Update), affichées en bas de Réglages : à demander
 * quand quelqu'un signale un problème. Version web sans expo-updates : version-app.web.ts.
 */
import Constants from "expo-constants";
import * as Updates from "expo-updates";

export function versionLabel() {
  const version = `La Marge · version ${Constants.expoConfig?.version ?? "?"}`;
  if (!Updates.isEnabled || Updates.isEmbeddedLaunch || !Updates.updateId) {
    return version;
  }
  const date = Updates.createdAt
    ? ` du ${Updates.createdAt.toLocaleDateString("fr-FR")}`
    : "";
  return `${version} · mise à jour${date} (${Updates.updateId.slice(0, 8)})`;
}

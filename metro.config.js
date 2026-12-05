// Configuration d'Expo, avec les identifiants que Sentry ajoute aux cartes des sources : sans eux, les erreurs
// des builds de production ne montrent pas les bonnes lignes du code (README, « Suivi des plantages »).
const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withNativeWind } = require("nativewind/metro");

const config = getSentryExpoConfig(__dirname);

module.exports = withNativeWind(config, { input: "./src/global.css" });

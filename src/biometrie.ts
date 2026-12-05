/**
 * Empreinte (ou Face ID) pour les soldes, sur le téléphone. Règles : src/soldes-biometrie.ts ; web :
 * src/biometrie.web.ts.
 *
 * Le serveur demande toujours le code PIN des soldes. Quand la personne l'accepte, le code est gardé dans
 * le stockage chiffré du téléphone (Keychain, Keystore) et l'app ne le relit qu'après une biométrie forte
 * réussie, sans repli sur le code de verrouillage du téléphone. Il est effacé à la déconnexion.
 */
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import {
  type Biometrie,
  issueBiometrie,
  nomBiometrie,
  SANS_BIOMETRIE,
} from "@/soldes-biometrie";

const CODE_KEY = "soldes_pin_biometrie";

export async function lireBiometrie(): Promise<Biometrie> {
  try {
    const [materiel, niveau, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.getEnrolledLevelAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    return {
      disponible: materiel && niveau >= LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG,
      nom: nomBiometrie(types, Platform.OS),
    };
  } catch {
    return SANS_BIOMETRIE;
  }
}

export async function confirmerParBiometrie(biometrie: Biometrie) {
  try {
    const reponse = await LocalAuthentication.authenticateAsync({
      promptMessage: "Afficher les soldes",
      cancelLabel: "Saisir le code",
      fallbackLabel: "Saisir le code",
      disableDeviceFallback: true,
      biometricsSecurityLevel: "strong",
    });
    return issueBiometrie(reponse, biometrie.nom);
  } catch {
    return issueBiometrie({ success: false, error: "unknown" }, biometrie.nom);
  }
}

export async function lireCodeMemorise() {
  try {
    return await SecureStore.getItemAsync(CODE_KEY);
  } catch {
    return null;
  }
}

export async function memoriserCode(code: string) {
  await SecureStore.setItemAsync(CODE_KEY, code);
}

export async function oublierCode() {
  try {
    await SecureStore.deleteItemAsync(CODE_KEY);
  } catch {
    // Rien à effacer.
  }
}

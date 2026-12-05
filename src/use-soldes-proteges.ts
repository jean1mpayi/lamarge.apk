/**
 * Affichage des soldes de l'accueil : l'empreinte (ou Face ID) quand le code a été mémorisé, sinon le code
 * PIN (src/components/balance-pin-modal.tsx). Le serveur vérifie le code dans les deux cas
 * (`POST api/reservations/compte/pin/`). Règles : src/soldes-biometrie.ts ; téléphone : src/biometrie.ts.
 */
import { useCallback, useState } from "react";

import {
  confirmerParBiometrie,
  lireBiometrie,
  lireCodeMemorise,
  memoriserCode,
  oublierCode,
} from "@/biometrie";
import { getApiErrorMessage } from "@/components/toast";
import { type HomeCompte, verifyBalancePin } from "@/home";
import { type Biometrie, codeRefuse, SANS_BIOMETRIE } from "@/soldes-biometrie";

export function useSoldesProteges(onComptes: (comptes: HomeCompte[]) => void) {
  const [isVisible, setIsVisible] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isPinModalVisible, setIsPinModalVisible] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [biometrie, setBiometrie] = useState<Biometrie>(SANS_BIOMETRIE);
  const [hasCode, setHasCode] = useState(false);

  const ouvrirCode = (message: string | null) => {
    setNotice(message);
    setIsPinModalVisible(true);
  };

  const afficher = async () => {
    setIsChecking(true);
    try {
      const [nextBiometrie, code] = await Promise.all([lireBiometrie(), lireCodeMemorise()]);
      setBiometrie(nextBiometrie);
      setHasCode(code !== null);
      if (!code || !nextBiometrie.disponible) {
        ouvrirCode(null);
        return;
      }
      const issue = await confirmerParBiometrie(nextBiometrie);
      if (!issue.ok) {
        ouvrirCode(issue.message);
        return;
      }
      try {
        onComptes(await verifyBalancePin(code));
        setIsVisible(true);
      } catch (error) {
        if (codeRefuse(error)) {
          await oublierCode();
          setHasCode(false);
          ouvrirCode("Le code des soldes a changé : saisissez le nouveau code.");
        } else {
          ouvrirCode(getApiErrorMessage(error, "Vérification impossible. Réessayez."));
        }
      }
    } finally {
      setIsChecking(false);
    }
  };

  const toggle = () => {
    if (isVisible) {
      setIsVisible(false);
      return;
    }
    if (!isChecking) void afficher();
  };

  /** Les soldes se masquent à nouveau quand on quitte l'accueil. */
  const masquer = useCallback(() => setIsVisible(false), []);

  const fermerCode = () => {
    setIsPinModalVisible(false);
    setNotice(null);
  };

  const codeVerifie = async (comptes: HomeCompte[], code: string, memoriser: boolean) => {
    onComptes(comptes);
    setIsVisible(true);
    fermerCode();
    // Un code déjà mémorisé est remplacé par celui qui vient d'être accepté (il a pu changer).
    if (memoriser || hasCode) {
      try {
        await memoriserCode(code);
        setHasCode(true);
      } catch {
        // Stockage indisponible : le code sera demandé la prochaine fois.
      }
    }
  };

  return {
    isVisible,
    isChecking,
    toggle,
    masquer,
    pinModal: {
      visible: isPinModalVisible,
      notice,
      /** Proposée dans la fenêtre du code quand le téléphone le permet et que rien n'est mémorisé. */
      biometrieProposee: biometrie.disponible && !hasCode ? biometrie : null,
      onClose: fermerCode,
      onVerified: (comptes: HomeCompte[], code: string, memoriser: boolean) =>
        void codeVerifie(comptes, code, memoriser),
    },
  };
}

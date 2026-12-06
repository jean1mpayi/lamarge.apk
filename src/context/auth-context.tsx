import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import {
  clearAuthTokens,
  readAccessToken,
  saveAuthTokens,
  subscribeToAccessToken,
} from "@/auth-storage";
import { oublierCode } from "@/biometrie";
import { viderCacheReservations } from "@/cache-reservations";
import { appToast } from "@/components/toast";
import {
  clearCachedProfil,
  DROITS_RESTREINTS,
  type Droits,
  fetchProfil,
  isAccessRefused,
  type Profil,
  readCachedProfil,
} from "@/droits";

type AuthContextValue = {
  accessToken: string | null;
  isRestoringSession: boolean;
  sessionRestoreFailed: boolean;
  retrySessionRestore: () => void;
  /** Profil et droits du compte connecté ; `null` tant qu'ils ne sont pas connus. */
  profil: Profil | null;
  /** Connecté, droits jamais chargés et serveur injoignable. */
  profilLoadFailed: boolean;
  retryProfilLoad: () => void;
  setAuthTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [sessionRestoreFailed, setSessionRestoreFailed] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [profilLoadFailed, setProfilLoadFailed] = useState(false);
  const [profilAttempt, setProfilAttempt] = useState(0);
  const profilRef = useRef<Profil | null>(null);
  const isSignedIn = accessToken !== null;

  useEffect(() => {
    let isCurrentAttempt = true;
    let tokenChangedDuringRestore = false;
    const unsubscribe = subscribeToAccessToken((token) => {
      tokenChangedDuringRestore = true;
      setAccessTokenState(token);
    });

    void readAccessToken()
      .then((token) => {
        if (isCurrentAttempt && !tokenChangedDuringRestore) {
          setAccessTokenState(token);
        }
      })
      .catch((error: unknown) => {
        console.error("Impossible de restaurer la session enregistrée.", error);
        if (isCurrentAttempt) {
          setSessionRestoreFailed(true);
        }
      })
      .finally(() => {
        if (isCurrentAttempt) {
          setIsRestoringSession(false);
        }
      });

    return () => {
      isCurrentAttempt = false;
      unsubscribe();
    };
  }, [restoreAttempt]);

  const applyProfil = useCallback((next: Profil | null) => {
    // Même contenu : on garde l'objet, pour ne pas recharger les écrans qui dépendent des droits.
    if (JSON.stringify(next) === JSON.stringify(profilRef.current)) return;
    profilRef.current = next;
    setProfil(next);
  }, []);

  /** Droits relus sur le serveur. Compte refusé (403) : déconnexion. */
  const refreshProfil = useCallback(async () => {
    try {
      applyProfil(await fetchProfil());
      setProfilLoadFailed(false);
    } catch (error) {
      if (isAccessRefused(error)) {
        appToast.error({
          title: "Accès retiré",
          message: "Ce compte n’a plus accès à l’application de La Marge.",
        });
        void clearCachedProfil();
        void oublierCode();
        void viderCacheReservations();
        void clearAuthTokens();
        return;
      }
      // Hors ligne ou erreur serveur : on garde les derniers droits connus, s'il y en a.
      if (!profilRef.current) setProfilLoadFailed(true);
    }
  }, [applyProfil]);

  // À la connexion et à l'ouverture : d'abord la copie de l'appareil, puis le serveur. Le renouvellement du
  // jeton (toutes les 30 minutes) ne relance pas ce chargement : seul l'état connecté compte.
  useEffect(() => {
    // Déconnecté : le profil n'est plus exposé (voir `value` plus bas) et sera effacé à la connexion suivante.
    if (!isSignedIn) return;
    let isActive = true;
    void readCachedProfil().then((cached) => {
      if (!isActive) return;
      if (cached && !profilRef.current) applyProfil(cached);
      void refreshProfil();
    });
    return () => {
      isActive = false;
    };
  }, [isSignedIn, profilAttempt, applyProfil, refreshProfil]);

  // Retour au premier plan : les droits ont pu changer (compte passé en Production, par exemple).
  useEffect(() => {
    if (!isSignedIn) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshProfil();
    });
    return () => subscription.remove();
  }, [isSignedIn, refreshProfil]);

  const retrySessionRestore = () => {
    setIsRestoringSession(true);
    setSessionRestoreFailed(false);
    setRestoreAttempt((attempt) => attempt + 1);
  };

  const retryProfilLoad = () => {
    setProfilLoadFailed(false);
    setProfilAttempt((attempt) => attempt + 1);
  };

  const setAuthTokens = async (newAccessToken: string, refreshToken: string) => {
    // Nouveau compte : les droits du précédent ne doivent pas s'afficher, même un instant.
    applyProfil(null);
    setProfilLoadFailed(false);
    await clearCachedProfil();
    // Ni le code des soldes mémorisé pour l'empreinte, ni les réservations gardées hors ligne ne passent
    // d'un compte à l'autre.
    await oublierCode();
    await viderCacheReservations();
    await saveAuthTokens(newAccessToken, refreshToken);
  };

  const signOut = () => {
    void clearCachedProfil();
    void oublierCode();
    void viderCacheReservations();
    void clearAuthTokens();
  };

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        isRestoringSession,
        sessionRestoreFailed,
        retrySessionRestore,
        profil: isSignedIn ? profil : null,
        profilLoadFailed: isSignedIn && profilLoadFailed,
        retryProfilLoad,
        setAuthTokens,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth doit être utilisé dans un AuthProvider.");
  }

  return context;
}

/** Droits du compte connecté ; lecture seule des réservations tant qu'ils ne sont pas connus. */
export function useDroits(): Droits {
  return useAuth().profil?.droits ?? DROITS_RESTREINTS;
}

/**
 * Garde d'un écran de gestion : « attente » tant que les droits ne sont pas connus (l'écran n'affiche
 * rien), puis « autorise » ou « refuse » (l'écran renvoie alors vers l'accueil).
 */
export function useAcces(autorise: (droits: Droits) => boolean) {
  const { profil } = useAuth();
  if (!profil) return "attente" as const;
  return autorise(profil.droits) ? ("autorise" as const) : ("refuse" as const);
}

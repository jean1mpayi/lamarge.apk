import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  clearAuthTokens,
  readAccessToken,
  saveAuthTokens,
  subscribeToAccessToken,
} from "@/auth-storage";

type AuthContextValue = {
  accessToken: string | null;
  isRestoringSession: boolean;
  sessionRestoreFailed: boolean;
  retrySessionRestore: () => void;
  setAuthTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [sessionRestoreFailed, setSessionRestoreFailed] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);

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

  const retrySessionRestore = () => {
    setIsRestoringSession(true);
    setSessionRestoreFailed(false);
    setRestoreAttempt((attempt) => attempt + 1);
  };

  const setAuthTokens = async (newAccessToken: string, refreshToken: string) => {
    await saveAuthTokens(newAccessToken, refreshToken);
  };

  const signOut = () => {
    void clearAuthTokens();
  };

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        isRestoringSession,
        sessionRestoreFailed,
        retrySessionRestore,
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

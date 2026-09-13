import * as SecureStore from "expo-secure-store";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { Platform } from "react-native";

type AuthContextValue = {
  accessToken: string | null;
  setAccessToken: (token: string | null) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function readStorage(key: string) {
  if (Platform.OS === "web") {
    return globalThis.localStorage.getItem(key);
  }

  return SecureStore.getItemAsync(key);
}

async function writeStorage(key: string, value: string | null) {
  if (Platform.OS === "web") {
    if (value === null) {
      globalThis.localStorage.removeItem(key);
      return;
    }

    globalThis.localStorage.setItem(key, value);
    return;
  }

  if (value === null) {
    await SecureStore.deleteItemAsync(key);
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessTokenState] = useState<string | null>(null);

  useEffect(() => {
    const loadStoredToken = async () => {
      const storedToken = await readStorage("access_token");
      if (storedToken) {
        setAccessTokenState(storedToken);
      }
    };

    void loadStoredToken();
  }, []);

  const setAccessToken = async (token: string | null) => {
    await writeStorage("access_token", token);
    setAccessTokenState(token);
  };

  const signOut = () => {
    void setAccessToken(null);
  };

  return (
    <AuthContext.Provider value={{ accessToken, setAccessToken, signOut }}>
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

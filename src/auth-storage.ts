import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const ACCESS_TOKEN_KEY = "access_token";
const REFRESH_TOKEN_KEY = "refresh_token";

const accessTokenListeners = new Set<(token: string | null) => void>();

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

function notifyAccessTokenListeners(token: string | null) {
  accessTokenListeners.forEach((listener) => listener(token));
}

export function subscribeToAccessToken(
  listener: (token: string | null) => void,
) {
  accessTokenListeners.add(listener);
  return () => {
    accessTokenListeners.delete(listener);
  };
}

export function readAccessToken() {
  return readStorage(ACCESS_TOKEN_KEY);
}

export function readRefreshToken() {
  return readStorage(REFRESH_TOKEN_KEY);
}

export async function saveAuthTokens(accessToken: string, refreshToken: string) {
  await writeStorage(ACCESS_TOKEN_KEY, accessToken);
  await writeStorage(REFRESH_TOKEN_KEY, refreshToken);
  notifyAccessTokenListeners(accessToken);
}

export async function clearAuthTokens() {
  await writeStorage(ACCESS_TOKEN_KEY, null);
  await writeStorage(REFRESH_TOKEN_KEY, null);
  notifyAccessTokenListeners(null);
}

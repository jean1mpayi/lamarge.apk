import { create, isAxiosError } from "axios";
import { Platform } from "react-native";
import {
  clearAuthTokens,
  readAccessToken,
  readRefreshToken,
  saveAuthTokens,
} from "@/auth-storage";

const apiBaseUrl =
  Platform.OS === "web"
    ? "http://localhost:8000/api/"
    : process.env.EXPO_PUBLIC_API_URL || "https://www.lamargerdc.com/api/";

type TokenRefreshResponse = {
  access: string;
  // Présent quand le serveur fait tourner les jetons (ROTATE_REFRESH_TOKENS).
  refresh?: string;
};

/** Le serveur a refusé le jeton de renouvellement (expiré, invalide, compte désactivé). */
function isRefreshRejected(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return status === 400 || status === 401;
}

const api = create({
  baseURL: apiBaseUrl,
});

const refreshClient = create({
  baseURL: apiBaseUrl,
});

let refreshInProgress: Promise<string> | null = null;

api.interceptors.request.use(async (config) => {
  if (config.url?.startsWith("token/")) {
    config.headers.delete("Authorization");
    return config;
  }

  const accessToken = await readAccessToken();

  if (accessToken) {
    config.headers.set("Authorization", `Bearer ${accessToken}`);
  } else {
    config.headers.delete("Authorization");
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!isAxiosError(error) || error.response?.status !== 401) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    if (
      !originalRequest ||
      originalRequest.headers.get("Authorization") === undefined ||
      originalRequest.headers.get("Authorization") === null ||
      originalRequest.headers.get("Authorization") === ""
    ) {
      return Promise.reject(error);
    }

    const retryableRequest = originalRequest as typeof originalRequest & {
      _retry?: boolean;
    };
    if (retryableRequest._retry) {
      return Promise.reject(error);
    }
    retryableRequest._retry = true;

    const refreshToken = await readRefreshToken();
    if (!refreshToken) {
      await clearAuthTokens();
      return Promise.reject(error);
    }

    let accessToken: string;
    try {
      if (!refreshInProgress) {
        refreshInProgress = refreshClient
          .post<TokenRefreshResponse>("token/refresh/", {
            refresh: refreshToken,
          })
          .then(async ({ data }) => {
            await saveAuthTokens(data.access, data.refresh ?? refreshToken);
            return data.access;
          })
          .finally(() => {
            refreshInProgress = null;
          });
      }

      accessToken = await refreshInProgress;
    } catch (refreshError) {
      // Coupure réseau ou erreur serveur : on garde la session, la prochaine requête réessaiera.
      if (isRefreshRejected(refreshError)) {
        await clearAuthTokens();
      }
      return Promise.reject(refreshError);
    }

    retryableRequest.headers.set("Authorization", `Bearer ${accessToken}`);
    return api(retryableRequest);
  },
);

export default api;

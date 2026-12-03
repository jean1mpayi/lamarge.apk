import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";

import api from "@/api";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { useAuth } from "@/context/auth-context";
import { FormScrollView } from "@/components/form-scroll-view";

type TokenResponse = {
  access: string;
  refresh: string;
};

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

export default function LoginScreen() {
  const { setAuthTokens } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const loadRememberedUsername = async () => {
      const storedUsername = await readStorage("remembered_username");
      await writeStorage("remembered_password", null);

      if (storedUsername) {
        setUsername(storedUsername);
        setRememberMe(true);
      }
    };

    void loadRememberedUsername();
  }, []);

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      const message = "Saisissez votre nom d’utilisateur et votre mot de passe.";
      setError(message);
      appToast.warning({ title: "Formulaire incomplet", message });
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await api.post<TokenResponse>("token/", {
        username: username.trim(),
        password,
      });
      await setAuthTokens(response.data.access, response.data.refresh);

      if (rememberMe) {
        await writeStorage("remembered_username", username.trim());
      } else {
        await writeStorage("remembered_username", null);
      }
      await writeStorage("remembered_password", null);

      appToast.success({ title: "Connexion réussie", message: "Bienvenue !" });
      router.replace("/");
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "Identifiants incorrects ou serveur inaccessible.",
      );
      setError(message);
      appToast.error({ title: "Connexion impossible", message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="grow justify-center px-6 py-10"
    >
      <View className="mx-auto w-full max-w-md">
        <View className="mb-8 items-center">
          <View className="mb-6 h-24 w-24 items-center justify-center rounded-[28px] border border-slate-700 bg-slate-900 shadow-lg">
            <Image
              source={require("../../assets/images/logo/android-chrome-192x192.png")}
              resizeMode="contain"
              style={{ width: 72, height: 72, borderRadius: 18 }}
            />
          </View>
          <Text className="mb-2 text-center text-3xl font-bold text-white">
            Bon retour
          </Text>
          <Text className="text-center text-base leading-6 text-slate-400">
            Connectez-vous pour gérer vos réservations et transactions.
          </Text>
        </View>

        <View className="rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
          <View className="mb-5">
            <Text className="mb-2 ml-1 text-sm font-semibold text-slate-200">
              Nom d’utilisateur
            </Text>
            <View className="h-14 flex-row items-center rounded-2xl border border-slate-700 bg-slate-950 px-4">
              <UserRound color="#94a3b8" size={19} />
              <TextInput
                accessibilityLabel="Nom d’utilisateur"
                autoCapitalize="none"
                autoComplete="username"
                autoCorrect={false}
                className="ml-3 flex-1 py-3 text-base text-white"
                editable={!isSubmitting}
                onChangeText={(value) => {
                  setUsername(value);
                  if (error) setError(null);
                }}
                placeholder="Votre nom d’utilisateur"
                placeholderTextColor="#64748b"
                returnKeyType="next"
                textContentType="username"
                value={username}
              />
            </View>
          </View>

          <View className="mb-4">
            <Text className="mb-2 ml-1 text-sm font-semibold text-slate-200">
              Mot de passe
            </Text>
            <View className="h-14 flex-row items-center rounded-2xl border border-slate-700 bg-slate-950 px-4">
              <LockKeyhole color="#94a3b8" size={19} />
              <TextInput
                accessibilityLabel="Mot de passe"
                autoCapitalize="none"
                autoComplete="current-password"
                autoCorrect={false}
                className="ml-3 flex-1 py-3 text-base text-white"
                editable={!isSubmitting}
                onChangeText={(value) => {
                  setPassword(value);
                  if (error) setError(null);
                }}
                onSubmitEditing={() => void handleLogin()}
                placeholder="Votre mot de passe"
                placeholderTextColor="#64748b"
                returnKeyType="go"
                secureTextEntry={!showPassword}
                textContentType="password"
                value={password}
              />
              <Pressable
                accessibilityLabel={
                  showPassword
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
                accessibilityRole="button"
                className="p-2"
                disabled={isSubmitting}
                onPress={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? (
                  <EyeOff color="#94a3b8" size={19} />
                ) : (
                  <Eye color="#94a3b8" size={19} />
                )}
              </Pressable>
            </View>
          </View>

          <View className="mb-5 flex-row items-center justify-between">
            <Text className="text-sm text-slate-300">
              Se souvenir de mon nom
            </Text>
            <Switch
              accessibilityLabel="Se souvenir de mon nom d’utilisateur"
              disabled={isSubmitting}
              onValueChange={setRememberMe}
              thumbColor="#ffffff"
              trackColor={{ false: "#334155", true: "#2563eb" }}
              value={rememberMe}
            />
          </View>

          {error ? (
            <View
              accessibilityRole="alert"
              className="mb-4 rounded-2xl border border-rose-900 bg-rose-950/60 px-4 py-3"
            >
              <Text className="text-sm leading-5 text-rose-200">{error}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            className={`h-14 flex-row items-center justify-center rounded-2xl ${
              isSubmitting ? "bg-blue-800" : "bg-blue-600 active:bg-blue-700"
            }`}
            disabled={isSubmitting}
            onPress={() => void handleLogin()}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Text className="mr-2 text-base font-bold text-white">
                  Se connecter
                </Text>
                <ArrowRight color="#ffffff" size={19} />
              </>
            )}
          </Pressable>

          <Text className="mt-5 text-center text-xs leading-5 text-slate-500">
            Accès réservé à l’équipe La Marge.
          </Text>
        </View>

        <Text className="mt-8 text-center text-xs text-slate-600">
          Développé par Jean Mpayi · Pour La Marge
        </Text>
      </View>
    </FormScrollView>
  );
}

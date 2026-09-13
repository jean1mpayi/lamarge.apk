import { Link, router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import api from "@/api";
import { useAuth } from "@/context/auth-context";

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
  const { setAccessToken } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const loadStoredCredentials = async () => {
      const storedUsername = await readStorage("remembered_username");
      const storedPassword = await readStorage("remembered_password");

      if (storedUsername && storedPassword) {
        setUsername(storedUsername);
        setPassword(storedPassword);
        setRememberMe(true);
      }
    };

    void loadStoredCredentials();
  }, []);

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      setError("Saisissez votre nom d’utilisateur et votre mot de passe.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await api.post<TokenResponse>("token/", {
        username,
        password,
      });
      await setAccessToken(response.data.access);

      if (rememberMe) {
        await writeStorage("remembered_username", username);
        await writeStorage("remembered_password", password);
      } else {
        await writeStorage("remembered_username", null);
        await writeStorage("remembered_password", null);
      }

      router.replace("/");
    } catch {
      setError("Identifiants incorrects ou serveur inaccessible.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-slate-950"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 24 : 0}
    >
      <ScrollView
        contentContainerClassName="grow justify-center gap-5 px-6 py-8"
        keyboardShouldPersistTaps="handled"
      >
        <View className="items-center mb-10 mt-5">
          <Image
            source={require("../../assets/images/logo/android-chrome-512x512.png")}
            resizeMode="contain"
            style={{ width: 100, height: 100, borderRadius: 24 }}
          />
        </View>
        <View className="gap-4 flex bg-slate-900 shadow-inherit p-2 rounded-xl ">

        

        <View className="gap-2 flex justify-center items-center mb-4">
          <Text className="text-3xl font-bold text-white">Connexion</Text>
          <Text className="text-slate-300">
            Pour gerer les Réservations & Transactions.
          </Text>
        </View>

        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-3 text-white"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isSubmitting}
          onChangeText={setUsername}
          placeholder="Nom d’utilisateur"
          placeholderTextColor="#94a3b8"
          value={username}
        />
        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-3 text-white"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isSubmitting}
          onChangeText={setPassword}
          onSubmitEditing={handleLogin}
          placeholder="Mot de passe"
          placeholderTextColor="#94a3b8"
          secureTextEntry
          value={password}
        />

        <View className="flex-row items-center justify-between rounded-xl  px-4 py-">
          <Text className="text-white">Se souvenir de moi</Text>
          <Switch
            value={rememberMe}
            onValueChange={setRememberMe}
            trackColor={{ false: "#475569", true: "#3b82f6" }}
            thumbColor="#ffffff"
          />
        </View>

        {error ? <Text className="text-red-400">{error}</Text> : null}

        <Pressable
          className="items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
          disabled={isSubmitting}
          onPress={handleLogin}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="font-semibold text-white">Se connecter</Text>
          )}
        </Pressable>
        </View>
        <View className=" mt-32 h-32 flex justify-end items-center ">
          
          <Text className="font-semibold text-slate-600" >
            Developpé par Jean Mpayi
          </Text>
          <Text className="font-semibold text-slate-600" >
            Pour La marge
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

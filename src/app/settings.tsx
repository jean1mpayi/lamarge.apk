import { Pressable, Text, View } from "react-native";
import { Redirect } from "expo-router";

import { useAuth } from "@/context/auth-context";

export default function SettingsScreen() {
  const { accessToken, signOut } = useAuth();

  if (!accessToken) {
    return <Redirect href="/login" />;
  }

  return (
    <View className="flex-1 bg-slate-950 px-5 pt-16">
      <Text className="text-sm font-medium uppercase tracking-widest text-blue-300">Compte</Text>
      <Text className="mt-2 text-3xl font-bold text-white">Paramètres</Text>
      <Text className="mt-2 text-base leading-6 text-slate-400">
        Gérez votre session et les préférences de l’application.
      </Text>

      <View className="mt-8 rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <Text className="text-base font-bold text-white">Session</Text>
        <Text className="mt-2 leading-5 text-slate-400">
          Vous êtes actuellement connecté. Votre jeton reste stocké uniquement durant cette session.
        </Text>
        <Pressable
          className="mt-5 items-center rounded-xl bg-rose-500/15 px-4 py-4 active:bg-rose-500/25"
          onPress={signOut}
        >
          <Text className="font-semibold text-rose-300">Se déconnecter</Text>
        </Pressable>
      </View>
    </View>
  );
}

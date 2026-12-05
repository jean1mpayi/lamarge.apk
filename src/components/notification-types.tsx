/**
 * Réglages : un interrupteur par type de notification que le compte reçoit (src/preferences-notifications.ts).
 * Le changement s'affiche tout de suite et revient en arrière si le serveur le refuse.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Switch, Text, View } from "react-native";

import { appToast, getApiErrorMessage } from "@/components/toast";
import {
  avecPreference,
  chargerPreferences,
  enregistrerPreference,
  type TypeNotification,
} from "@/preferences-notifications";

export function NotificationTypes() {
  const [types, setTypes] = useState<TypeNotification[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  // Dernier état confirmé par le serveur, pour revenir en arrière après un refus.
  const confirmed = useRef<TypeNotification[] | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const result = await chargerPreferences();
      confirmed.current = result;
      setTypes(result);
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    chargerPreferences()
      .then((result) => {
        if (!active) return;
        confirmed.current = result;
        setTypes(result);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggle = async (cle: string, value: boolean) => {
    if (!types) return;
    setTypes(avecPreference(types, cle, value));
    setSavingKey(cle);
    try {
      const result = await enregistrerPreference(cle, value);
      confirmed.current = result;
      setTypes(result);
    } catch (error) {
      setTypes(confirmed.current);
      appToast.error({
        title: "Réglage non enregistré",
        message: getApiErrorMessage(
          error,
          "Ce type de notification n’a pas pu être modifié.",
        ),
      });
    } finally {
      setSavingKey(null);
    }
  };

  // Serveur sans ce réglage, ou compte sans aucun type : rien à régler.
  if (!isLoading && !loadError && (!types || types.length === 0)) return null;

  return (
    <View className="mt-6 rounded-3xl border border-slate-800 bg-slate-900 p-5">
      <Text className="text-base font-bold text-white">Types de notifications</Text>
      <Text className="mt-2 leading-5 text-slate-400">
        Choisissez les alertes qui arrivent sur vos téléphones. Les autres restent dans la liste des notifications.
      </Text>

      {isLoading ? (
        <ActivityIndicator className="mt-5" color="#60a5fa" />
      ) : loadError ? (
        <View className="mt-4 gap-3">
          <Text className="text-rose-300">Impossible de charger vos réglages.</Text>
          <Pressable
            accessibilityRole="button"
            className="min-h-11 items-center justify-center self-start rounded-xl bg-slate-800 px-4 active:bg-slate-700"
            onPress={() => {
              setIsLoading(true);
              void load();
            }}
          >
            <Text className="font-semibold text-white">Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        types?.map((type) => (
          <View
            key={type.cle}
            className="mt-4 flex-row items-center justify-between gap-4 border-t border-slate-800 pt-4"
          >
            <View className="flex-1">
              <Text className="font-semibold text-white">{type.libelle}</Text>
              {type.description ? (
                <Text className="mt-1 text-sm leading-5 text-slate-400">
                  {type.description}
                </Text>
              ) : null}
            </View>
            <Switch
              accessibilityLabel={`Recevoir : ${type.libelle}`}
              disabled={savingKey !== null}
              onValueChange={(value) => void toggle(type.cle, value)}
              thumbColor="#ffffff"
              trackColor={{ false: "#475569", true: "#2563eb" }}
              value={type.active}
            />
          </View>
        ))
      )}
    </View>
  );
}

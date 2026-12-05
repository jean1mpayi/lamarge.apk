/**
 * Réglages : afficher les soldes avec l'empreinte (ou Face ID). S'active depuis la fenêtre du code PIN de
 * l'accueil (il faut le code pour le mémoriser) ; se coupe ici. Voir src/biometrie.ts.
 */
import { useEffect, useState } from "react";
import { Switch, Text, View } from "react-native";

import { lireBiometrie, lireCodeMemorise, oublierCode } from "@/biometrie";
import { useDroits } from "@/context/auth-context";
import { type Biometrie, capitaliser } from "@/soldes-biometrie";

export function SoldesBiometrieReglage() {
  const droits = useDroits();
  const [etat, setEtat] = useState<{ biometrie: Biometrie; actif: boolean } | null>(null);

  useEffect(() => {
    if (!droits.soldes) return;
    let isActive = true;
    Promise.all([lireBiometrie(), lireCodeMemorise()])
      .then(([biometrie, code]) => {
        if (isActive) setEtat({ biometrie, actif: code !== null });
      })
      .catch(() => undefined);
    return () => {
      isActive = false;
    };
  }, [droits.soldes]);

  if (!droits.soldes || !etat?.biometrie.disponible) return null;
  const { biometrie, actif } = etat;

  const couper = async () => {
    await oublierCode();
    setEtat({ biometrie, actif: false });
  };

  return (
    <View className="mt-6 flex-row items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900 p-5">
      <View className="flex-1">
        <Text className="text-base font-bold text-white">Soldes avec {biometrie.nom}</Text>
        <Text className="mt-2 leading-5 text-slate-400">
          {actif
            ? `${capitaliser(biometrie.nom)} remplace le code PIN pour afficher les soldes sur ce téléphone.`
            : "Pour l’activer, saisissez le code PIN sur l’accueil et activez l’option proposée."}
        </Text>
      </View>
      <Switch
        accessibilityLabel={`Afficher les soldes avec ${biometrie.nom}`}
        disabled={!actif}
        onValueChange={(value) => {
          if (!value) void couper();
        }}
        thumbColor="#ffffff"
        trackColor={{ false: "#475569", true: "#2563eb" }}
        value={actif}
      />
    </View>
  );
}

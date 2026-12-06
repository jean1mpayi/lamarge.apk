import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import api from "@/api";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { CurrencyPicker } from "@/components/currency-picker";
import { useAcces, useAuth } from "@/context/auth-context";
import { FormScrollView } from "@/components/form-scroll-view";
import { loadCurrencyOptions, type CurrencyOption } from "@/currency";
import { allerALOnglet } from "@/navigation";

type TransactionForm = {
  amount: string;
  detail: string;
  transaction_type: "ajout" | "depense";
  devise: string;
};

const initialForm: TransactionForm = {
  amount: "",
  detail: "",
  transaction_type: "ajout",
  devise: "",
};

export default function CreateTransactionScreen() {
  const { accessToken, isRestoringSession } = useAuth();
  const acces = useAcces((droits) => droits.transactions.ajouter || droits.transactions.modifier);
  const [form, setForm] = useState(initialForm);
  const [currencies, setCurrencies] = useState<CurrencyOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!accessToken) return;

    let isCurrentRequest = true;
    void loadCurrencyOptions()
      .then((options) => {
        if (!isCurrentRequest) return;
        setCurrencies(options);
        setForm((current) => ({
          ...current,
          devise: current.devise || options[0].code,
        }));
      })
      .catch((requestError: unknown) => {
        if (isCurrentRequest) {
          setError(
            getApiErrorMessage(
              requestError,
              "Impossible de charger les devises disponibles.",
            ),
          );
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [accessToken]);

  const submitTransaction = async () => {
    const amount = Number(form.amount.replace(",", "."));
    if (
      !form.amount.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !form.detail.trim() ||
      !form.devise
    ) {
      const message =
        "Saisissez un montant valide, le détail et la devise.";
      setError(message);
      appToast.warning({ title: "Formulaire incomplet", message });
      return;
    }

    if (!accessToken) return;

    setError(null);
    setIsSubmitting(true);
    try {
      await api.post(
        "reservations/transactions/",
        { ...form, amount: String(amount), detail: form.detail.trim() },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      appToast.success({ title: "Transaction créée" });
      allerALOnglet("/transaction");
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "Impossible de créer la transaction.",
      );
      setError(message);
      appToast.error({ title: "Création impossible", message });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isRestoringSession) return null;
  if (!accessToken) return <Redirect href="/login" />;
  // Écran de gestion : rien tant que les droits ne sont pas connus, puis retour à l'accueil sans le droit.
  if (acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;

  return (
    <FormScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="gap-5 px-5 pb-12 pt-4"
    >
      <View>
        <Text className="text-sm font-medium uppercase tracking-widest text-blue-300">
          Finance
        </Text>
        <Text className="mt-2 text-3xl font-bold text-white">
          Nouvelle transaction
        </Text>
        <Text className="mt-2 leading-6 text-slate-400">
          Ajoutez une entrée ou une dépense au compte.
        </Text>
      </View>

      <View className="gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <CurrencyPicker
          currencies={currencies}
          disabled={isSubmitting}
          onChange={(devise) =>
            setForm((current) => ({ ...current, devise }))
          }
          value={form.devise}
        />

        <View className="flex-row gap-3">
          {(["ajout", "depense"] as const).map((type) => {
            const isSelected = form.transaction_type === type;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={type}
                onPress={() =>
                  setForm((current) => ({ ...current, transaction_type: type }))
                }
                style={{ flex: 1 }}
                className={`rounded-xl border px-4 py-4 ${
                  isSelected
                    ? "border-blue-400 bg-blue-500/20"
                    : "border-slate-700 bg-slate-800"
                }`}
              >
                <Text className="text-center font-semibold text-white">
                  {type === "ajout" ? "Ajout" : "Dépense"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          accessibilityLabel="Montant"
          className="rounded-xl bg-slate-800 px-4 py-4 text-white"
          editable={!isSubmitting}
          keyboardType="decimal-pad"
          onChangeText={(amount) =>
            setForm((current) => ({ ...current, amount }))
          }
          placeholder="Montant"
          placeholderTextColor="#94a3b8"
          value={form.amount}
        />
        <TextInput
          accessibilityLabel="Détail de la transaction"
          className="rounded-xl bg-slate-800 px-4 py-4 text-white"
          editable={!isSubmitting}
          onChangeText={(detail) =>
            setForm((current) => ({ ...current, detail }))
          }
          placeholder="Détail de la transaction"
          placeholderTextColor="#94a3b8"
          value={form.detail}
        />

        {error ? (
          <Text className="leading-5 text-rose-300">{error}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          className="items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
          disabled={isSubmitting}
          onPress={submitTransaction}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="font-semibold text-white">
              Créer la transaction
            </Text>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          className="items-center py-2"
          onPress={() => router.back()}
        >
          <Text className="font-semibold text-slate-300">Annuler</Text>
        </Pressable>
      </View>
    </FormScrollView>
  );
}

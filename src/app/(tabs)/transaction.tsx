import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

import api from "@/api";
import { CurrencyPicker } from "@/components/currency-picker";
import {
  appToast,
  getApiErrorMessage,
  isOfflineApiError,
} from "@/components/toast";
import { useAcces, useAuth } from "@/context/auth-context";
import { loadCurrencyOptions, type CurrencyOption } from "@/currency";

type Transaction = {
  id: string;
  amount: string;
  detail: string;
  created_at: string;
  transaction_type: "ajout" | "depense";
  devise: string;
  devise_label: string;
};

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

function formatAmount(amount: string, devise: string) {
  const numericAmount = Number(amount);
  if (Number.isNaN(numericAmount)) {
    return `${amount} ${devise}`;
  }

  return `${numericAmount.toFixed(2)} ${devise}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function TransactionsScreen() {
  const { accessToken, isRestoringSession } = useAuth();
  const acces = useAcces((droits) => droits.transactions.voir);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [currencies, setCurrencies] = useState<CurrencyOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form, setForm] = useState<TransactionForm>(initialForm);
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

  const loadTransactions = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setError(null);
    try {
      const response = await api.get<Transaction[]>(
        "reservations/transactions/",
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      setTransactions(response.data);
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "Impossible de charger les transactions.",
      );
      setError(message);
      if (isOfflineApiError(requestError)) {
        appToast.error({ title: "Hors ligne", message });
      }
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void loadTransactions().finally(() => setIsLoading(false));
    }, [loadTransactions]),
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadTransactions();
    setIsRefreshing(false);
  };

  const createTransaction = async () => {
    if (
      !accessToken ||
      !form.amount.trim() ||
      !form.detail.trim() ||
      !form.devise
    ) {
      const message = "Le montant, le détail et la devise sont obligatoires.";
      setError(message);
      appToast.warning({ title: "Formulaire incomplet", message });
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const response = await api.post<Transaction>(
        "reservations/transactions/",
        form,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      setTransactions((currentTransactions) => [
        response.data,
        ...currentTransactions,
      ]);
      setForm((current) => ({ ...initialForm, devise: current.devise }));
      setIsCreateOpen(false);
      appToast.success({ title: "Transaction créée" });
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
  if (!accessToken) {
    return <Redirect href="/login" />;
  }
  // Écran de gestion : rien tant que les droits ne sont pas connus, puis retour à l'accueil sans le droit.
  if (acces === "attente") return null;
  if (acces === "refuse") return <Redirect href="/" />;

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator color="#60a5fa" size="large" />
      </View>
    );
  }

  return (
    <>
      <ScrollView
        className="flex-1 bg-slate-950"
        contentContainerClassName="gap-5 px-5 pb-12 pt-4"
        refreshControl={
          <RefreshControl
            colors={["#60a5fa"]}
            onRefresh={handleRefresh}
            refreshing={isRefreshing}
            tintColor="#60a5fa"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-4">
            <Text className="text-sm font-medium uppercase tracking-widest text-blue-300">
              Finance
            </Text>
            <Text className="mt-2 text-3xl font-bold text-white">
              Transactions
            </Text>
            <Text className="mt-2 text-base leading-6 text-slate-400">
              Suivez les ajouts et les dépenses du compte.
            </Text>
          </View>
          <Pressable
            className="h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 active:bg-blue-700"
            onPress={() => setIsCreateOpen(true)}
          >
            <Text className="text-2xl font-light text-white">+</Text>
          </Pressable>
        </View>

        {error ? (
          <View className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-4">
            <Text className="font-semibold text-rose-300">Erreur</Text>
            <Text className="mt-1 leading-5 text-rose-200">{error}</Text>
          </View>
        ) : null}

        {transactions.length === 0 ? (
          <View className="items-center rounded-3xl border border-dashed border-slate-700 bg-slate-900 px-6 py-12">
            <Text className="text-lg font-bold text-white">
              Aucune transaction
            </Text>
            <Text className="mt-2 text-center leading-5 text-slate-400">
              Ajoutez votre première opération pour suivre le solde.
            </Text>
          </View>
        ) : (
          transactions.map((transaction) => {
            const isIncome = transaction.transaction_type === "ajout";
            return (
              <Pressable
                key={transaction.id}
                className="flex-row items-center rounded-3xl border border-slate-800 bg-slate-900 p-5 active:bg-slate-800"
                onPress={() => router.push(`/transaction/${transaction.id}`)}
              >
                <View
                  className={`h-12 w-12 items-center justify-center rounded-2xl ${
                    isIncome ? "bg-emerald-400/15" : "bg-rose-400/15"
                  }`}
                >
                  <Text
                    className={`text-xl font-bold ${isIncome ? "text-emerald-300" : "text-rose-300"}`}
                  >
                    {isIncome ? "+" : "−"}
                  </Text>
                </View>
                <View className="ml-4 flex-1">
                  <Text className="font-bold text-white" numberOfLines={1}>
                    {transaction.detail}
                  </Text>
                  <Text className="mt-1 text-sm text-slate-400">
                    {isIncome ? "Ajout" : "Dépense"} ·{" "}
                    {formatDate(transaction.created_at)}
                  </Text>
                </View>
                <Text
                  className={`font-bold ${isIncome ? "text-emerald-300" : "text-rose-300"}`}
                >
                  {isIncome ? "+" : "−"}
                  {formatAmount(transaction.amount, transaction.devise)}
                </Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => setIsCreateOpen(false)}
        transparent
        visible={isCreateOpen}
      >
        {/* Le contenu remonte au-dessus du clavier (y compris dans une Modal sur Android). */}
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View className="flex-1 justify-end bg-black/60">
            <Pressable
              className="absolute inset-0"
              onPress={() => setIsCreateOpen(false)}
            />
            <View className="gap-4 rounded-t-3xl bg-slate-900 p-6">
              <View className="flex-row items-center justify-between">
                <Text className="text-2xl font-bold text-white">
                  Nouvelle transaction
                </Text>
                <Pressable onPress={() => setIsCreateOpen(false)}>
                  <Text className="font-semibold text-slate-300">Fermer</Text>
                </Pressable>
              </View>

              <CurrencyPicker
                currencies={currencies}
                disabled={isSubmitting}
                onChange={(devise) =>
                  setForm((currentForm) => ({ ...currentForm, devise }))
                }
                value={form.devise}
              />
              <View className="flex-row gap-3">
                {(["ajout", "depense"] as const).map((type) => (
                  <Pressable
                    key={type}
                    className={`flex-1 rounded-xl border px-4 py-4 ${
                      form.transaction_type === type
                        ? "border-blue-400 bg-blue-500/20"
                        : "border-slate-700 bg-slate-800"
                    }`}
                    onPress={() =>
                      setForm((currentForm) => ({
                        ...currentForm,
                        transaction_type: type,
                      }))
                    }
                  >
                    <Text className="text-center font-semibold text-white">
                      {type === "ajout" ? "Ajout" : "Dépense"}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                className="rounded-xl bg-slate-800 px-4 py-4 text-white"
                editable={!isSubmitting}
                keyboardType="decimal-pad"
                onChangeText={(amount) =>
                  setForm((currentForm) => ({ ...currentForm, amount }))
                }
                placeholder="Montant"
                placeholderTextColor="#94a3b8"
                value={form.amount}
              />
              <TextInput
                className="rounded-xl bg-slate-800 px-4 py-4 text-white"
                editable={!isSubmitting}
                onChangeText={(detail) =>
                  setForm((currentForm) => ({ ...currentForm, detail }))
                }
                placeholder="Détail de la transaction"
                placeholderTextColor="#94a3b8"
                value={form.detail}
              />
              <Pressable
                className="items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
                disabled={isSubmitting}
                onPress={createTransaction}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text className="font-semibold text-white">
                    Créer la transaction
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

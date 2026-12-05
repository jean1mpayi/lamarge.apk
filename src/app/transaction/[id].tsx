import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import api from "@/api";
import { appToast, getApiErrorMessage } from "@/components/toast";
import { useAcces, useAuth } from "@/context/auth-context";
import { FormScrollView } from "@/components/form-scroll-view";

type Transaction = {
  id: string;
  amount: string;
  detail: string;
  created_at: string;
  transaction_type: "ajout" | "depense";
  devise: string;
  devise_label: string;
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const transactionId = Array.isArray(id) ? id[0] : id;
  const { accessToken, isRestoringSession } = useAuth();
  const acces = useAcces((droits) => droits.transactions.voir);
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [amount, setAmount] = useState("");
  const [detail, setDetail] = useState("");
  const [transactionType, setTransactionType] = useState<"ajout" | "depense">(
    "ajout",
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadTransaction = async () => {
      if (!accessToken || !transactionId) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await api.get<Transaction>(
          `reservations/transactions/${transactionId}/`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        setTransaction(response.data);
        setAmount(response.data.amount);
        setDetail(response.data.detail);
        setTransactionType(response.data.transaction_type);
      } catch {
        setError("Impossible de charger cette transaction.");
      } finally {
        setIsLoading(false);
      }
    };

    void loadTransaction();
  }, [accessToken, transactionId]);

  const updateTransaction = async () => {
    if (!accessToken || !transactionId || !amount.trim() || !detail.trim()) {
      const message = "Le montant et le détail sont obligatoires.";
      setError(message);
      appToast.warning({ title: "Formulaire incomplet", message });
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const response = await api.patch<Transaction>(
        `reservations/transactions/${transactionId}/`,
        { amount, detail, transaction_type: transactionType },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setTransaction(response.data);
      setAmount(response.data.amount);
      setDetail(response.data.detail);
      setTransactionType(response.data.transaction_type);
      appToast.success({ title: "Transaction modifiée" });
    } catch (requestError) {
      const message = getApiErrorMessage(
        requestError,
        "Impossible de modifier la transaction.",
      );
      setError(message);
      appToast.error({ title: "Modification impossible", message });
    } finally {
      setIsSaving(false);
    }
  };

  const deleteTransaction = () => {
    if (!accessToken || !transactionId) {
      return;
    }

    Alert.alert("Supprimer la transaction", "Cette action est irréversible.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: async () => {
          setIsDeleting(true);
          try {
            await api.delete(`reservations/transactions/${transactionId}/`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            appToast.success({ title: "Transaction supprimée" });
            router.back();
          } catch (requestError) {
            const message = getApiErrorMessage(
              requestError,
              "Impossible de supprimer la transaction.",
            );
            setError(message);
            appToast.error({ title: "Suppression impossible", message });
          } finally {
            setIsDeleting(false);
          }
        },
      },
    ]);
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

  if (!transaction) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950 px-6">
        <Text className="text-center text-slate-300">
          {error ?? "Transaction introuvable."}
        </Text>
        <Pressable
          className="mt-5 rounded-xl bg-slate-800 px-4 py-3"
          onPress={() => router.push("../CreateTransactionScreen")}
        >
          <Text className="font-semibold text-white"> Retour</Text>
        </Pressable>
      </View>
    );
  }

  const isIncome = transactionType === "ajout";

  return (
    <FormScrollView
      className="flex-1 bg-slate-950"
      contentContainerClassName="gap-5 px-5 pb-12 pt-4"
    >
      <View className="flex-row items-center justify-between">
        <Pressable
          className="rounded-xl bg-slate-800 px-4 py-3"
          onPress={() => router.back()}
        >
          <Text className="font-semibold text-white">Retour</Text>
        </Pressable>
        <Pressable
          className="rounded-xl bg-rose-500/15 px-4 py-3"
          disabled={isDeleting}
          onPress={deleteTransaction}
        >
          <Text className="font-semibold text-rose-300">
            {isDeleting ? "Suppression…" : "Supprimer"}
          </Text>
        </Pressable>
      </View>

      <View
        className={`rounded-3xl p-6 ${isIncome ? "bg-emerald-600" : "bg-rose-600"}`}
      >
        <Text className="text-sm font-medium uppercase tracking-widest text-white/75">
          {isIncome ? "Ajout" : "Dépense"}
        </Text>
        <Text className="mt-2 text-4xl font-bold text-white">
          {amount} {transaction.devise}
        </Text>
        <Text className="mt-2 text-base text-white/80">
          {formatDate(transaction.created_at)}
        </Text>
      </View>

      <View className="gap-4 rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <Text className="text-xl font-bold text-white">
          Modifier la transaction
        </Text>
        <View className="flex-row gap-3">
          {(["ajout", "depense"] as const).map((type) => (
            <Pressable
              key={type}
              className={`flex-1 rounded-xl border px-4 py-4 ${
                transactionType === type
                  ? "border-blue-400 bg-blue-500/20"
                  : "border-slate-700 bg-slate-800"
              }`}
              onPress={() => setTransactionType(type)}
            >
              <Text className="text-center font-semibold text-white">
                {type === "ajout" ? "Ajout" : "Dépense"}
              </Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-4 text-white"
          keyboardType="decimal-pad"
          onChangeText={setAmount}
          placeholder="Montant"
          placeholderTextColor="#94a3b8"
          value={amount}
        />
        <TextInput
          className="rounded-xl bg-slate-800 px-4 py-4 text-white"
          onChangeText={setDetail}
          placeholder="Détail de la transaction"
          placeholderTextColor="#94a3b8"
          value={detail}
        />
        {error ? <Text className="text-rose-300">{error}</Text> : null}
        <Pressable
          className="items-center rounded-xl bg-blue-600 px-4 py-4 active:bg-blue-700"
          disabled={isSaving}
          onPress={updateTransaction}
        >
          {isSaving ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="font-semibold text-white">Enregistrer</Text>
          )}
        </Pressable>
      </View>
    </FormScrollView>
  );
}

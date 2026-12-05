/** Web (aperçu local) : ni biométrie ni code mémorisé, les soldes passent par le code PIN. Voir src/biometrie.ts. */
import { type Biometrie, SANS_BIOMETRIE } from "@/soldes-biometrie";

export async function lireBiometrie(): Promise<Biometrie> {
  return SANS_BIOMETRIE;
}

export async function confirmerParBiometrie(
  _biometrie: Biometrie,
): Promise<{ ok: true } | { ok: false; message: string | null }> {
  return { ok: false, message: null };
}

export async function lireCodeMemorise(): Promise<string | null> {
  return null;
}

export async function memoriserCode(_code: string) {}

export async function oublierCode() {}

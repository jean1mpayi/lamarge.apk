/**
 * Ouverture d'une conversation WhatsApp (bouton « Contacter » d'une réservation). Sur Android, le lien s'ouvre
 * directement dans WhatsApp Business, grâce au petit module local modules/whatsapp-business. Si WhatsApp Business
 * n'est pas installé, ou sur un téléphone sans ce module (iPhone, ancien build), le lien s'ouvre comme avant :
 * dans l'application choisie par le téléphone.
 */
import { requireOptionalNativeModule } from "expo";
import { Linking } from "react-native";

/** Identifiant Android de WhatsApp Business (WhatsApp « Messenger » est com.whatsapp). */
export const WHATSAPP_BUSINESS = "com.whatsapp.w4b";

type ModuleWhatsappBusiness = {
  /** `true` si l'application a reçu le lien, `false` si elle est absente ou l'a refusé. */
  ouvrirDans(url: string, packageName: string): Promise<boolean>;
};

const natif = requireOptionalNativeModule<ModuleWhatsappBusiness>("WhatsappBusiness");

/**
 * Essaie d'abord l'ouverture dans WhatsApp Business, sinon l'ouverture habituelle. Une erreur du module natif
 * compte comme un refus : on passe à l'ouverture habituelle.
 */
export async function ouvrirAvecRepli(
  url: string,
  essayer: ((url: string) => Promise<boolean>) | null,
  repli: (url: string) => Promise<unknown>,
) {
  if (essayer) {
    const ouvert = await essayer(url).catch(() => false);
    if (ouvert) return;
  }
  await repli(url);
}

export function ouvrirWhatsapp(url: string) {
  return ouvrirAvecRepli(
    url,
    natif ? (lien) => natif.ouvrirDans(lien, WHATSAPP_BUSINESS) : null,
    (lien) => Linking.openURL(lien),
  );
}

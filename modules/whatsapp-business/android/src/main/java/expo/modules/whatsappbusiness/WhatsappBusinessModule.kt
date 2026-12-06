package expo.modules.whatsappbusiness

import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Ouvre un lien dans une application précise (WhatsApp Business), sans passer par le choix d'Android ni par
 * l'application ouverte par défaut. Renvoie false si l'application n'est pas installée ou ne sait pas ouvrir ce
 * lien : l'app se rabat alors sur l'ouverture habituelle (src/whatsapp.ts).
 */
class WhatsappBusinessModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WhatsappBusiness")

    AsyncFunction("ouvrirDans") { url: String, packageName: String ->
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(packageName)
      try {
        activity.startActivity(intent)
        true
      } catch (e: Exception) {
        // ActivityNotFoundException si l'application est absente, SecurityException si elle refuse.
        false
      }
    }.runOnQueue(Queues.MAIN)
  }
}

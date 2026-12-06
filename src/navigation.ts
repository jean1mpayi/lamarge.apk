/**
 * Retours et changements de rubrique (src/app/_layout.tsx : une pile, avec les onglets dessous et les fiches et
 * formulaires empilés par-dessus).
 */
import { type Href, router } from "expo-router";

/** Écran précédent ; s'il n'y en a pas (lien ouvert directement, page rechargée sur le web), `repli`. */
export function retour(repli: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(repli);
}

/**
 * Va à un onglet ou à une rubrique des onglets (`/reservation`, `/evenements`, `/notifications`…) depuis n'importe
 * quel écran. Depuis une fiche ou un formulaire, referme d'abord ce qui est empilé au-dessus des onglets : sinon
 * les onglets seraient empilés une seconde fois, et « retour » ramènerait au formulaire déjà envoyé.
 */
export function allerALOnglet(href: Href) {
  if (router.canDismiss()) router.dismissTo(href);
  else router.navigate(href);
}

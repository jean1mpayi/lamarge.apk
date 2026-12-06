# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Connexion au backend local

Pour utiliser l'application sur un téléphone, connectez le téléphone et le PC au même réseau Wi-Fi. Depuis le dossier du backend, lancez Django avec `python manage.py runserver 0.0.0.0:8000`. Copiez `.env.example` vers `.env`, puis remplacez `<IP_LOCALE_DU_PC>` dans `EXPO_PUBLIC_API_URL` par l'adresse IPv4 Wi-Fi du PC, en conservant le port `8000`. Ajoutez cette même adresse à `ALLOWED_HOSTS` dans la configuration locale de Django. Après un changement d'adresse ou de configuration, redémarrez Django et Expo. Le mobile utilise uniquement cette API locale, jamais l'API de production.

Le code PIN qui affiche les soldes sur l'accueil est vérifié par le **backend** : il se règle dans la variable d'environnement `SOLDES_PIN` du serveur (Render, ou `.env.local` du backend en local), avec 4 chiffres. L'application envoie le code saisi à `POST api/reservations/compte/pin/` et n'affiche les soldes que si le serveur l'accepte (5 essais par minute au plus). L'ancienne variable `EXPO_PUBLIC_BALANCE_PIN` ne sert plus : toute variable `EXPO_PUBLIC_` est incluse dans le code de l'application, où n'importe qui pouvait la lire.

## Rôles

L'application lit les droits du compte connecté sur `GET api/reservations/moi/` (voir `lamarge/docs/PLAN_ROLES.md`). Un compte du groupe **Production** voit les réservations sans montant, pack ni moyen de paiement, sans ticket, transactions ni soldes, et reçoit les notifications push des réservations. Il ne peut rien modifier, sauf faire évoluer le statut dans la chaîne de production (À tourner, À monter, À valider, À publier, Publié) : bouton « Faire évoluer le statut » de la fiche, qui envoie `POST api/reservations/<id>/statut/`. « Payé » et « Annulé » restent à l'administration (règle dans `src/statuts-reservation.ts`, la même que `lamarge/reservation/statuts.py`). Les onglets, le menu et les boutons de gestion disparaissent selon ces droits ; c'est toujours le serveur qui accepte ou refuse.

La **rédaction** reprend les rôles du site : **Journaliste**, **Journaliste certifié** et **Rédacteur en chef**. Ces comptes n'ont que les articles : un onglet Articles avec « Mes articles » (leurs articles et leur statut, comme l'espace journaliste), les articles publiés et, pour le rédacteur en chef, « À valider » (publier ou renvoyer en brouillon). L'accueil résume leurs articles. Notifications push : article à valider (rédacteur en chef), article publié ou renvoyé en brouillon (auteur). L'écriture d'articles se fait sur le site.

## Liste des réservations par pages

La liste (`src/app/(tabs)/reservation.tsx`, chargement dans `src/use-reservation-list.ts`, filtres dans `src/reservation-list.ts`) demande les réservations par pages de 20 (`page`, `page_size`) et charge la suite en approchant du bas, ou avec « Afficher plus » ; le compteur donne le total. Au retour sur l'écran, elle recharge ce qui était affiché (100 au plus). Un serveur plus ancien renvoie tout dans un tableau : l'app l'accepte (`src/pagination.ts`). L'accueil et le calendrier, qui n'envoient pas `page`, reçoivent toujours la liste entière.

Par défaut, la liste montre le **mois affiché par le calendrier** (flèches au-dessus de la liste, mois commun aux deux vues ; toucher le nom du mois revient au mois en cours), du plus proche au plus lointain, **sans les tournages publiés ni annulés**. Ceux-là n'apparaissent que si on les choisit dans « Filtrer » (leur statut, ou « Tous les statuts ») ; « Période : Toutes les dates » enlève le mois. Une recherche porte sur toutes les dates et tous les statuts (on cherche souvent un ancien tournage), une date de tournage précise remplace le mois. L'app envoie `du`, `au` et `exclure_statut=publié,annulé` ; un serveur qui ne connaît pas encore `exclure_statut` (avant `lamarge/docs/PLAN_ROLES.md`, D19) l'ignore et montre aussi les publiées et annulées du mois.

## Consulter les réservations sans réseau

Chaque liste (pour les filtres utilisés), chaque mois du calendrier et chaque réservation reçus du serveur sont gardés sur le téléphone. Sans réseau, la liste, le calendrier et les fiches affichent la dernière copie, avec un bandeau « Hors ligne : liste enregistrée aujourd'hui à 14:05 ». Toute réservation vue dans une liste ou le calendrier s'ouvre hors ligne, même si sa fiche n'a jamais été ouverte. Une fiche hors ligne est en lecture seule : ni « Modifier », ni changement de statut, ni ticket ; « Contacter » et « Ajouter à l'agenda » restent possibles. Au retour du réseau, l'écran se met à jour au prochain affichage.

Les copies sont dans le dossier cache de l'app (privé, exclu des sauvegardes du téléphone, que le système peut vider s'il manque de place) : au plus 10 listes, 6 mois et 300 fiches. Elles sont effacées à la déconnexion, au changement de compte et si l'accès est retiré. Code : `src/cache-reservations.ts`, `src/stockage-local.ts` (`expo-file-system`, déjà fourni par Expo : pas de nouveau module natif), règles testées dans `src/hors-ligne.ts`. Sur le web, les copies vont dans le `localStorage` (`src/stockage-local.web.ts`), ce qui permet de tester en coupant le serveur Django.

## Navigation et retour

Les onglets (Accueil, Réservation, Articles, Transactions, Réglages, plus Événements et Notifications ouverts par le menu ou la cloche) sont dans `src/app/(tabs)/`. Les fiches, formulaires et le ticket s'empilent par-dessus (pile de `src/app/_layout.tsx`) : « Retour », le bouton retour d'Android et le geste de l'iPhone ramènent à l'écran d'où l'on vient, plus à l'accueil. Entre onglets, le retour suit l'ordre de visite (`backBehavior="history"`). Une fiche ouverte depuis une notification ou un lien garde les onglets dessous (`unstable_settings.anchor`). Pour aller à une rubrique depuis une fiche (menu latéral, après l'envoi d'un formulaire), utiliser `allerALOnglet` de `src/navigation.ts`, qui referme d'abord ce qui est empilé ; pour un bouton « Retour », `retour(repli)`.

## Créer un événement en quatre étapes

Le formulaire (`src/app/create/Evenement.tsx`, étapes dans `src/components/event-form-steps.tsx`) avance par étapes : 1. présentation et image, 2. date et lieu, 3. billetterie et contact (facultatif), 4. récapitulatif avec « Modifier » sur chaque ligne, publication, puis « Créer l'événement ». Chaque étape est contrôlée avant de passer à la suivante (`problemeEtape` dans `src/event-form.ts`) ; « Retour » et le bouton retour d'Android reviennent à l'étape précédente sans rien perdre.

## Contacter le client sur WhatsApp Business

Sur la fiche d'une réservation, « Contacter » ouvre la conversation dans **WhatsApp Business** (`com.whatsapp.w4b`) et non dans WhatsApp « Messenger », grâce au petit module Android local `modules/whatsapp-business` (lien `wa.me` envoyé à cette seule application). Si WhatsApp Business n'est pas installé, ou sur un téléphone sans ce module (iPhone, APK d'avant la 1.2.0, web), le lien s'ouvre comme avant, dans l'application choisie par le téléphone (`src/whatsapp.ts`). Le module est du code natif : il arrive avec le build 1.2.0, pas par `eas update`.

## Ajouter un tournage à l'agenda

Sur la fiche d'une réservation, « Ajouter à l'agenda » ouvre l'agenda du téléphone avec le tournage prérempli : titre, début à l'heure de Kinshasa (juste même si le téléphone est réglé sur un autre fuseau), deux heures de durée, domaine, catégorie et téléphone du client en notes. La personne choisit l'agenda, ajuste et enregistre. Le bouton n'apparaît pas pour une réservation annulée, un tournage terminé, ni sur le web (`src/agenda-tournage.ts`, `src/agenda.ts`).

Aucune permission n'est demandée : le formulaire du système suffit sur Android et sur iOS 17 et plus (avant iOS 17, iOS demande l'accès une fois). C'est pourquoi l'app utilise `createEventInCalendarAsync` de `expo-calendar/legacy` : la nouvelle API d'Expo demande l'accès à l'agenda rien que pour ouvrir ce formulaire. Les permissions READ_CALENDAR et WRITE_CALENDAR, ajoutées par le plugin, sont retirées de l'APK (`android.blockedPermissions` dans `app.json`). Si une version d'Expo supprime `expo-calendar/legacy`, passer à `calendar.addEventWithForm()`.

## Soldes avec l'empreinte

Quand le téléphone a une empreinte (ou Face ID) enregistrée, la fenêtre du code PIN des soldes propose « Utiliser l'empreinte digitale la prochaine fois ». Si la personne l'active, le code accepté par le serveur est gardé dans le stockage chiffré du téléphone (Keychain, Keystore). Ensuite, « Afficher les soldes » demande l'empreinte, puis envoie ce code au serveur, qui le vérifie comme d'habitude. Seule une biométrie forte est acceptée, sans repli sur le code de verrouillage du téléphone : « Saisir le code » ou un échec ramène au code PIN.

Le code mémorisé est effacé à la déconnexion, au changement de compte, si l'accès est retiré, et quand le serveur le refuse (code des soldes changé : l'app demande le nouveau). Dans **Réglages**, « Soldes avec l'empreinte » permet de couper la fonction sur ce téléphone. Code : `src/use-soldes-proteges.ts`, `src/biometrie.ts`, règles testées dans `src/soldes-biometrie.ts`.

## Notifications push

Dans **Réglages**, « Types de notifications » permet de couper ou rétablir chaque type que le compte reçoit : nouvelles réservations, rappels de tournage, rappels de publication, transactions, articles à valider, décisions sur mes articles (selon les droits du compte). Le réglage vaut pour le compte, sur tous ses téléphones ; un type coupé n'arrive plus en alerte mais reste dans la liste des notifications. C'est le serveur qui décide à l'envoi (`GET` et `PATCH api/reservations/notifications/preferences/`, `src/preferences-notifications.ts`).

Les notifications de création de transaction passent par Expo Push Service. Le client enregistre son Expo Push Token après autorisation dans **Paramètres** ; le backend le relie à l’utilisateur JWT et envoie l’alerte après la validation de la transaction.

Les notifications distantes doivent être testées sur un appareil physique avec un development build. Expo Go ne prend plus en charge les push distantes sur Android depuis le SDK 53.

1. Configurer les credentials Android FCM et iOS APNs du projet avec EAS :

   ```bash
   eas credentials
   ```

2. Créer et installer le development build correspondant à la plateforme :

   ```bash
   eas build --profile development --platform android
   eas build --profile development --platform ios
   ```

3. Démarrer Metro pour le development build :

   ```bash
   npx expo start --dev-client
   ```

Le backend utilise `POST /api/reservations/push-tokens/` pour enregistrer un appareil et `DELETE` sur la même route pour le désinscrire. Le push est émis lors de `POST /api/reservations/transactions/`. L’environnement backend peut définir `EXPO_ACCESS_TOKEN` pour authentifier les requêtes à Expo Push Service ; cette variable est facultative.

## Tests

```bash
npm test
```

Les tests (`__tests__/`, Jest avec `jest-expo`) vérifient ce que chaque rôle voit : lecture du profil (`src/droits.ts`), onglets, menu latéral et bouton « + » (`src/navigation-droits.ts`), blocs de l'accueil (`src/home.ts`), liens des notifications (`src/notification-links.ts`), statuts proposés (`src/statuts-reservation.ts`), lecture des pages et filtres de la liste (`src/pagination.ts`, `src/reservation-list.ts`), types de notifications (`src/preferences-notifications.ts`) contrôle du formulaire d'événement (`src/event-form.ts`), événement d'agenda d'un tournage (`src/agenda-tournage.ts`), soldes avec l'empreinte (`src/soldes-biometrie.ts`) et copies hors ligne (`src/hors-ligne.ts`, `src/cache-reservations.ts`). Les réponses du serveur pour chaque rôle sont recopiées dans `__tests__/profils.ts` : si un droit change côté serveur (`lamarge/reservation/roles.py`), mettez ce fichier à jour. Ne mettez aucun test dans `src/app/` : Expo Router y prend chaque fichier pour un écran. Pour la même raison, les écrans restent minces : la logique va dans un module de `src/` (testable), les morceaux d'interface dans `src/components/`.

## Mises à jour sans réinstaller (EAS Update)

Les builds `preview` et `production` (`eas.json`) reçoivent les nouvelles versions du code sans réinstaller l'APK. Au lancement, l'app télécharge en arrière-plan la dernière mise à jour de son canal, puis un bandeau propose « Redémarrer » (`src/components/update-banner.tsx`) ; sinon elle s'applique au lancement suivant. La version et la mise à jour reçue s'affichent en bas de **Réglages** : demandez-les quand quelqu'un signale un problème.

Publier une mise à jour pour les téléphones qui ont le build de production :

```bash
eas update --channel production --environment production --message "Correction de …"
```

Pour essayer d'abord sur un build preview : `--channel preview --environment preview`.

**Règle à respecter** (`runtimeVersion` : politique `appVersion`) : une mise à jour n'arrive qu'aux builds de la même `version` d'`app.json`. Tout changement natif (nouveau paquet avec du code natif, plugin dans `app.json`, icône, permission, nouvelle version du SDK Expo) demande d'augmenter `version` dans `app.json` et de refaire un build (`eas build --profile production --platform android`). Sinon, la mise à jour pourrait faire planter les builds plus anciens. Le code JavaScript, les textes et les styles passent par `eas update`.

Les APK installés avant la version 1.1.0 n'ont pas ce mécanisme : il faut installer une fois le nouveau build. La version 1.2.0 ajoute deux modules natifs (`expo-calendar`, `expo-local-authentication`) : l'agenda et l'empreinte n'arrivent qu'avec un nouveau build 1.2.0, pas par `eas update` aux APK 1.1.0.

## Suivi des plantages (Sentry)

Les erreurs et les plantages des builds partent vers Sentry (`src/suivi-erreurs.ts`), sans donnée personnelle : ni adresse IP, ni nom, ni courriel, ni capture d'écran ; seul le rôle du compte accompagne une erreur. Une erreur d'affichage montre un écran « Un problème est survenu » avec « Réessayer » au lieu d'un écran blanc. Tant que rien n'est configuré, le suivi est inactif et les builds se font normalement.

Pour l'activer :

1. Créer un compte et un projet « React Native » sur sentry.io (l'offre gratuite suffit pour commencer).
2. Ajouter les variables au projet EAS, sur expo.dev (Project settings → Environment variables) ou en ligne de commande :

   ```bash
   eas env:create --name EXPO_PUBLIC_SENTRY_DSN --value "<DSN du projet>" --environment production --environment preview --visibility plaintext
   eas env:create --name SENTRY_ORG --value "<organisation>" --environment production --environment preview --visibility plaintext
   eas env:create --name SENTRY_PROJECT --value "<projet>" --environment production --environment preview --visibility plaintext
   eas env:create --name SENTRY_AUTH_TOKEN --value "<jeton>" --environment production --environment preview --visibility sensitive
   ```

3. Retirer `SENTRY_DISABLE_AUTO_UPLOAD` des profils `preview` et `production` d'`eas.json`. Le build enverra alors ses cartes des sources à Sentry, pour que les erreurs montrent les bonnes lignes du code. Tant qu'elle est là, cette variable évite qu'un build échoue faute de jeton.
4. Refaire un build. Après chaque `eas update`, envoyer aussi les cartes des sources de la mise à jour :

   ```bash
   eas env:exec production "npx sentry-expo-upload-sourcemaps dist"
   ```

Sur le web (aperçu local), ni Sentry, ni `expo-updates`, ni l'agenda, ni la biométrie ne sont chargés : les fichiers `.web.ts` (`src/suivi-erreurs.web.ts`, `src/version-app.web.ts`, `src/components/update-banner.web.tsx`, `src/agenda.web.ts`, `src/biometrie.web.ts`) les remplacent. Les importer dans le bundle web faisait manquer de mémoire à Metro. Faites de même pour tout nouveau paquet réservé aux téléphones.

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

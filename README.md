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

L'application lit les droits du compte connecté sur `GET api/reservations/moi/` (voir `lamarge/docs/PLAN_ROLES.md`). Un compte du groupe **Production** voit les réservations en lecture seule, sans montant, pack ni moyen de paiement, sans ticket, transactions ni soldes, et reçoit les notifications push des réservations. Les onglets, le menu et les boutons de gestion disparaissent selon ces droits ; c'est toujours le serveur qui accepte ou refuse.

La **rédaction** reprend les rôles du site : **Journaliste**, **Journaliste certifié** et **Rédacteur en chef**. Ces comptes n'ont que les articles : un onglet Articles avec « Mes articles » (leurs articles et leur statut, comme l'espace journaliste), les articles publiés et, pour le rédacteur en chef, « À valider » (publier ou renvoyer en brouillon). L'accueil résume leurs articles. Notifications push : article à valider (rédacteur en chef), article publié ou renvoyé en brouillon (auteur). L'écriture d'articles se fait sur le site.

## Notifications push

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

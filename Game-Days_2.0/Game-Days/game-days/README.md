# Game Day

Site React, CSS, Three.js et mini-jeu Canvas avec une seule API Symfony / MySQL.

## Ce qui est inclus

- Accueil animé, identité sombre violet néon et vert citron, rendu 3D provisoire.
- Inscriptions Chill (20 places) et tournoi (8 places par jeu).
- Demandes en attente, validation ou refus par l’équipe. Seules les demandes acceptées consomment une place.
- Nom, prénom, pseudo, email et consentement image facultatif. Les données personnelles ne sont pas publiques.
- Connexion organisateur, recherche, filtres, changement de statut et export CSV.
- Règles et schémas expliquant les brackets ; aucun faux résultat ou joueur ajouté.
- Neon Dodge : nom et prénom avant la partie, obstacles, bonus, vitesse progressive, score vérifié côté serveur, record local, son facultatif et commandes clavier et tactiles. Le meilleur score gagne un cookie et un bissap gratuit, après confirmation par l’équipe.
- Affichage mobile et prise en compte de la préférence de réduction des animations.

La date, la salle, le Discord et les formats encore incertains restent indiqués « à confirmer ». Aucun email automatique n’est envoyé. La case de règlement n’oblige pas à consentir aux photos.

## Aperçu local

Pré-requis pour voir le site : Node.js 24. Le front compilé est inclus dans le dossier et dans l’archive.

Sous Windows, double-cliquer sur `Lancer-le-site.cmd`, garder la fenêtre ouverte, puis visiter http://127.0.0.1:5173/. Ne pas ouvrir `index.html` directement.

Depuis le dossier `game-days`, lancer :

```sh
node preview/start.mjs
```

Ouvrir http://127.0.0.1:5173. Pour ce lancement, il n’est pas nécessaire d’installer les bibliothèques React.

Pour modifier et recompiler le site, installer aussi pnpm et utiliser les deux terminaux suivants à la place de ce lancement simplifié.

Terminal 1 :

```sh
cd preview
node server.mjs
```

Terminal 2 :

```sh
cd frontend
pnpm install
pnpm build
pnpm preview --port 5173
```

Ouvrir http://127.0.0.1:5173. Le mot de passe organisateur local est généré au premier lancement, dans `preview/ACCES-ADMIN-LOCAL.txt`. La base SQLite de démonstration est conservée dans `preview/.runtime/preview.sqlite`.

L’API Node sert exclusivement à l’aperçu local et n’est pas à mettre en production. L’API de production est dans `backend/`. Le projet utilise des routes `#/…`, ce qui permet aussi le chargement direct d’une page sans configuration complexe du front.

Pour développer avec le rechargement automatique, utiliser `pnpm dev` à la place du build et du preview. Sur cette machine, le moteur de précompilation des dépendances rencontre une restriction système ; l’aperçu compilé ci-dessus a été vérifié et fonctionne.

## API Symfony et MySQL

Pré-requis : PHP 8.2 minimum, Composer, MySQL et extensions PDO MySQL, mbstring et intl. Symfony 7.4 est utilisé, avec les versions conservées dans `composer.lock`.

1. Créer la base MySQL puis importer `backend/schema.sql`.
2. Dans `backend/.env.local`, définir `DATABASE_DSN`, `DATABASE_USER`, `DATABASE_PASSWORD`, un `APP_SECRET` aléatoire et, en production, `APP_ENV=prod` / `APP_DEBUG=0`.
3. Installer les dépendances :

```sh
cd backend
composer install --no-dev --optimize-autoloader
php bin/console app:create-admin
```

La commande demande un email et un mot de passe masqué de 12 caractères minimum. Aucun mot de passe de production n’est fourni ou codé en dur.

Les sessions utilisent des cookies HttpOnly, SameSite Strict et Secure sous HTTPS. Les actions admin vérifient la session côté serveur. Les requêtes d’écriture exigent du JSON et refusent une origine différente. La connexion est limitée à 10 essais par IP sur 15 minutes.

La validation des places utilise une transaction MySQL et un verrou sur la capacité de la session, pour éviter le dépassement lors de validations simultanées.

| Méthode | Route | Usage |
|---|---|---|
| GET | `/api/availability` | Capacités et places restantes |
| GET | `/api/tournament` | Informations de base du tournoi |
| POST | `/api/registrations` | Demande d’inscription |
| GET | `/api/admin/session` | État de connexion |
| POST | `/api/admin/login` | Connexion organisateur |
| POST | `/api/admin/logout` | Déconnexion |
| GET | `/api/admin/registrations` | Liste privée des demandes |
| PATCH | `/api/admin/registrations/{id}` | Validation, refus ou retour en attente |

Chaque demande concerne une session. Un même email peut envoyer une demande Chill et une demande tournoi ; les doublons pour la même session sont bloqués. Les demandes supplémentaires restent en attente quand une session est complète. Le règlement définitif doit préciser les possibilités d’inscription à plusieurs jeux avant le lancement public.

## Hébergement AlwaysData

Les accès à votre compte AlwaysData et à sa base MySQL sont nécessaires pour publier ; aucune mise en ligne n’a été effectuée.

1. Transférer `backend/` dans votre espace privé, par exemple `~/game-days/backend`.
2. Configurer une base MySQL dans le compte, importer le schéma, puis renseigner `.env.local` avec ses identifiants réels.
3. Installer les dépendances Composer sur l’hébergement et créer le compte organisateur.
4. Compiler le front avec `pnpm build`, puis copier le **contenu** de `frontend/dist/` dans `backend/public/`, à côté de `index.php` et `.htaccess`.
5. Dans l’administration AlwaysData, créer un site PHP dont le répertoire public est `~/game-days/backend/public`, choisir PHP 8.2 ou supérieur et activer HTTPS.
6. Vérifier `/api/availability`, une inscription et l’acceptation depuis l’admin avec la base réelle.

Le front et l’API doivent être servis sur la même origine. Ne pas publier le répertoire backend entier, `.env.local`, les fichiers d’accès de l’aperçu ni les bases locales. Les fichiers privés restent hors de `public/`. Le fichier `.htaccess` fourni dirige `/api/…` vers Symfony.

## Remplacer l’objet 3D

L’orbe actuelle est provisoire. L’intégration se trouve dans le composant `Orb` de `frontend/src/App.jsx`. Il utilise Three.js, avec éclairage, caméra et animation déjà prêts. Pour un modèle GLB, placer le fichier dans `frontend/public/models/` et le charger avec `GLTFLoader` en remplacement du groupe géométrique. Utiliser un modèle compressé et léger ; conserver la possibilité de réduire les animations.

## Vérifications effectuées

- Build React réussi.
- Accueil inspecté dans le navigateur et formulaire inspecté en largeur mobile de 390 px.
- Mini-jeu lancé : progression du score, collision, fin de partie et record constatés.
- API locale vérifiée avec une base de test distincte : authentification, validation des champs, doublons, quota des quatre catégories, validations simultanées, libération d’une place et déconnexion.
- Syntaxe PHP valide, installation Composer réussie, démarrage Symfony, huit routes reconnues et injection des services vérifiée.

Les transactions de l’API Symfony doivent encore être testées sur votre MySQL réel lors du déploiement. Les contacts, mentions de confidentialité définitives, calendrier et règlement final doivent être complétés par l’équipe avant l’ouverture publique.

## Challenge arcade

Le nom et le prénom sont demandés avant chaque partie. Le classement privé apparaît sous le tableau des inscriptions dans l’espace équipe, avec le meilleur score de chaque joueur et la date et l’heure. Le record à battre est public, sans les noms. Les égalités sont départagées par l’ordre d’enregistrement. L’équipe confirme le gagnant à la fin du challenge et lui remet un cookie et un bissap gratuit.

La nouvelle version démarre à 170 pixels/seconde (contre 145) et accélère de 6 pixels/seconde par seconde de jeu (contre 5). La fréquence des obstacles augmente également progressivement. Les parties durent au maximum cinq minutes.

À 30 secondes, une vague supplémentaire de blocs jaunes apparaît. À une minute, une troisième vague de blocs bleus s’ajoute. À 1 min 30, des blocs rouges descendent en se déplaçant de gauche à droite et rebondissent sur les bords. Leur apparition espacée, leur descente légèrement plus lente et leur zone de collision réduite permettent de conserver des passages. Les quatre couleurs sont des obstacles ; seuls les cristaux verts donnent des points. Un chronomètre indique le temps écoulé. À 2 minutes, la fréquence de toutes les couleurs augmente fortement (environ 1,7 fois plus de blocs), puis continue à augmenter jusqu’à environ deux fois la cadence habituelle. Les blocs jaunes et bleus tombent légèrement plus vite que les violets.

Pour mettre à jour une base MySQL où le challenge arcade est déjà installé, importer `backend/migrations/2026-10-02-arcade-levels.sql`. Les nouvelles installations utilisent directement `schema.sql`. Les parties commencées avant la mise à jour conservent leur règle de calcul du score.

L’API crée une partie avec une graine aléatoire puis rejoue les mouvements pour calculer le score : le navigateur n’envoie pas un nombre de points librement modifiable. Une partie ne peut être enregistrée qu’une fois. L’ancienne version du jeu n’alimente pas ce classement.

Pour une base MySQL déjà installée, importer aussi `backend/migrations/2026-10-02-arcade.sql`. Pour une nouvelle base, les tables sont déjà incluses dans `schema.sql`.

Routes supplémentaires de la même API : `POST /api/arcade/start`, `POST /api/arcade/finish`, `GET /api/arcade/leader` et `GET /api/admin/arcade-scores` (connexion admin requise).

Vérifications : 40 parties simulées produisent le même score en JavaScript et en PHP ; les noms obligatoires, l’enregistrement unique, le meilleur score par joueur et la confidentialité du classement ont été vérifiés dans une base locale de test distincte.

Le client et l’API vérifient maintenant leur version de règles avant de commencer une partie. Un ancien onglet doit être actualisé avant de rejouer. Le serveur local empêche la mise en cache de la page HTML pour charger la dernière version. Une partie complète a été vérifiée dans le navigateur, avec confirmation d’enregistrement du score.

À 2 min 30, chaque apparition ajoute un obstacle de la même couleur (violet, jaune, bleu ou rouge). Une première vague doublée des quatre couleurs apparaît à ce palier. Les cristaux verts restent des bonus.

Toutes les 30 secondes à partir de 00:30, une boule arc-en-ciel tombe. La récupérer active 5 secondes d’invincibilité : la navette brille de plusieurs couleurs, un compte à rebours apparaît dans le jeu et les blocs traversés ne coûtent pas la partie. Les cristaux continuent à rapporter des points. Le serveur vérifie ce bonus dans le replay.

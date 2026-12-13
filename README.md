# Claw lab — site & administration

Site de réservation pour Claw lab (nail art, Blancaa Institut, Arlon) et back-office
d'administration (réservations, facturation, dépenses).

Stack : Next.js 14 (App Router, TypeScript), PostgreSQL + Prisma, NextAuth
(Credentials), Tailwind CSS, @react-pdf/renderer, recharts.

## Structure

- Site public : `/`, `/tarifs`, `/reserver` — tarifs et réservation par créneau,
  alimentés depuis la base (modifiable depuis l'admin). `/fidelite` et
  `/fidelite/<jeton>` : carte de fidélité numérique (voir plus bas).
- Admin (protégé) : `/admin` — dashboard, réservations, clients, fidélité, factures,
  dépenses, paramètres.

## Démarrage en local

Prérequis : Node ≥ 18.17, PostgreSQL en cours d'exécution localement.

```bash
npm install
createdb clawlab_dev   # si la base n'existe pas encore
cp .env.example .env   # puis complétez DATABASE_URL, NEXTAUTH_SECRET, ADMIN_EMAIL/PASSWORD
npx prisma migrate dev
npm run db:seed
npm run dev
```

Le seed crée :

- les horaires (lundi-jeudi, 9h-18h — modifiables ensuite dans Paramètres),
- les prestations et tarifs de la grille fournie,
- un compte admin à partir de `ADMIN_EMAIL` / `ADMIN_PASSWORD` du `.env`.

⚠️ **Changez le mot de passe admin par défaut avant toute mise en production**
(via `ADMIN_PASSWORD` dans `.env` puis un nouveau `npm run db:seed`, ou plus tard
une gestion de mot de passe dédiée si besoin).

## Numéro de TVA / BCE / cotisation

Le salon est en régime de franchise de la TVA. Tant que le n° de TVA, le n° BCE et
le montant de cotisation ne sont pas connus, les factures indiquent automatiquement
« TVA non applicable, franchise de taxe (art. 56bis CTVA) ». Une fois ces
informations disponibles, renseignez-les dans **Admin → Paramètres** : elles
apparaîtront alors sur les factures et l'alerte du dashboard disparaîtra.

## Fidélité (carte à tampons numérique)

Règles par défaut, modifiables dans **Admin, Fidélité** : 10 tampons, récompense
« -20 % sur votre prochaine prestation ». Les tampons sont ajoutés à la main, un par
jour et par cliente au plus (sauf confirmation « Ajouter quand même »). Les déposes
seules ne donnent pas de tampon (réglage modifiable).

- **Cliente** : sa carte est la page `/fidelite/<jeton>` (lien secret, non indexé),
  à garder sur l'écran d'accueil du téléphone. Elle affiche les tampons, la
  récompense à utiliser et un QR code à montrer au salon. Elle obtient le lien :
  - en scannant le QR code affiché sur sa fiche dans l'admin ;
  - sur la page de confirmation après une réservation en ligne (la carte est créée à
    ce moment-là, avec 0 tampon) ;
  - via `/fidelite` (« Retrouver ma carte ») : le lien lui est envoyé par email, jamais
    affiché, pour qu'une autre personne ne puisse pas l'ouvrir.
- **Admin** : `/admin/fidelite` (règles, recherche, récompenses à utiliser, création
  de carte) et `/admin/fidelite/<id>` (tampon lié au rendez-vous du jour ou libre,
  retrait d'un tampon, récompense marquée utilisée, QR, envoi du lien, nouveau lien,
  coordonnées, suppression). Scanner le QR de la carte de la cliente ouvre directement
  cette fiche. Dans **Réservations**, le bouton « Tampon fidélité » tamponne un
  rendez-vous (et crée la carte au besoin) ; **Clients** affiche l'état de la carte.
- Une cliente est reconnue par son email (prioritaire) puis par son téléphone.
- Toutes les actions admin vérifient la session (`src/lib/admin-guard.ts`).

Mise en production : la migration `20261212120000_add_loyalty_cards` ne fait que
créer des tables (aucune table existante modifiée). Lancez `npx prisma migrate deploy`
avec le `DATABASE_URL` de prod **avant** de déployer le code (le build Vercel ne
migre pas : sans les tables, les pages Fidélité, Réservations et Clients échouent). Les réglages du programme sont
créés automatiquement au premier affichage.

### Apple Wallet

Bouton « Ajouter à Apple Wallet » sur la carte (masqué sur Android et si Wallet
n'est pas configuré). Le pass `.pkpass` est généré et signé à la demande
(`src/lib/apple-wallet.ts`, bandeau des tampons dans `apple-wallet-strip.tsx`).
Il se met à jour seul à chaque tampon : notification APNs (`src/lib/apns.ts`)
puis web service Apple sous `/api/wallet/apple/v1/...` (HTTPS obligatoire, donc
seulement en ligne). Dans l'admin, « Message sur les cartes Wallet » envoie un
message au dos de toutes les cartes, avec notification.

Variables d'environnement (Vercel) :

- `APPLE_PASS_TYPE_ID` = `pass.be.clawlab.fidelite`
- `APPLE_TEAM_ID` = Team ID du compte Apple Developer de Claw lab
- `APPLE_PASS_CERT` : certificat du Pass Type ID (PEM)
- `APPLE_PASS_KEY` : clé privée correspondante (PEM, **secrète**)
- `APPLE_WWDR_CERT` : certificat intermédiaire Apple WWDR G4 (PEM)

Les PEM peuvent être collés tels quels ou encodés en base64. Le certificat du
pass expire le 12/01/2028 : le renouveler avant (nouveau CSR, même Pass Type ID).

### Google Wallet (à venir)

Compte émetteur (Issuer) dans la Google Pay & Wallet Console, validé par Google
pour la production, et compte de service Google Cloud avec l'API Google Wallet.
Le site créera une *LoyaltyClass* et un *LoyaltyObject* par carte, mis à jour
depuis `pushWalletUpdate()` (`src/lib/wallet.ts`).

## Déploiement

Le projet est prêt pour un déploiement Vercel + base PostgreSQL managée (Neon,
Supabase, ou Vercel Postgres) :

1. Créez une base PostgreSQL chez le fournisseur de votre choix et récupérez son
   `DATABASE_URL`.
2. Sur Vercel, importez le repo et configurez les variables d'environnement
   (`DATABASE_URL`, `NEXTAUTH_URL` = URL de prod, `NEXTAUTH_SECRET` généré via
   `openssl rand -base64 32`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
3. Exécutez les migrations sur la base de prod : `npx prisma migrate deploy`.
4. Exécutez le seed une seule fois : `npm run db:seed` (avec `DATABASE_URL` de
   prod dans l'environnement).

Aucune donnée de paiement en ligne n'est traitée par l'application (paiement cash
au salon) : pas d'intégration de paiement à configurer.

## Limites connues / v1

- Pas d'envoi d'email de confirmation (aucun service SMTP fourni) — la
  confirmation est affichée à l'écran après réservation.
- La disponibilité anti-double-réservation est vérifiée par un contrôle applicatif
  au moment de la création (adapté à l'usage d'une seule praticienne) plutôt que
  par une contrainte base de données au niveau SQL.

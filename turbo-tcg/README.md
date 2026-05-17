# 🏎 TURBO TCG — Guide de déploiement complet

## En 20 minutes, votre jeu est en ligne. Suivez ces 4 étapes.

---

## ÉTAPE 1 — Firebase (Auth + Base de données)

### 1.1 Créer le projet Firebase
1. Allez sur **https://console.firebase.google.com**
2. Cliquez **"Ajouter un projet"** → nommez-le `turbo-tcg`
3. Désactivez Google Analytics (optionnel) → **Créer le projet**

### 1.2 Activer l'authentification
1. Dans le menu gauche → **Authentication** → **Commencer**
2. Onglet **Sign-in method** → Activez :
   - ✅ **E-mail/Mot de passe**
   - ✅ **Google**

### 1.3 Créer Firestore (collection des joueurs)
1. Menu gauche → **Firestore Database** → **Créer une base de données**
2. Choisissez **Mode production** → Sélectionnez une région proche (europe-west1)
3. Dans **Règles**, collez :
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### 1.4 Créer Realtime Database (matchmaking 1v1)
1. Menu gauche → **Realtime Database** → **Créer une base de données**
2. Choisissez la région → **Mode verrouillé**
3. Dans **Règles**, collez :
```json
{
  "rules": {
    "matchmaking": {
      "$uid": {
        ".read": "auth != null",
        ".write": "auth != null && auth.uid == $uid"
      }
    }
  }
}
```

### 1.5 Récupérer la configuration Firebase
1. ⚙️ **Paramètres du projet** → **Vos applications** → **Ajouter une application Web** `</>`
2. Nommez-la `turbo-tcg-web` → **Enregistrer**
3. Copiez la config `firebaseConfig` et collez-la dans `src/firebase.js`

### 1.6 Activer Google Auth (domaine)
1. **Authentication** → **Paramètres** → **Domaines autorisés**
2. Ajoutez votre domaine Vercel : `turbo-tcg.vercel.app`

---

## ÉTAPE 2 — Stripe (Paiements)

### 2.1 Créer le compte Stripe
1. Allez sur **https://stripe.com** → Créez un compte
2. Completez la vérification (RIB, identité) pour activer les paiements réels

### 2.2 Récupérer les clés API
1. **Tableau de bord Stripe** → **Développeurs** → **Clés API**
2. Copiez la **Clé publique** (`pk_live_...`) → collez dans `src/stripe.js`
3. Gardez la **Clé secrète** (`sk_live_...`) pour Firebase Functions (ne jamais la mettre dans le frontend !)

### 2.3 Créer les produits (Packs de coins)
1. **Stripe Dashboard** → **Produits** → **Ajouter un produit**
2. Créez 5 produits :
   | Nom | Prix | Coins |
   |-----|------|-------|
   | Starter Pack | 1,00 € | 100 coins |
   | Value Pack | 3,00 € | 350 coins |
   | Best Value | 5,00 € | 650 coins |
   | Mega Pack | 10,00 € | 1400 coins |
   | Champion Pack | 20,00 € | 3200 coins |
3. Copiez les **Price IDs** (`price_...`) → collez dans `src/stripe.js`

### 2.4 Déployer Firebase Functions (backend Stripe)
```bash
npm install -g firebase-tools
firebase login
firebase init functions
# Copiez le code de BACKEND_CONFIG.js dans functions/index.js
npm install stripe  # dans le dossier functions/
firebase functions:config:set stripe.secret="sk_live_VOTRE_CLE" stripe.webhook_secret="whsec_..."
firebase deploy --only functions
```

### 2.5 Configurer le Webhook Stripe
1. **Stripe Dashboard** → **Développeurs** → **Webhooks** → **Ajouter un endpoint**
2. URL : `https://us-central1-votre-projet.cloudfunctions.net/stripeWebhook`
3. Événements : `payment_intent.succeeded`
4. Copiez le **Signing secret** → ajoutez à firebase config

---

## ÉTAPE 3 — Déploiement sur Vercel

### 3.1 Préparer le code
```bash
cd turbo-tcg
npm install
npm run build  # Vérifiez que ça compile sans erreur
```

### 3.2 Déployer sur Vercel
1. Allez sur **https://vercel.com** → Connectez votre GitHub
2. **New Project** → Importez votre repo `turbo-tcg`
3. Framework: **Create React App**
4. Cliquez **Deploy** → Votre site est en ligne en 2 minutes !

### 3.3 Variables d'environnement sur Vercel (optionnel)
Dans **Settings** → **Environment Variables** :
```
REACT_APP_FIREBASE_API_KEY=...
REACT_APP_FIREBASE_AUTH_DOMAIN=...
# etc. (si vous utilisez process.env pour la config Firebase)
```

---

## ÉTAPE 4 — Test final

1. Ouvrez votre URL Vercel
2. ✅ Créez un compte avec email
3. ✅ Connectez-vous avec Google
4. ✅ Ouvrez un booster quotidien gratuit
5. ✅ Achetez un pack de coins (carte test Stripe : `4242 4242 4242 4242`)
6. ✅ Construisez un deck et battaillez en 1v1

---

## Architecture technique

```
Frontend (React)
  ├── Firebase Auth     → Connexion Google + Email
  ├── Firestore         → Collection, deck, coins, stats (sync temps réel)
  ├── Realtime Database → File d'attente matchmaking 1v1
  └── Stripe.js         → Interface paiement sécurisée

Backend (Firebase Cloud Functions)
  ├── createPaymentIntent → Crée le PaymentIntent Stripe
  └── stripeWebhook       → Crédite les coins après paiement confirmé

Hébergement
  └── Vercel            → Déploiement automatique depuis GitHub
```

## Coûts estimés

| Service | Coût mensuel (100 joueurs actifs) |
|---------|-----------------------------------|
| Firebase Spark (Auth + Firestore + RTDB) | **GRATUIT** |
| Vercel (hobby) | **GRATUIT** |
| Stripe | 1,4% + 0,25€ par transaction |
| **Total** | **~0€ + commission Stripe** |

---

## Support

En cas de problème, les logs Firebase Functions sont dans :
**Firebase Console → Functions → Logs**

Les erreurs Stripe sont dans :
**Stripe Dashboard → Développeurs → Logs**

// ══════════════════════════════════════════════════════════════════
// FIRESTORE RULES — collez dans Firebase Console > Firestore > Règles
// ══════════════════════════════════════════════════════════════════
/*
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
*/

// ══════════════════════════════════════════════════════════════════
// REALTIME DATABASE RULES — Firebase Console > Realtime DB > Règles
// ══════════════════════════════════════════════════════════════════
/*
{
  "rules": {
    "matchmaking": {
      "$uid": {
        ".read": "auth != null",
        ".write": "auth != null && auth.uid == $uid"
      }
    },
    "battles": {
      "$battleId": {
        ".read": "auth != null",
        ".write": "auth != null"
      }
    }
  }
}
*/

// ══════════════════════════════════════════════════════════════════
// STRIPE CLOUD FUNCTION (Node.js) — déployez sur Firebase Functions
// ══════════════════════════════════════════════════════════════════
/*
// functions/index.js
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const stripe = require("stripe")(functions.config().stripe.secret);
admin.initializeApp();

exports.createPaymentIntent = functions.https.onCall(async (data, context) => {
  if (!context.auth) throw new functions.https.HttpsError("unauthenticated", "Login required");

  const { priceId, uid } = data;

  // Map priceId to amount (in cents)
  const priceMap = {
    "price_XXXX1": 100,   // 1€
    "price_XXXX2": 300,   // 3€
    "price_XXXX3": 500,   // 5€
    "price_XXXX4": 1000,  // 10€
    "price_XXXX5": 2000,  // 20€
  };

  const coinsMap = {
    "price_XXXX1": 100,
    "price_XXXX2": 350,
    "price_XXXX3": 650,
    "price_XXXX4": 1400,
    "price_XXXX5": 3200,
  };

  const amount = priceMap[priceId];
  if (!amount) throw new functions.https.HttpsError("invalid-argument", "Invalid priceId");

  const paymentIntent = await stripe.paymentIntents.create({
    amount,
    currency: "eur",
    metadata: { uid, priceId, coins: coinsMap[priceId] },
  });

  return { clientSecret: paymentIntent.client_secret };
});

// Webhook Stripe pour créditer les coins après paiement confirmé
exports.stripeWebhook = functions.https.onRequest(async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.rawBody, sig, functions.config().stripe.webhook_secret);
  } catch (err) { return res.status(400).send(`Webhook Error: ${err.message}`); }

  if (event.type === "payment_intent.succeeded") {
    const { uid, coins } = event.data.object.metadata;
    await admin.firestore().doc(`users/${uid}`).update({
      coins: admin.firestore.FieldValue.increment(parseInt(coins)),
    });
  }

  res.json({ received: true });
});
*/

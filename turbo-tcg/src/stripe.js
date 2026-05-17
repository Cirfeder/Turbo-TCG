// src/stripe.js
// Remplacez par votre clé publique Stripe (Dashboard Stripe → Développeurs → Clés API)
export const STRIPE_PUBLIC_KEY = "pk_test_51TXzyVKGMc0Ru8CZKZuMIzbsOSNnIOe3akCiSSMdO3cy56Py7ySq9OHQBfpCg2uwkytVPH7JbZKhqfUjrunFQudG00e1NBqF2K";

// Tarifs des packs (créez ces Price IDs dans Stripe Dashboard)
export const COIN_PACKS = [
  { id: "pack_100",  coins: 100,  euros: 1,  label: "Starter Pack",   bonus: 0,    priceId: "prod_UX4BEQGxVlPUbu" },
  { id: "pack_350",  coins: 350,  euros: 3,  label: "Value Pack",     bonus: 50,   priceId: "prod_UX4B7YegFzqPeX" },
  { id: "pack_650",  coins: 650,  euros: 5,  label: "Best Value",     bonus: 150,  priceId: "prod_UX4COwp0rrY68I" },
  { id: "pack_1400", coins: 1400, euros: 10, label: "Mega Pack",      bonus: 400,  priceId: "prod_UX4DbJjS303OdN" },
  { id: "pack_3200", coins: 3200, euros: 20, label: "Champion Pack",  bonus: 1200, priceId: "prod_UX4DNjHjbejQyt" },
];

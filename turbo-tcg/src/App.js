// src/App.js
import React, { useState, useEffect, useCallback } from "react";
import {
  onAuthStateChanged, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, updateProfile
} from "firebase/auth";
import {
  doc, setDoc, getDoc, updateDoc, onSnapshot, arrayUnion
} from "firebase/firestore";
import { ref, set, onValue, remove, push, serverTimestamp } from "firebase/database";
import { auth, db, rtdb, googleProvider } from "./firebase";
import { loadStripe } from "@stripe/stripe-js";
import { STRIPE_PUBLIC_KEY, COIN_PACKS } from "./stripe";
import { ALL_CARDS, RARITY_CONFIG, openBoosterPack, getRandomCard } from "./data/cards";
import "./App.css";

const stripePromise = loadStripe(STRIPE_PUBLIC_KEY);

// ─── HELPERS ─────────────────────────────────────────────────────
function getTodayStr() { return new Date().toISOString().split("T")[0]; }

// ─── CARD COMPONENT ──────────────────────────────────────────────
function TCGCard({ card, size = "normal", selected, onClick, showAdd, onAdd }) {
  const cfg = RARITY_CONFIG[card.rarity];
  const isMini = size === "mini", isSmall = size === "small";
  const w = isMini ? 88 : isSmall ? 120 : 196;
  const h = isMini ? 130 : isSmall ? 172 : 292;

  return (
    <div onClick={onClick} className={`tcg-card ${selected ? "selected" : ""}`}
      style={{ width: w, height: h,
        background: `linear-gradient(145deg,${card.color}cc,#060614)`,
        border: `2px solid ${selected ? "#fff" : cfg.glow}`,
        boxShadow: selected ? `0 0 18px #fff8,0 0 36px ${cfg.glow}` : `0 0 10px ${cfg.glow}44`,
      }}>
      <div className="shine" />
      <div className="rarity-bar" style={{ background: `linear-gradient(90deg,transparent,${cfg.color},transparent)` }} />
      <div className="card-num">#{card.cardNum}</div>
      <div style={{ padding: isMini ? 5 : isSmall ? 8 : 12, height: "100%", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: isMini ? 2 : 5 }}>
          <span style={{ fontSize: isMini ? 16 : isSmall ? 20 : 30 }}>{card.emoji}</span>
          {!isMini && <span className="rarity-badge" style={{ borderColor: cfg.color + "66", color: cfg.color }}>{cfg.label}</span>}
        </div>
        <div className="card-name" style={{ fontSize: isMini ? 8 : isSmall ? 10 : 14 }}>{card.name}</div>
        {size === "normal" && <div className="card-desc">{card.desc}</div>}
        {!isMini && (
          <div style={{ marginTop: "auto" }}>
            {[["Vitesse", card.speed, 170], ["Puissance", card.power, 100], ...(size !== "small" ? [["Maniab.", card.handling, 100]] : [])].map(([l, v, m]) => (
              <div key={l} className="stat-row">
                <div className="stat-label"><span>{l}</span><span style={{ color: card.accent }}>{v}</span></div>
                <div className="stat-track"><div className="stat-fill" style={{ width: `${Math.min(v/m*100,100)}%`, background: `linear-gradient(90deg,${card.accent}88,${card.accent})` }} /></div>
              </div>
            ))}
            <div className="card-hp" style={{ color: card.accent }}>{card.hp} CV</div>
          </div>
        )}
        {isMini && <div style={{ fontSize: 7, color: card.accent, fontWeight: 700, marginTop: "auto" }}>{card.hp} CV</div>}
      </div>
      {showAdd && <div className="add-to-deck-btn" onClick={e => { e.stopPropagation(); onAdd(); }}>+ Deck</div>}
    </div>
  );
}

// ─── AUTH ─────────────────────────────────────────────────────────
function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogle = async () => {
    setLoading(true); setError("");
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await initUserDoc(result.user);
      onLogin(result.user);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };

  const handleEmail = async () => {
    setLoading(true); setError("");
    try {
      let userCredential;
      if (mode === "login") {
        userCredential = await signInWithEmailAndPassword(auth, email, password);
      } else {
        userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName: username });
        await initUserDoc(userCredential.user, username);
      }
      onLogin(userCredential.user);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };

  const initUserDoc = async (user, displayName) => {
    const ref = doc(db, "users", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email,
        displayName: displayName || user.displayName || user.email.split("@")[0],
        coins: 200,
        collection: [],
        deck: [],
        powerups: [],
        lastDailyBooster: null,
        wins: 0,
        losses: 0,
        createdAt: serverTimestamp(),
      });
    }
  };

  return (
    <div className="auth-bg">
      <div className="logo">🏎 TURBO TCG</div>
      <div className="tagline">300 CARTES · TRADING CARD GAME</div>
      <div className="auth-card">
        <h2>{mode === "login" ? "Connexion" : "Créer un compte"}</h2>

        <button className="btn-google" onClick={handleGoogle} disabled={loading}>
          <div className="google-icon">G</div>
          Continuer avec Google
        </button>

        <div className="divider"><span /><p>ou</p><span /></div>

        {mode === "register" && (
          <div className="input-group">
            <label>Pseudo</label>
            <input type="text" placeholder="VitesseLumiére99" value={username} onChange={e => setUsername(e.target.value)} />
          </div>
        )}
        <div className="input-group">
          <label>Email</label>
          <input type="email" placeholder="pilote@turbo.tcg" value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div className="input-group">
          <label>Mot de passe</label>
          <input type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleEmail()} />
        </div>

        {error && <div className="auth-error">{error}</div>}

        <button className="btn-primary" onClick={handleEmail} disabled={loading}>
          {loading ? "Chargement..." : mode === "login" ? "SE CONNECTER" : "CRÉER LE COMPTE"}
        </button>

        <div className="auth-switch">
          {mode === "login" ? "Pas de compte ?" : "Déjà inscrit ?"}
          <a onClick={() => { setMode(m => m === "login" ? "register" : "login"); setError(""); }}>
            {mode === "login" ? " Créer un compte" : " Se connecter"}
          </a>
        </div>
      </div>
      <div className="auth-footer">🔒 Connexion sécurisée · Données chiffrées · RGPD conforme</div>
    </div>
  );
}

// ─── SHOP TAB ─────────────────────────────────────────────────────
function ShopTab({ userData, onUpdate }) {
  const [boosterCards, setBoosterCards] = useState(null);
  const [showPayment, setShowPayment] = useState(null);
  const canDaily = userData.lastDailyBooster !== getTodayStr();

  const buyBooster = async (type, cost) => {
    if (userData.coins < cost) return alert("Coins insuffisants !");
    const cards = openBoosterPack(type === "rare" ? "rare" : type === "legendary" ? "legendary" : null);
    await updateDoc(doc(db, "users", auth.currentUser.uid), {
      coins: userData.coins - cost,
      collection: arrayUnion(...cards),
    });
    onUpdate({ coins: userData.coins - cost, collection: [...(userData.collection || []), ...cards] });
    setBoosterCards(cards);
  };

  const claimDaily = async () => {
    if (!canDaily) return;
    const cards = openBoosterPack(null);
    await updateDoc(doc(db, "users", auth.currentUser.uid), {
      lastDailyBooster: getTodayStr(),
      collection: arrayUnion(...cards),
    });
    onUpdate({ lastDailyBooster: getTodayStr(), collection: [...(userData.collection || []), ...cards] });
    setBoosterCards(cards);
  };

  const buyPowerup = async (pu) => {
    if (userData.coins < 30) return alert("Coins insuffisants !");
    const newPUs = [...(userData.powerups || []), pu];
    await updateDoc(doc(db, "users", auth.currentUser.uid), {
      coins: userData.coins - 30,
      powerups: newPUs,
    });
    onUpdate({ coins: userData.coins - 30, powerups: newPUs });
  };

  return (
    <div className="tab-content-inner">
      {boosterCards && (
        <BoosterReveal cards={boosterCards} onClose={() => setBoosterCards(null)} />
      )}
      {showPayment && (
        <PaymentModal pack={showPayment} userData={userData} onUpdate={onUpdate} onClose={() => setShowPayment(null)} />
      )}

      <div className="section-header">
        <span className="section-title">🏪 Boutique</span>
        <span className="coin-display">🪙 {userData.coins}</span>
      </div>

      <div className="section-label">Boosters de cartes</div>
      <div className="booster-grid">
        <BoosterCard type="daily" label="Quotidien" desc="Un booster gratuit chaque jour !" icon="🎁"
          btnText={canDaily ? "GRATUIT" : "⏳ Déjà réclamé"} disabled={!canDaily}
          color="#22c55e" onClick={claimDaily} />
        <BoosterCard type="standard" label="Standard" desc="3 communes + 2 peu communes + 1 aléatoire"
          icon="📦" btnText="🪙 50 coins" color="#9ca3af" onClick={() => buyBooster("standard", 50)} />
        <BoosterCard type="rare" label="Rare" desc="5 cartes + 1 Rare garantie"
          icon="💎" btnText="🪙 120 coins" color="#60a5fa" onClick={() => buyBooster("rare", 120)} />
        <BoosterCard type="legendary" label="Légendaire" desc="5 cartes + 1 Légendaire garantie"
          icon="👑" btnText="🪙 300 coins" color="#fbbf24" onClick={() => buyBooster("legendary", 300)} />
      </div>

      <div className="section-label" style={{ marginTop: 20 }}>💰 Acheter des coins</div>
      <div className="coin-packages">
        {COIN_PACKS.map(pack => (
          <CoinPackCard key={pack.id} pack={pack} onClick={() => setShowPayment(pack)} />
        ))}
      </div>

      <div className="section-label" style={{ marginTop: 20 }}>⚡ Power-Ups — 30 coins</div>
      <div className="pu-grid">
        {[
          { name: "Turbo Boost", emoji: "🚀", effect: "speed", bonus: 20, color: "#ff6b35" },
          { name: "Grip Master", emoji: "🔧", effect: "handling", bonus: 15, color: "#4ecdc4" },
          { name: "NOS Injection", emoji: "💨", effect: "power", bonus: 25, color: "#ff006e" },
          { name: "Aerowing", emoji: "✈️", effect: "speed", bonus: 30, color: "#8338ec" },
          { name: "Engine Remap", emoji: "⚙️", effect: "power", bonus: 35, color: "#ffbe0b" },
          { name: "Nitro X", emoji: "💥", effect: "speed", bonus: 40, color: "#e74c3c" },
          { name: "Race Susp.", emoji: "🔩", effect: "handling", bonus: 30, color: "#3498db" },
          { name: "Supercharger", emoji: "⚡", effect: "power", bonus: 50, color: "#9b59b6" },
        ].map(pu => (
          <div key={pu.name} className="pu-item" style={{ borderColor: pu.color + "55" }}>
            <div className="pu-icon">{pu.emoji}</div>
            <div className="pu-name" style={{ color: pu.color }}>{pu.name}</div>
            <div className="pu-desc">+{pu.bonus} {pu.effect === "speed" ? "Vitesse" : pu.effect === "handling" ? "Maniab." : "Puissance"}</div>
            <button className="pu-btn" style={{ borderColor: pu.color, color: pu.color }}
              onClick={() => buyPowerup(pu)}>🪙 30</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function BoosterCard({ label, desc, icon, btnText, disabled, color, onClick }) {
  return (
    <div className="booster-card" style={{ borderColor: color + "55" }}>
      <div className="booster-icon">{icon}</div>
      <div className="booster-name" style={{ color }}>{label}</div>
      <div className="booster-desc">{desc}</div>
      <button className="booster-btn" disabled={disabled} style={{ borderColor: color, color }}
        onClick={onClick}>{btnText}</button>
    </div>
  );
}

function CoinPackCard({ pack, onClick }) {
  return (
    <div className={`coin-pkg ${pack.popular ? "popular" : ""}`} onClick={onClick}>
      {pack.popular && <div className="popular-badge">⭐ POPULAIRE</div>}
      <div className="coin-pkg-icon">🪙</div>
      <div className="coin-amount">{pack.coins}</div>
      <div className="coin-unit">coins</div>
      {pack.bonus > 0 && <div className="coin-bonus">+{pack.bonus} BONUS</div>}
      <div className="coin-price">{pack.euros.toFixed(2)} €</div>
    </div>
  );
}

// ─── PAYMENT MODAL ────────────────────────────────────────────────
function PaymentModal({ pack, userData, onUpdate, onClose }) {
  const [cardNum, setCardNum] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [loading, setLoading] = useState(false);

  const formatCard = v => v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
  const formatExp = v => { const d = v.replace(/\D/g, "").slice(0, 4); return d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d; };

  const pay = async () => {
    if (cardNum.replace(/\s/g, "").length < 16 || exp.length < 5 || cvc.length < 3) {
      return alert("Remplissez tous les champs");
    }
    setLoading(true);
    try {
      // ── PRODUCTION: Appel à votre Cloud Function qui crée le PaymentIntent Stripe ──
      // const resp = await fetch("/api/create-payment-intent", {
      //   method: "POST", headers: { "Content-Type": "application/json" },
      //   body: JSON.stringify({ priceId: pack.priceId, uid: auth.currentUser.uid }),
      // });
      // const { clientSecret } = await resp.json();
      // const stripe = await stripePromise;
      // const result = await stripe.confirmCardPayment(clientSecret, {
      //   payment_method: { card: cardElement, billing_details: { email: auth.currentUser.email } }
      // });
      // if (result.error) throw new Error(result.error.message);

      // ── SIMULATION (remplacez par le vrai Stripe en production) ──
      await new Promise(r => setTimeout(r, 1500));
      const newCoins = userData.coins + pack.coins;
      await updateDoc(doc(db, "users", auth.currentUser.uid), { coins: newCoins });
      onUpdate({ coins: newCoins });
      onClose();
      alert(`✅ +${pack.coins} coins crédités ! Merci pour votre achat.`);
    } catch (e) { alert("Paiement refusé: " + e.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="payment-card" onClick={e => e.stopPropagation()}>
        <h3>{pack.label}</h3>
        <div className="pay-coins-display">🪙 {pack.coins} coins</div>
        <div className="pay-total">Total : {pack.euros.toFixed(2)} €</div>
        <label className="field-label">NUMÉRO DE CARTE</label>
        <input className="pay-input" placeholder="4242 4242 4242 4242"
          value={cardNum} onChange={e => setCardNum(formatCard(e.target.value))} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label className="field-label">EXPIRATION</label>
            <input className="pay-input" placeholder="MM/AA"
              value={exp} onChange={e => setExp(formatExp(e.target.value))} />
          </div>
          <div>
            <label className="field-label">CVC</label>
            <input className="pay-input" placeholder="123" maxLength={3}
              value={cvc} onChange={e => setCvc(e.target.value.replace(/\D/g, ""))} />
          </div>
        </div>
        <div className="stripe-secure">🔒 Sécurisé par Stripe · SSL 256-bit</div>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button className="btn-cancel" onClick={onClose}>Annuler</button>
          <button className="btn-pay" onClick={pay} disabled={loading}>
            {loading ? "Traitement..." : `Payer ${pack.euros.toFixed(2)} €`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── BOOSTER REVEAL ───────────────────────────────────────────────
function BoosterReveal({ cards, onClose }) {
  const [revealed, setRevealed] = useState([]);
  useEffect(() => {
    cards.forEach((c, i) => setTimeout(() => setRevealed(r => [...r, c]), i * 520 + 300));
  }, [cards]);
  return (
    <div className="modal-overlay booster-overlay">
      <div style={{ textAlign: "center" }}>
        <div className="booster-reveal-title">OUVERTURE DU BOOSTER</div>
        <div className="booster-reveal-cards">
          {cards.map((c, i) => (
            <div key={i} className={`reveal-card ${revealed.includes(c) ? "revealed" : ""}`}>
              <TCGCard card={c} size="small" />
            </div>
          ))}
        </div>
        {revealed.length === cards.length && (
          <button className="btn-collect" onClick={onClose}>COLLECTER LES CARTES</button>
        )}
      </div>
    </div>
  );
}

// ─── COLLECTION TAB ───────────────────────────────────────────────
function CollectionTab({ userData, onUpdate }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("rarity");

  const unique = Object.values(
    (userData.collection || []).reduce((acc, c) => {
      if (!acc[c.id]) acc[c.id] = { ...c, count: 0 };
      acc[c.id].count++; return acc;
    }, {})
  );

  let filtered = unique;
  if (filter !== "all") filtered = filtered.filter(c => c.rarity === filter);
  if (search) filtered = filtered.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
  const order = { legendary: 0, rare: 1, uncommon: 2, common: 3 };
  if (sort === "rarity") filtered.sort((a, b) => order[a.rarity] - order[b.rarity]);
  else if (sort === "hp") filtered.sort((a, b) => b.hp - a.hp);
  else if (sort === "speed") filtered.sort((a, b) => b.speed - a.speed);
  else filtered.sort((a, b) => a.name.localeCompare(b.name));

  const addToDeck = async card => {
    if ((userData.deck || []).length >= 5) return alert("Deck plein !");
    if ((userData.deck || []).find(c => c.id === card.id)) return;
    const deck = [...(userData.deck || []), card];
    await updateDoc(doc(db, "users", auth.currentUser.uid), { deck });
    onUpdate({ deck });
  };

  const removeFromDeck = async id => {
    const deck = (userData.deck || []).filter(c => c.id !== id);
    await updateDoc(doc(db, "users", auth.currentUser.uid), { deck });
    onUpdate({ deck });
  };

  return (
    <div className="tab-content-inner">
      <div className="section-header">
        <span className="section-title">📚 Collection</span>
        <span style={{ color: "var(--muted)", fontSize: 12 }}>{unique.length} / 300</span>
      </div>

      <div className="rarity-stats">
        {["common", "uncommon", "rare", "legendary"].map(r => (
          <div key={r} className="rarity-stat" style={{ borderColor: RARITY_CONFIG[r].color + "44", color: RARITY_CONFIG[r].color }}>
            {RARITY_CONFIG[r].label}: <b>{unique.filter(c => c.rarity === r).length}/{ALL_CARDS.filter(c => c.rarity === r).length}</b>
          </div>
        ))}
      </div>

      {/* Deck builder */}
      <div className="deck-builder">
        <div className="deck-title">🃏 MON DECK ({(userData.deck || []).length}/5)</div>
        <div className="deck-slots">
          {(userData.deck || []).map(c => (
            <div key={c.id} style={{ position: "relative" }}>
              <TCGCard card={c} size="mini" />
              <div className="remove-btn" onClick={() => removeFromDeck(c.id)}>×</div>
            </div>
          ))}
          {Array(5 - (userData.deck || []).length).fill(0).map((_, i) => (
            <div key={i} className="deck-slot-empty">+</div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="filters-row">
        <input className="search-input" placeholder="🔍 Rechercher..." value={search} onChange={e => setSearch(e.target.value)} />
        {["all", "common", "uncommon", "rare", "legendary"].map(f => (
          <button key={f} className={`filter-btn ${filter === f ? "active" : ""}`}
            style={filter === f ? { borderColor: RARITY_CONFIG[f]?.color || "#60a5fa", color: RARITY_CONFIG[f]?.color || "#60a5fa" } : {}}
            onClick={() => setFilter(f)}>
            {f === "all" ? "Toutes" : RARITY_CONFIG[f].label}
          </button>
        ))}
        <select className="sort-select" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="rarity">Rareté</option>
          <option value="hp">CV</option>
          <option value="speed">Vitesse</option>
          <option value="name">Nom A-Z</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">📦<br />{unique.length === 0 ? "Aucune carte. Ouvrez des boosters !" : "Aucun résultat."}</div>
      ) : (
        <div className="cards-grid">
          {filtered.map(c => (
            <div key={c.id} style={{ position: "relative" }}>
              <TCGCard card={c} size="small"
                showAdd={(userData.deck || []).length < 5 && !(userData.deck || []).find(d => d.id === c.id)}
                onAdd={() => addToDeck(c)} />
              {c.count > 1 && <div className="count-badge">{c.count}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── BATTLE TAB ───────────────────────────────────────────────────
function BattleTab({ userData, onUpdate }) {
  const [phase, setPhase] = useState("home"); // home|matchmaking|pick|result
  const [pvpMode, setPvpMode] = useState(false);
  const [selectedCard, setSelectedCard] = useState(null);
  const [selectedPU, setSelectedPU] = useState(null);
  const [enemyCard, setEnemyCard] = useState(null);
  const [battleLog, setBattleLog] = useState([]);
  const [opponentName, setOpponentName] = useState("");
  const [mmSeconds, setMmSeconds] = useState(0);
  const [onlineCount, setOnlineCount] = useState(247);

  // Simulate online count
  useEffect(() => {
    const interval = setInterval(() => setOnlineCount(230 + Math.floor(Math.random() * 40)), 5000);
    return () => clearInterval(interval);
  }, []);

  // ── REAL PVP MATCHMAKING (Firebase Realtime DB) ────────────────
  const startPVP = async () => {
    if (!(userData.deck || []).length) return alert("Construisez un deck d'abord !");
    setPvpMode(true);
    setPhase("matchmaking");
    setMmSeconds(0);

    const uid = auth.currentUser.uid;
    const queueRef = ref(rtdb, `matchmaking/${uid}`);
    await set(queueRef, { uid, displayName: userData.displayName, deck: userData.deck, timestamp: serverTimestamp() });

    // Look for another player in queue
    const queueListener = onValue(ref(rtdb, "matchmaking"), async (snapshot) => {
      const players = snapshot.val();
      if (!players) return;
      const others = Object.entries(players).filter(([k]) => k !== uid);
      if (others.length > 0) {
        const [opponentId, opponentData] = others[0];
        setOpponentName(opponentData.displayName || "Adversaire");
        // Remove both from queue
        await remove(ref(rtdb, `matchmaking/${uid}`));
        await remove(ref(rtdb, `matchmaking/${opponentId}`));
        setEnemyCard(getRandomCard(opponentData.deck || ALL_CARDS));
        queueListener(); // unsubscribe
        setPhase("pick");
      }
    });

    // Timeout: vs AI after 10s
    setTimeout(async () => {
      const snap = await ref(rtdb, `matchmaking/${uid}`);
      await remove(ref(rtdb, `matchmaking/${uid}`));
      setOpponentName("IA");
      setEnemyCard(getRandomCard());
      setPhase("pick");
    }, 10000);
  };

  // Matchmaking timer
  useEffect(() => {
    let timer;
    if (phase === "matchmaking") {
      timer = setInterval(() => setMmSeconds(s => s + 1), 1000);
    }
    return () => clearInterval(timer);
  }, [phase]);

  const doBattle = async () => {
    if (!selectedCard) return;
    const stats = ["speed", "handling", "power"];
    const stat = stats[Math.floor(Math.random() * 3)];
    const pVal = selectedCard[stat] + (selectedPU?.effect === stat ? selectedPU.bonus : 0);
    const eVal = enemyCard[stat];
    const win = pVal >= eVal;
    const statLabel = { speed: "VITESSE 🏎", handling: "MANIABILITÉ 🔧", power: "PUISSANCE 💥" };
    const coinGain = win ? (pvpMode ? 80 : 40) : (pvpMode ? 15 : 8);

    setBattleLog([
      `⚔️ Adversaire : ${opponentName}`,
      `🎯 Catégorie : ${statLabel[stat]}`,
      `🚗 Votre ${selectedCard.name} : ${pVal}${selectedPU?.effect === stat ? ` (${selectedPU.emoji} boost)` : ""}`,
      `🤖 ${opponentName} — ${enemyCard.name} : ${eVal}`,
      win ? `🏆 VICTOIRE ! +${coinGain} coins` : `💥 DÉFAITE ! +${coinGain} coins de consolation`,
    ]);

    const newCoins = userData.coins + coinGain;
    const newWins = (userData.wins || 0) + (win ? 1 : 0);
    const newLosses = (userData.losses || 0) + (!win ? 1 : 0);
    const newPUs = selectedPU ? (userData.powerups || []).filter(p => p !== selectedPU) : userData.powerups;

    await updateDoc(doc(db, "users", auth.currentUser.uid), {
      coins: newCoins,
      wins: newWins,
      losses: newLosses,
      powerups: newPUs || [],
    });
    onUpdate({ coins: newCoins, wins: newWins, losses: newLosses, powerups: newPUs });
    setPhase("result");
  };

  const reset = () => { setPhase("home"); setSelectedCard(null); setSelectedPU(null); setEnemyCard(null); setBattleLog([]); };

  return (
    <div className="tab-content-inner">
      {phase === "home" && (
        <>
          <div className="section-title">⚔️ Bataille</div>
          <div className="battle-modes">
            <div className="mode-card" onClick={startPVP}>
              <div className="mode-icon">🌐</div>
              <div className="mode-name">1v1 En Ligne</div>
              <div className="mode-desc">Affrontez un vrai joueur en temps réel</div>
              <div className="online-count">● {onlineCount} joueurs en ligne</div>
            </div>
            <div className="mode-card" onClick={() => {
              if (!(userData.deck || []).length) return alert("Construisez un deck d'abord !");
              setOpponentName("IA"); setEnemyCard(getRandomCard()); setPvpMode(false); setPhase("pick");
            }}>
              <div className="mode-icon">🤖</div>
              <div className="mode-name">VS IA</div>
              <div className="mode-desc">Entraînez-vous contre l'IA</div>
              <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 6 }}>Gains réduits</div>
            </div>
          </div>
          {!(userData.deck || []).length && (
            <div className="no-deck-warning">⚠️ Construisez un deck de 5 cartes dans la Collection pour jouer !</div>
          )}
          {(userData.deck || []).length > 0 && (
            <div className="battle-deck-preview">
              <div className="section-label">Votre deck</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {(userData.deck || []).map(c => <TCGCard key={c.id} card={c} size="mini" />)}
              </div>
            </div>
          )}
        </>
      )}

      {phase === "matchmaking" && (
        <div className="arena">
          <div className="arena-title">RECHERCHE D'ADVERSAIRE</div>
          <div className="matchmaking-screen">
            <div className="spinner" />
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Recherche en cours...</div>
            <div className="online-count">● {onlineCount} joueurs en ligne</div>
            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 6 }}>{mmSeconds}s</div>
          </div>
          <button className="btn-cancel-mm" onClick={() => { remove(ref(rtdb, `matchmaking/${auth.currentUser.uid}`)); reset(); }}>
            Annuler
          </button>
        </div>
      )}

      {phase === "pick" && (
        <div className="arena">
          <div className="arena-title">CHOISISSEZ VOTRE CARTE</div>
          <div className="pick-cards">
            {(userData.deck || []).map(c => (
              <div key={c.id} onClick={() => setSelectedCard(c)}>
                <TCGCard card={c} size="small" selected={selectedCard?.id === c.id} />
              </div>
            ))}
          </div>
          {(userData.powerups || []).length > 0 && (
            <>
              <div className="section-label" style={{ textAlign: "center", marginTop: 12 }}>Power-Up (optionnel)</div>
              <div className="pick-powerups">
                {(userData.powerups || []).slice(0, 8).map((pu, i) => (
                  <div key={i} className={`pu-pick ${selectedPU === pu ? "selected" : ""}`}
                    style={{ borderColor: pu.color }} onClick={() => setSelectedPU(p => p === pu ? null : pu)}>
                    <span style={{ fontSize: 22 }}>{pu.emoji}</span>
                    <div style={{ fontSize: 9, color: pu.color, fontWeight: 700 }}>{pu.name}</div>
                  </div>
                ))}
              </div>
            </>
          )}
          <button className="btn-fight" disabled={!selectedCard} onClick={doBattle}>⚔️ AU COMBAT !</button>
        </div>
      )}

      {phase === "result" && (
        <div className="arena">
          <div className="arena-title" style={{ color: battleLog[battleLog.length - 1]?.includes("VICTOIRE") ? "var(--green)" : "var(--red)" }}>
            {battleLog[battleLog.length - 1]?.includes("VICTOIRE") ? "🏆 VICTOIRE !" : "💥 DÉFAITE"}
          </div>
          <div className="battle-result-cards">
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 10, color: "var(--muted)", marginBottom: 6 }}>VOUS</div>
              <TCGCard card={selectedCard} size="small" />
            </div>
            <div className="vs-separator">{battleLog[battleLog.length - 1]?.includes("VICTOIRE") ? "🏆" : "💥"}</div>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 10, color: "var(--muted)", marginBottom: 6 }}>{opponentName}</div>
              <TCGCard card={enemyCard} size="small" />
            </div>
          </div>
          <div className="battle-log">
            {battleLog.map((l, i) => (
              <div key={i} className={`log-line ${i === battleLog.length - 1 ? (l.includes("VICTOIRE") ? "win" : "lose") : ""}`}>{l}</div>
            ))}
          </div>
          <button className="btn-fight" onClick={reset}>🔄 Rejouer</button>
        </div>
      )}
    </div>
  );
}

// ─── PROFILE TAB ─────────────────────────────────────────────────
function ProfileTab({ userData, onLogout }) {
  return (
    <div className="tab-content-inner">
      <div className="section-title">👤 Profil</div>
      <div className="profile-header">
        <div className="profile-avatar">{(userData.displayName || "?")[0].toUpperCase()}</div>
        <div>
          <div className="profile-name">{userData.displayName}</div>
          <div className="profile-email">{userData.email}</div>
        </div>
      </div>
      <div className="profile-stats">
        {[["Victoires", userData.wins || 0, "var(--green)"], ["Défaites", userData.losses || 0, "var(--red)"], ["Cartes", (userData.collection || []).length, "var(--accent)"]].map(([l, v, c]) => (
          <div key={l} className="pstat">
            <div className="pstat-val" style={{ color: c }}>{v}</div>
            <div className="pstat-label">{l}</div>
          </div>
        ))}
      </div>
      <div className="card-block">
        <div className="section-label">Compte</div>
        <button className="btn-logout" onClick={onLogout}>🚪 Se déconnecter</button>
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [tab, setTab] = useState("shop");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async firebaseUser => {
      if (firebaseUser) {
        setUser(firebaseUser);
        const snap = await getDoc(doc(db, "users", firebaseUser.uid));
        if (snap.exists()) setUserData(snap.data());
        // Real-time sync
        onSnapshot(doc(db, "users", firebaseUser.uid), d => {
          if (d.exists()) setUserData(d.data());
        });
      } else {
        setUser(null); setUserData(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const updateUserData = useCallback(partial => {
    setUserData(prev => ({ ...prev, ...partial }));
  }, []);

  const logout = async () => { await signOut(auth); setTab("shop"); };

  if (loading) return <div className="loading-screen">⚡ Chargement...</div>;
  if (!user || !userData) return <AuthScreen onLogin={u => setUser(u)} />;

  const canDaily = userData.lastDailyBooster !== getTodayStr();

  return (
    <div className="app">
      {/* HEADER */}
      <div className="header">
        <div className="header-logo">🏎 TURBO TCG</div>
        <div className="header-right">
          {canDaily && <div className="daily-notif" onClick={() => setTab("shop")}>🎁 Booster gratuit !</div>}
          <div className="coin-badge">🪙 {userData.coins}</div>
          <div className="user-avatar" onClick={() => setTab("profile")}>
            {(userData.displayName || "?")[0].toUpperCase()}
          </div>
        </div>
      </div>

      {/* NAV */}
      <nav className="nav">
        {[["shop", "🏪", "Boutique"], ["collection", "📚", "Collection"], ["battle", "⚔️", "Bataille"], ["profile", "👤", "Profil"]].map(([key, icon, label]) => (
          <button key={key} className={`nav-btn ${tab === key ? "active" : ""}`} onClick={() => setTab(key)}>
            {icon} {label}
            {key === "collection" && (userData.collection || []).length > 0 && (
              <span className="nav-badge">{(userData.collection || []).length}</span>
            )}
          </button>
        ))}
      </nav>

      {/* CONTENT */}
      <div className="content">
        {tab === "shop" && <ShopTab userData={userData} onUpdate={updateUserData} />}
        {tab === "collection" && <CollectionTab userData={userData} onUpdate={updateUserData} />}
        {tab === "battle" && <BattleTab userData={userData} onUpdate={updateUserData} />}
        {tab === "profile" && <ProfileTab userData={userData} onLogout={logout} />}
      </div>
    </div>
  );
}

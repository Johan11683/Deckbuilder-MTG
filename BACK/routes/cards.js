// routes/cards.js
import express from "express";
const router = express.Router();

const SF = "https://api.scryfall.com";

// Mots-clés qu'on veut détecter dans oracle_text (en minuscules)
const KEYWORDS = [
  "flying","vigilance","menace","trample","haste","lifelink","deathtouch","reach",
  "first strike","double strike","hexproof","ward","indestructible","prowess",
  "protection","connive","vigilance","menace","affinity","fabricate","equip"
];

const normalize = (c) => ({
  scryfallId: c.id,
  name: c.name,
  manaCost: c.mana_cost || "",
  typeLine: c.type_line || "",
  oracleText: c.oracle_text || "",
  power: c.power || "",
  toughness: c.toughness || "",
  cmc: Number.isFinite(Number(c.cmc)) ? Number(c.cmc) : 0,
  imageUrl:
    c.image_uris?.normal ||
    c.image_uris?.png ||
    c.card_faces?.[0]?.image_uris?.normal ||
    c.card_faces?.[0]?.image_uris?.png ||
    null,
  set: c.set,
  collectorNumber: c.collector_number,
});

const extractKeywords = (oracle = "") => {
  const t = oracle.toLowerCase();
  const found = [];
  for (const kw of KEYWORDS) {
    if (t.includes(kw)) found.push(kw);
  }
  return Array.from(new Set(found));
};

/* ---------------- Autocomplete ---------------- */
// tokens en priorité si ?tokens=1|true
// supporte un filtre mot-clé via ?kw=vigilance
router.get("/autocomplete", async (req, res) => {
  try {
    const { q = "", tokens, kw = "" } = req.query;
    const query = q.trim();
    const wantTokens = tokens === "1" || tokens === "true";
    const kwFilter = String(kw).trim().toLowerCase();
    if (!query) return res.json([]);

    const autoUrl = `${SF}/cards/autocomplete?q=${encodeURIComponent(query)}${
      wantTokens ? "&include_extras=true" : ""
    }`;

    // Mode sans tokens -> simple autocomplete
    if (!wantTokens) {
      const r = await fetch(autoUrl);
      if (!r.ok) return res.json([]);
      const j = await r.json();
      return res.json(Array.isArray(j.data) ? j.data.slice(0, 5) : []);
    }

    // Mode tokens -> merge AUTOCOMPLETE + SEARCH is:token <query>
    const tokenQ = `is:token ${query.toLowerCase()}`;
    const tokenUrl = `${SF}/cards/search?q=${encodeURIComponent(tokenQ)}&include_extras=true`;

    const [autoRes, tokenRes] = await Promise.allSettled([fetch(autoUrl), fetch(tokenUrl)]);
    const autoData =
      autoRes.status === "fulfilled" && autoRes.value.ok
        ? (await autoRes.value.json()).data || []
        : [];
    const tokenData =
      tokenRes.status === "fulfilled" && tokenRes.value.ok
        ? (await tokenRes.value.json()).data || []
        : [];

    // Construire des suggestions enrichies pour les tokens : "Name // kw1, kw2"
    const tokenSuggestions = tokenData.map((c) => {
      const kws = extractKeywords(c.oracle_text);
      const label = kws.length ? `${c.name} // ${kws.join(", ")}` : `${c.name} // —`;
      return { label, name: c.name, kws };
    });

    // Si filtre kw demandé, on priorise ce qui contient la kw
    tokenSuggestions.sort((a, b) => {
      const aHit = kwFilter && a.kws.some((k) => k.includes(kwFilter)) ? 1 : 0;
      const bHit = kwFilter && b.kws.some((k) => k.includes(kwFilter)) ? 1 : 0;
      return bHit - aHit; // hits d'abord
    });

    // Autocomplete classique (noms bruts)
    const autoNames = Array.from(new Set(autoData.map((n) => String(n))));

    // Fusion : tokens enrichis d'abord (labels), puis noms autocomplete (simples), sans doublon visuel
    const merged = [];
    const seen = new Set();

    for (const t of tokenSuggestions) {
      const key = t.label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(t.label);
      }
    }
    for (const n of autoNames) {
      const key = n.toLowerCase();
      // éviter d'ajouter un doublon exact d'un label token "Name // ..."
      if (!seen.has(key) && !seen.has((n + " // —").toLowerCase())) {
        seen.add(key);
        merged.push(n);
      }
    }

    // Si aucun token n'est revenu, injecter la forme "Query" pour guider l'utilisateur
    if (tokenSuggestions.length === 0 && !seen.has(query.toLowerCase())) {
      const cap = query.charAt(0).toUpperCase() + query.slice(1).toLowerCase();
      merged.unshift(cap);
    }

    return res.json(merged.slice(0, 10));
  } catch (err) {
    console.error("Erreur autocomplete:", err);
    return res.status(500).json({ message: "Erreur serveur Scryfall" });
  }
});

/* ---------------- Named ---------------- */
// Détails d'une carte — fallback tokens si ?tokens=1|true
// supporte ?kw=vigilance pour choisir la bonne version
router.get("/named", async (req, res) => {
  try {
    const { name = "", tokens, kw = "" } = req.query;
    const qname = name.trim();
    const wantTokens = tokens === "1" || tokens === "true";
    const kwFilter = String(kw).trim().toLowerCase();
    if (!qname) return res.status(400).json({ message: "Paramètre name requis" });

    // 1) Carte classique
    try {
      const r = await fetch(`${SF}/cards/named?fuzzy=${encodeURIComponent(qname)}`);
      if (r.ok) {
        const c = await r.json();
        if (!c.set?.startsWith("t")) return res.json(normalize(c));
      }
    } catch {}

    // 2) Fallback tokens
    if (wantTokens) {
      const q = `is:token ${qname.toLowerCase()}`;
      const url = `${SF}/cards/search?q=${encodeURIComponent(q)}&include_extras=true`;
      const r2 = await fetch(url);
      if (!r2.ok) return res.status(404).json({ message: "Token introuvable" });
      const j = await r2.json();
      if (!j.data?.length) return res.status(404).json({ message: "Token introuvable" });

      // Si kw est précisé, on choisit la version qui le contient
      let pick = j.data[0];
      if (kwFilter) {
        const withKw = j.data.find((c) => (c.oracle_text || "").toLowerCase().includes(kwFilter));
        if (withKw) pick = withKw;
      } else {
        // Heuristique utile pour Construct (Karn)
        const karn = j.data.find((c) => /for each artifact you control/i.test(c.oracle_text || ""));
        if (karn) pick = karn;
      }

      return res.json(normalize(pick));
    }

    return res.status(404).json({ message: "Carte introuvable" });
  } catch (err) {
    console.error("Erreur fetch named:", err);
    return res.status(500).json({ message: "Erreur serveur Scryfall" });
  }
});

export default router;

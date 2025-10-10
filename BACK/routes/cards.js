// routes/cards.js
import express from "express";
const router = express.Router();

const SF = "https://api.scryfall.com";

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

/* ---------------- Autocomplete ---------------- */
// Supporte les tokens via ?tokens=1|true
router.get("/autocomplete", async (req, res) => {
  try {
    const { q = "", tokens } = req.query;
    const query = q.trim();
    const wantTokens = tokens === "1" || tokens === "true";
    if (!query) return res.json([]);

    const autoUrl = `${SF}/cards/autocomplete?q=${encodeURIComponent(query)}${
      wantTokens ? "&include_extras=true" : ""
    }`;

    // Mode sans tokens -> simple autocomplete
    if (!wantTokens) {
      const r = await fetch(autoUrl);
      if (!r.ok) return res.json([]);
      const j = await r.json();
      return res.json(Array.isArray(j.data) ? j.data.slice(0, 10) : []);
    }

    // Mode tokens -> combine AUTOCOMPLETE et SEARCH "is:token"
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

    const tokenNames = tokenData.map((c) => c.name);
    const autoNames = Array.isArray(autoData) ? autoData : [];

    // Fusion sans doublons
    const merged = Array.from(new Set([...tokenNames, ...autoNames])).slice(0, 10);

    return res.json(merged);
  } catch (err) {
    console.error("Erreur autocomplete:", err);
    return res.status(500).json({ message: "Erreur serveur Scryfall" });
  }
});

/* ---------------- Named ---------------- */
// Détails d'une carte — fallback tokens si ?tokens=1|true
router.get("/named", async (req, res) => {
  try {
    const { name = "", tokens } = req.query;
    const qname = name.trim();
    const wantTokens = tokens === "1" || tokens === "true";
    if (!qname) return res.status(400).json({ message: "Paramètre name requis" });

    // 1) Carte classique
    try {
      const r = await fetch(`${SF}/cards/named?fuzzy=${encodeURIComponent(qname)}`);
      if (r.ok) {
        const c = await r.json();
        // Exclut les sets de tokens (commençant par "t")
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

      // Prend le premier token trouvé
      const pick = j.data[0];
      return res.json(normalize(pick));
    }

    return res.status(404).json({ message: "Carte introuvable" });
  } catch (err) {
    console.error("Erreur fetch named:", err);
    return res.status(500).json({ message: "Erreur serveur Scryfall" });
  }
});

export default router;

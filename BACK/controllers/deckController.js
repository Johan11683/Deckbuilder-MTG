// controllers/deckController.js
import Deck from "../models/Deck.js";

/* ===================== Create / Read ===================== */

// 🟢 Créer un deck lié au user
export const createDeck = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Nom du deck requis" });
    }

    const deck = new Deck({
      name: name.trim(),
      user: req.userId, // 🗝️ injecté par authMiddleware
      cards: [],
    });

    await deck.save();
    return res.status(201).json(deck);
  } catch (err) {
    console.error("❌ createDeck:", err);
    return res.status(500).json({ message: "Erreur serveur" });
  }
};

// 🟢 Récupérer les decks de l’utilisateur connecté
export const getDecks = async (req, res) => {
  try {
    const decks = await Deck.find({ user: req.userId }).sort({ updatedAt: -1 });
    return res.json(decks);
  } catch (err) {
    console.error("❌ getDecks:", err);
    return res.status(500).json({ message: "Erreur serveur" });
  }
};

// 🟢 Récupérer un deck précis
export const getDeckById = async (req, res) => {
  try {
    const { id } = req.params;
    const deck = await Deck.findOne({ _id: id, user: req.userId });

    if (!deck) {
      return res.status(404).json({ message: "Deck introuvable ou non autorisé" });
    }

    return res.json(deck);
  } catch (err) {
    console.error("❌ getDeckById:", err);
    return res.status(500).json({ message: "Erreur serveur" });
  }
};

/* ===================== Update / Delete ===================== */

// 🟢 Modifier un deck (rename)
export const updateDeck = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Nom de deck requis" });
    }

    const deck = await Deck.findOneAndUpdate(
      { _id: id, user: req.userId },
      { name: name.trim() },
      { new: true }
    );

    if (!deck) {
      return res.status(404).json({ message: "Deck introuvable ou non autorisé" });
    }

    return res.json(deck);
  } catch (err) {
    console.error("❌ updateDeck:", err);
    return res.status(500).json({ message: "Erreur serveur" });
  }
};

// 🟢 Supprimer un deck
export const deleteDeck = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Deck.findOneAndDelete({ _id: id, user: req.userId });

    if (!deleted) {
      return res.status(404).json({ message: "Deck introuvable ou non autorisé" });
    }

    return res.json({ message: "Deck supprimé avec succès" });
  } catch (err) {
    console.error("❌ deleteDeck:", err);
    return res.status(500).json({ message: "Erreur serveur" });
  }
};

/* ===================== Cards (Add / Remove) ===================== */

// 🟢 Ajouter une carte (déduplique par scryfallId, incrémente count)
export const addCardToDeck = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      scryfallId,
      name,
      imageUrl = "",
      manaCost = "",
      typeLine = "",
      oracleText = "",
      cmc = 0,
      power = "",
      toughness = "",
    } = req.body || {};

    if (!scryfallId || !name) {
      return res.status(400).json({ message: "Nom et ID Scryfall requis" });
    }

    const deck = await Deck.findOne({ _id: id, user: req.userId });
    if (!deck) {
      return res.status(404).json({ message: "Deck introuvable" });
    }


    // 🔑 Dédup par scryfallId (PAS par name — évite de fusionner des tokens différents)
    const index = deck.cards.findIndex((c) => c.scryfallId === scryfallId);

    if (index >= 0) {
      deck.cards[index].count = (deck.cards[index].count || 1) + 1;
    } else {
      deck.cards.push({
        scryfallId,
        name,
        imageUrl,
        manaCost,
        typeLine,
        oracleText,
        cmc: Number.isFinite(Number(cmc)) ? Number(cmc) : 0,
        power,
        toughness,
        count: 1,
        // set,
        // collectorNumber,
      });
    }

    await deck.save();
    return res.json(deck);
  } catch (err) {
    console.error("❌ addCardToDeck:", err);
    return res.status(500).json({ message: "Erreur serveur" });
  }
};

// 🟢 Supprimer une carte (décrément ou suppression)
export const removeCardFromDeck = async (req, res) => {
  try {
    const { id, cardIndex } = req.params;
    const index = Number(cardIndex);

    const deck = await Deck.findOne({ _id: id, user: req.userId });
    if (!deck) {
      return res.status(404).json({ message: "Deck introuvable" });
    }

    if (!Number.isInteger(index) || index < 0 || index >= deck.cards.length) {
      return res.status(400).json({ message: "Index de carte invalide" });
    }

    const card = deck.cards[index];
    const current = card.count || 1;

    if (current > 1) {
      card.count = current - 1;
    } else {
      deck.cards.splice(index, 1);
    }

    await deck.save();
    return res.json(deck);
  } catch (err) {
    console.error("❌ removeCardFromDeck:", err);
    return res.status(500).json({ message: "Erreur serveur" });
  }
};

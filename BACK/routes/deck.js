import express from "express";
import {
  createDeck,
  getDecks,
  getDeckById,
  deleteDeck,
  addCardToDeck,
  removeCardFromDeck,
  updateDeck,
} from "../controllers/deckController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import Deck from "../models/Deck.js";

const router = express.Router();

// Toutes les routes deck sont protégées par JWT
router.post("/", authMiddleware, createDeck);
router.get("/", authMiddleware, getDecks);
router.get("/:id", authMiddleware, getDeckById);
router.patch("/:id", authMiddleware, updateDeck);
router.post("/:id/cards", authMiddleware, addCardToDeck);
router.delete("/:id/cards/:cardIndex", authMiddleware, removeCardFromDeck);
router.delete("/:id", authMiddleware, deleteDeck);

// 👑 Définir une carte comme commandant
router.patch("/:id/cards/:cardIndex/commander", authMiddleware, async (req, res) => {
  try {
    const deck = await Deck.findOne({ _id: req.params.id, user: req.userId });
    if (!deck) return res.status(404).json({ message: "Deck introuvable" });

    const idx = Number(req.params.cardIndex);
    const card = deck.cards[idx];
    if (!card) return res.status(400).json({ message: "Carte introuvable" });

    // ❌ Vérif : seules les créatures légendaires peuvent être commandant
    if (!card.typeLine?.toLowerCase().includes("legendary")) {
      return res.status(400).json({ message: "Seules les créatures légendaires peuvent être commandant" });
    }

    // ✅ Désactive tout autre commandant, puis définit celui-ci
    deck.cards.forEach((c) => (c.isCommander = false));
    card.isCommander = true;

    deck.markModified("cards");
    await deck.save();

    // 🔁 Renvoie la version fraîche de la DB
    const freshDeck = await Deck.findById(deck._id);
    res.json(freshDeck);
  } catch (err) {
    console.error("Erreur PATCH commander:", err);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

export default router;

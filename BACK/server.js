import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import authRoutes from "./routes/auth.js";
import deckRoutes from "./routes/deck.js";
import cardRoutes from "./routes/cards.js";

console.log("🔑 JWT_SECRET chargé :", process.env.JWT_SECRET ? "OK" : "❌ undefined");

const app = express();

// --- CORS (depuis ENV, valeurs séparées par des virgules) ---
const allowed = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map(s => s.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, cb) {
    // autorise Postman/cURL ou SSR sans origin
    if (!origin) return cb(null, true);
    if (allowed.length === 0 || allowed.includes(origin)) return cb(null, true);
    return cb(new Error("Not allowed by CORS: " + origin));
  },
  credentials: true,
}));
app.options("*", cors()); // préflight

app.use(express.json());

// --- Healthcheck pour Render ---
app.get("/health", (_req, res) => res.status(200).json({ ok: true }));

// --- Routes API ---
app.use("/api/auth", authRoutes);
app.use("/api/decks", deckRoutes);
app.use("/api/cards", cardRoutes);

// --- DB ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Connecté à MongoDB Atlas"))
  .catch((err) => console.error("❌ Erreur MongoDB :", err));

// --- Start ---
const PORT = process.env.PORT || 4000; // Render injecte PORT (ex: 10000)
app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));

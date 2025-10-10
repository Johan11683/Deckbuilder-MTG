// server.js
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

// --- CORS ---
// Exemple ENV : "https://deckbuilder-mtg.vercel.app, https://boardgame-frontend.vercel.app, http://localhost:3000"
const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map(o => o.trim())
  .filter(Boolean);

const corsConfig = {
  origin(origin, cb) {
    if (!origin) return cb(null, true); // permet Postman, Render healthcheck, etc.
    if (allowedOrigins.includes(origin)) return cb(null, true);
    console.warn("❌ CORS refusé :", origin);
    return cb(null, false); // on refuse sans planter
  },
  credentials: true,
};

// appliquer CORS + préflight cohérent
app.use(cors(corsConfig));
app.options("*", cors(corsConfig));

app.use(express.json());

// --- Healthcheck Render ---
app.get("/health", (_req, res) => res.status(200).json({ ok: true }));

// --- Routes API ---
app.use("/api/auth", authRoutes);
app.use("/api/decks", deckRoutes);
app.use("/api/cards", cardRoutes);

// --- Connexion MongoDB ---
mongoose
  .connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("✅ Connecté à MongoDB Atlas"))
  .catch(err => console.error("❌ Erreur MongoDB :", err.message));

// --- Lancement Serveur ---
const PORT = process.env.PORT || 4000; // Render injecte PORT dynamiquement
app.listen(PORT, () => console.log(`🚀 Serveur lancé sur le port ${PORT}`));

// server.js
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import authRoutes from "./routes/auth.js";
import deckRoutes from "./routes/deck.js";
import cardRoutes from "./routes/cards.js";

const app = express();

/* ---------------- CORS ---------------- */
const normalize = (o) => (o ? o.toLowerCase().replace(/\/$/, "") : o);

// Lis la var d'env (liste séparée par des virgules). Fallback dev = localhost:3000
const allowedOrigins = (process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",")
  : ["http://localhost:3000"]
)
  .map((s) => normalize(s.trim()))
  .filter(Boolean);

console.log("🌍 Allowed origins:", allowedOrigins);

const corsConfig = {
  origin(origin, cb) {
    const o = normalize(origin);
    // Pas d'origine => requêtes serveur à serveur, Postman, healthcheck, SSR… on autorise.
    if (!o) return cb(null, true);
    if (allowedOrigins.includes(o)) return cb(null, true);
    console.warn("❌ CORS refused:", o);
    return cb(null, false);
  },
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: false, // passe à true seulement si tu utilises des cookies cross-site
};

app.use(cors(corsConfig));
app.options("*", cors(corsConfig));
app.use(express.json());

/* ------------- Healthcheck ------------- */
app.get("/health", (_req, res) => res.status(200).json({ ok: true }));

/* ----------------- API ----------------- */
app.use("/api/auth", authRoutes);
app.use("/api/decks", deckRoutes);
app.use("/api/cards", cardRoutes);

/* --------------- MongoDB --------------- */
mongoose
  .connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("✅ MongoDB connecté"))
  .catch((err) => console.error("❌ MongoDB error:", err.message));

/* ---------------- Start ---------------- */
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`🚀 Server on port ${PORT}`));

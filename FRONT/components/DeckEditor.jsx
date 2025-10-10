"use client";
import { useEffect, useState } from "react";
import styles from "../styles/DeckEditor.module.scss";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

async function fetchJSON(url, init) {
  const res = await fetch(url, { cache: "no-store", ...init });
  if (!res.ok) throw new Error(await res.text().catch(() => `HTTP ${res.status}`));
  return res.json();
}

export default function DeckEditor({ deckId }) {
  const [deck, setDeck] = useState(null);
  const [newCardName, setNewCardName] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [includeTokens, setIncludeTokens] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState("");
  const [previewCard, setPreviewCard] = useState(null);

  // === Charger le deck ===
  useEffect(() => {
    if (!API) return console.error("NEXT_PUBLIC_API_BASE_URL manquante");
    const fetchDeck = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;

        const data = await fetchJSON(`${API}/api/decks/${deckId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setDeck(data);
        setTempName(data.name);
      } catch (err) {
        console.error("Erreur fetch deck:", err);
      }
    };
    fetchDeck();
  }, [deckId]);

  // === Autocomplete ===
  useEffect(() => {
    if (!API) return;
    const fetchSuggestions = async () => {
      if (!newCardName.trim()) return setSuggestions([]);
      try {
        const data = await fetchJSON(
          `${API}/api/cards/autocomplete?q=${encodeURIComponent(newCardName)}${
            includeTokens ? "&tokens=1" : ""
          }`
        );
        setSuggestions(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Erreur autocomplete:", err);
      }
    };
    const timeout = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(timeout);
  }, [newCardName, includeTokens]);

  // === Ajouter une carte ===
  const handleSelectSuggestion = async (cardName) => {
    try {
      const token = localStorage.getItem("token");
      let cardData;

      try {
        cardData = await fetchJSON(
          `${API}/api/cards/named?name=${encodeURIComponent(cardName)}${
            includeTokens ? "&tokens=1" : ""
          }`
        );
      } catch (e) {
        if (!includeTokens) throw e;
        const tribe = cardName.trim().toLowerCase();
        const q = `is:token type:${tribe}`;
        const url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(
          q
        )}&include_extras=true`;
        const sf = await fetchJSON(url);
        const first = (sf.data || [])[0];
        if (!first) throw new Error("Token introuvable");

        cardData = {
          name: first.name,
          scryfallId: first.id,
          imageUrl: first.image_uris?.normal || first.image_uris?.png || "",
          manaCost: "",
          typeLine: first.type_line || "",
          oracleText: first.oracle_text || "",
          cmc: 0,
          power: first.power || "",
          toughness: first.toughness || "",
        };
      }

      const cardPayload = {
        name: cardData.name,
        scryfallId: cardData.scryfallId || "",
        imageUrl: cardData.imageUrl || "",
        manaCost: cardData.manaCost || "",
        typeLine: cardData.typeLine || "",
        oracleText: cardData.oracleText || "",
        cmc: cardData.cmc || 0,
        power: cardData.power || "",
        toughness: cardData.toughness || "",
      };

      const updatedDeck = await fetchJSON(`${API}/api/decks/${deckId}/cards`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(cardPayload),
      });

      setDeck(updatedDeck);
      setNewCardName("");
      setSuggestions([]);
    } catch (err) {
      console.error("Erreur ajout carte:", err);
    }
  };

  // === Supprimer une carte ===
  const handleDeleteCard = async (index) => {
    try {
      const token = localStorage.getItem("token");
      const updatedDeck = await fetchJSON(`${API}/api/decks/${deckId}/cards/${index}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setDeck(updatedDeck);
    } catch (err) {
      console.error("Erreur suppression carte:", err);
    }
  };

  // === Dupliquer une carte ===
  const handleDuplicateCard = async (card) => {
    try {
      const token = localStorage.getItem("token");
      const cardPayload = {
        name: card.name,
        scryfallId: card.scryfallId || "",
        imageUrl: card.imageUrl || "",
        manaCost: card.manaCost || "",
        typeLine: card.typeLine || "",
        oracleText: card.oracleText || "",
        cmc: card.cmc || 0,
      };
      const updatedDeck = await fetchJSON(`${API}/api/decks/${deckId}/cards`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(cardPayload),
      });
      setDeck(updatedDeck);
    } catch (err) {
      console.error("Erreur duplication carte:", err);
    }
  };

  // === Définir un commandant ===
  const handleSetCommander = async (index) => {
    try {
      const token = localStorage.getItem("token");
      const updatedDeck = await fetchJSON(
        `${API}/api/decks/${deckId}/cards/${index}/commander`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setDeck({ ...updatedDeck, cards: [...updatedDeck.cards] });
    } catch (err) {
      console.error("Erreur set commander:", err);
    }
  };

  // === Rename deck ===
  const persistDeck = async (updated) => {
    try {
      const token = localStorage.getItem("token");
      const saved = await fetchJSON(`${API}/api/decks/${deckId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updated),
      });
      setDeck(saved);
    } catch (err) {
      console.error("Erreur persist deck:", err);
    }
  };

  const handleRename = () => {
    if (!tempName.trim() || !deck) return;
    persistDeck({ name: tempName.trim() });
    setIsEditingName(false);
  };

  if (!deck) return <p>Deck introuvable</p>;

  // === Catégorisation ===
  const categories = {
    commander: [],
    legendaryCreatures: [],
    creatures: [],
    lands: [],
    artifacts: [],
    sorceries: [],
    instants: [],
    enchants: [],
    tokens: [],
  };

  deck.cards.forEach((c, i) => {
    const type = c.typeLine?.toLowerCase() || "";
    const isToken = c.scryfallId?.startsWith("custom:") || type.includes("token");
    const isLegendaryCreature = type.includes("legendary") && type.includes("creature");

    if (c.isCommander) categories.commander.push({ ...c, index: i });
    else if (isToken) categories.tokens.push({ ...c, index: i });
    else if (isLegendaryCreature) categories.legendaryCreatures.push({ ...c, index: i });
    else if (type.includes("creature")) categories.creatures.push({ ...c, index: i });
    else if (type.includes("land")) categories.lands.push({ ...c, index: i });
    else if (type.includes("artifact")) categories.artifacts.push({ ...c, index: i });
    else if (type.includes("sorcery")) categories.sorceries.push({ ...c, index: i });
    else if (type.includes("instant")) categories.instants.push({ ...c, index: i });
    else if (type.includes("enchantment")) categories.enchants.push({ ...c, index: i });
  });

  // === Rendu des cartes ===
  const renderCards = (cards, isCommanderSection = false) =>
    cards.map((card) => {
      const isLegendary = card.typeLine?.toLowerCase().includes("legendary");
      return (
        <li key={card.scryfallId || card.index} className={styles.cardItem}>
          <button
            className={styles.deleteBtn}
            onClick={() => handleDeleteCard(card.index)}
            title="Supprimer"
          >
            ❌
          </button>

          <button
            className={styles.duplicateBtn}
            onClick={() => handleDuplicateCard(card)}
            title="Ajouter un exemplaire"
          >
            ➕
          </button>

          {/* 👑 Visible uniquement pour les légendaires (non commandant déjà) */}
          {isLegendary && !card.isCommander && (
            <button
              className={styles.commanderBtn}
              onClick={() => handleSetCommander(card.index)}
              title="Définir comme commandant"
            >
              👑
            </button>
          )}

          <img
            src={card.imageUrl}
            alt={card.name}
            className={styles.cardPreview}
            onClick={() => setPreviewCard(card.imageUrl)}
          />
          {card.name} <span className={styles.count}>x{card.count || 1}</span>
        </li>
      );
    });

  const totalCount = deck.cards.reduce((sum, c) => sum + (c.count || 1), 0);

  return (
    <div className={styles.editor}>
      {/* Header */}
      <div className={styles.headerRow}>
        {isEditingName ? (
          <>
            <input
              type="text"
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              className={styles.inputRename}
            />
            <button onClick={handleRename} className={styles.saveBtn}>✅</button>
            <button onClick={() => setIsEditingName(false)} className={styles.cancelBtn}>❌</button>
          </>
        ) : (
          <>
            <h2>
              {deck.name}{" "}
              <span className={styles.deckCount}>({totalCount}/100)</span>
            </h2>
            <button onClick={() => setIsEditingName(true)} className={styles.editBtn}>
              ✏️
            </button>
          </>
        )}
      </div>

      {/* Commandant */}
      {categories.commander.length > 0 && (
        <>
          <h3>Commander</h3>
          <ul className={styles.cardList}>
            {renderCards(categories.commander, true)}
          </ul>
        </>
      )}

      {/* Formulaire d’ajout */}
      <div className={styles.addForm}>
        <div className={styles.inputWrapper}>
          <input
            type="text"
            value={newCardName}
            onChange={(e) => setNewCardName(e.target.value)}
            placeholder="Card Name"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (suggestions.length > 0) handleSelectSuggestion(suggestions[0]);
              }
            }}
          />
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={includeTokens}
              onChange={(e) => setIncludeTokens(e.target.checked)}
            />
            Inclure les tokens
          </label>

          {suggestions.length > 0 && (
            <ul className={styles.suggestions}>
              {suggestions.map((s, i) => (
                <li
                  key={i}
                  onClick={() => handleSelectSuggestion(s)}
                  className={styles.suggestionItem}
                >
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          onClick={() => {
            if (suggestions.length > 0) handleSelectSuggestion(suggestions[0]);
          }}
          className={styles.addBtn}
        >
          + Add a card
        </button>
      </div>

      {/* Colonnes */}
      <div className={styles.cardColumns}>
        <div className={styles.cardColumn}>
          <h3>Legendary Creatures ({categories.legendaryCreatures.length})</h3>
          <ul className={styles.cardList}>{renderCards(categories.legendaryCreatures)}</ul>
          <h3>Creatures ({categories.creatures.length})</h3>
          <ul className={styles.cardList}>{renderCards(categories.creatures)}</ul>
          <h3>Lands ({categories.lands.length})</h3>
          <ul className={styles.cardList}>{renderCards(categories.lands)}</ul>
          <h3>Artifacts ({categories.artifacts.length})</h3>
          <ul className={styles.cardList}>{renderCards(categories.artifacts)}</ul>
        </div>
        <div className={styles.cardColumn}>
          <h3>Sorceries ({categories.sorceries.length})</h3>
          <ul className={styles.cardList}>{renderCards(categories.sorceries)}</ul>
          <h3>Instants ({categories.instants.length})</h3>
          <ul className={styles.cardList}>{renderCards(categories.instants)}</ul>
          <h3>Enchantments ({categories.enchants.length})</h3>
          <ul className={styles.cardList}>{renderCards(categories.enchants)}</ul>
          <h3>Tokens ({categories.tokens.length})</h3>
          <ul className={styles.cardList}>{renderCards(categories.tokens)}</ul>
        </div>
      </div>

      {/* Mana Curve */}
      <div style={{ width: "100%", height: 250 }}>
        <h3>Mana Curve</h3>
        <ResponsiveContainer>
          <BarChart data={getManaCurveData(deck.cards)}>
            <XAxis dataKey="cmc" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Modale */}
      {previewCard && (
        <div
          className={styles.modalOverlay}
          onClick={() => setPreviewCard(null)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <img src={previewCard} alt="Aperçu carte" />
          </div>
        </div>
      )}
    </div>
  );
}

// === Mana curve ===
const getManaCurveData = (cards) => {
  const counts = {};
  cards.forEach((c) => {
    const cmc = c.cmc || 0;
    const key = cmc >= 7 ? "7+" : cmc;
    counts[key] = (counts[key] || 0) + (c.count || 1);
  });
  return Object.keys(counts)
    .sort((a, b) => (a === "7+" ? 999 : a) - (b === "7+" ? 999 : b))
    .map((key) => ({ cmc: key, count: counts[key] }));
};

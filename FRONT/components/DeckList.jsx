"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "../styles/DeckList.module.scss";

const API = process.env.NEXT_PUBLIC_API_BASE_URL; // ex: https://deckbuiler-mtg.onrender.com

async function fetchJSON(url, init) {
  const res = await fetch(url, { cache: "no-store", ...init });
  if (!res.ok) throw new Error(await res.text().catch(() => `HTTP ${res.status}`));
  return res.json();
}

export default function DeckList() {
  const [decks, setDecks] = useState([]);
  const [newDeckName, setNewDeckName] = useState("");
  const [loading, setLoading] = useState(true);

  // Charger les decks depuis l'API
  useEffect(() => {
    if (!API) {
      console.error("NEXT_PUBLIC_API_BASE_URL manquante");
      return;
    }
    const fetchDecks = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;

        const data = await fetchJSON(`${API}/api/decks`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setDecks(data);
      } catch (err) {
        console.error("Erreur fetch decks:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDecks();
  }, []);

  // Ajouter un deck
  const handleAddDeck = async () => {
    if (!newDeckName.trim()) return;
    try {
      const token = localStorage.getItem("token");
      const createdDeck = await fetchJSON(`${API}/api/decks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newDeckName.trim() }),
      });
      setDecks((prev) => [...prev, createdDeck]);
      setNewDeckName("");
    } catch (err) {
      console.error("Erreur ajout deck:", err);
      alert("Erreur lors de l’ajout du deck");
    }
  };

  // Supprimer un deck
  const handleDeleteDeck = async (id) => {
    try {
      const token = localStorage.getItem("token");
      await fetchJSON(`${API}/api/decks/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setDecks((prev) => prev.filter((deck) => deck._id !== id));
    } catch (err) {
      console.error("Erreur suppression deck:", err);
      alert("Erreur lors de la suppression du deck");
    }
  };

  if (loading) return <p>Chargement des decks...</p>;

  return (
    <div className={styles.wrapper}>
      <div className={styles.addForm}>
        <input
          type="text"
          value={newDeckName}
          onChange={(e) => setNewDeckName(e.target.value)}
          placeholder="Name your deck"
        />
        <button onClick={handleAddDeck}>+ Add a deck</button>
      </div>

      <ul className={styles.list}>
        {decks.map((deck) => (
          <li key={deck._id} className={styles.item}>
            <button
              onClick={() => handleDeleteDeck(deck._id)}
              className={styles.deleteBtn}
              aria-label={`Supprimer ${deck.name}`}
              title={`Supprimer ${deck.name}`}
            >
              ❌
            </button>
            <Link href={`/decks/${deck._id}`} className={styles.link}>
              {deck.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

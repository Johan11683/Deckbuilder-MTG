"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import styles from "../styles/AuthForm.module.scss";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;
if (typeof window !== "undefined") console.log("✅ API =", API);


export default function AuthForm() {
  const router = useRouter();
  const { setIsLoggedIn } = useAuth();
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!API) {
      alert("API non configurée. Définis NEXT_PUBLIC_API_BASE_URL sur Vercel.");
      return;
    }

    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    if (password.length < 8) {
      alert("Le mot de passe doit faire au moins 8 caractères.");
      return;
    }

    setLoading(true);
    try {
      const path = isSignup ? "/api/auth/signup" : "/api/auth/login";
      const res = await fetch(`${API}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        cache: "no-store",
      });

      let data = null;
      try { data = await res.json(); } catch {}

      if (!res.ok) throw new Error(data?.message || `Erreur ${res.status}`);

      if (isSignup) {
        alert("Compte créé, tu peux maintenant te connecter !");
        setIsSignup(false);
        return;
      }

      if (data?.token) localStorage.setItem("token", data.token);
      setIsLoggedIn(true);
      router.push("/decks");
    } catch (err) {
      console.error(err);
      alert(err?.message || "Impossible de joindre le serveur");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <input
          type="email"
          placeholder="Email"
          className={styles.input}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
        <input
          type="password"
          placeholder="Mot de passe (min. 8)"
          className={styles.input}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          autoComplete={isSignup ? "new-password" : "current-password"}
          required
        />
        <button type="submit" className={styles.button} disabled={loading}>
          {loading ? "..." : isSignup ? "Créer un compte" : "Connexion"}
        </button>
      </form>

      <div className={styles.toggle}>
        {isSignup ? (
          <p>
            Déjà un compte ?{" "}
            <button type="button" onClick={() => setIsSignup(false)} className={styles.linkBtn}>
              Se connecter
            </button>
          </p>
        ) : (
          <p>
            Pas encore inscrit ?{" "}
            <button type="button" onClick={() => setIsSignup(true)} className={styles.linkBtn}>
              Créer un compte
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

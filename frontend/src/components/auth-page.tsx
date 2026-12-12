"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Toast } from "./toast";

export function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    api
      .currentUser()
      .then(() => {
        if (!current) return;
        const next = new URLSearchParams(window.location.search).get("next");
        router.replace(
          next?.startsWith("/") && !next.startsWith("//")
            ? next
            : "/workspace",
        );
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "signup") await api.signup(name, email, password);
      else await api.login(email, password);
      // Confirm the browser accepted the session cookie before leaving the auth page.
      await api.currentUser();
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(
        next?.startsWith("/") && !next.startsWith("//") ? next : "/workspace",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "We couldn’t sign you in. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <Link className="marketing-brand" href="/">
          <span className="marketing-logo">
            <i />
            <i />
          </span>
          <span>Typeform</span>
        </Link>
        <div className="auth-visual-copy">
          <span className="story-eyebrow">A MORE HUMAN WAY TO ASK</span>
          <h1>
            Questions that
            <br />
            <em>open doors.</em>
          </h1>
          <div className="auth-visual-form">
            <div>
              <span>
                01 <i>→</i> 04
              </span>
              <b>What would you like to make?</b>
              <small>Type your answer here…</small>
            </div>
            <span className="auth-visual-ok">
              OK <b>↵</b>
            </span>
          </div>
        </div>
        <span className="auth-visual-foot">
          Make room for better conversations.
        </span>
      </section>
      <section className="auth-panel">
        <div className="auth-panel-top">
          <span>
            {mode === "login" ? "New to Typeform?" : "Already have an account?"}
          </span>
          <Link href={mode === "login" ? "/signup" : "/login"}>
            {mode === "login" ? "Sign up" : "Log in"}
          </Link>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <span className="auth-kicker">
            {mode === "login" ? "WELCOME BACK" : "LET’S GET STARTED"}
          </span>
          <h2>
            {mode === "login"
              ? "Log in to your account"
              : "Create your account"}
          </h2>
          <p>
            {mode === "login"
              ? "Pick up where your next great form begins."
              : "A few details and you’ll be ready to create."}
          </p>
          <button
            type="button"
            className="auth-google"
            onClick={() =>
              setNotice(
                "Google sign-in isn’t connected here yet. Continue with your email instead.",
              )
            }
          >
            <b>G</b> Continue with Google
          </button>
          <div className="auth-divider">
            <span />
            or continue with email
            <span />
          </div>
          {mode === "signup" && (
            <label>
              Full name
              <input
                required
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
              />
            </label>
          )}
          <label>
            Email address
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              required
              minLength={8}
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
            />
          </label>
          {mode === "login" && (
            <button
              type="button"
              className="auth-forgot"
              onClick={() =>
                setError("Password reset is not set up in this demo.")
              }
            >
              Forgot password?
            </button>
          )}
          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Log in"
                : "Create account"}
            <span>→</span>
          </button>
          {mode === "login" && (
            <div className="demo-login-tip">
              Demo account: <b>demo@typeform.local</b> · Password:{" "}
              <b>TypeformDemo123!</b>
            </div>
          )}
          <small className="auth-terms">
            Your account is used to create and manage your workspace.
          </small>
        </form>
        <div className="auth-mobile-brand">
          <span className="marketing-logo">
            <i />
            <i />
          </span>{" "}
          Typeform
        </div>
      </section>
      {notice && <Toast message={notice} onClose={() => setNotice("")} />}
    </main>
  );
}

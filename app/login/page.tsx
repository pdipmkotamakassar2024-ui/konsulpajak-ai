"use client";

import { createClient } from "@/utils/supabase/client";
import { login, signup } from "@/app/auth/actions";
import { useState } from "react";
import Link from "next/link";

export const dynamic = "force-dynamic";

type AuthMode = "login" | "signup";

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const supabase = createClient();
  const isBusy = isEmailLoading || isGoogleLoading;

  const handleEmailSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsEmailLoading(true);

    try {
      const formData = new FormData();
      formData.set("email", email.trim());
      formData.set("password", password);
      if (mode === "signup") {
        formData.set("name", name.trim());
      }

      const result = mode === "login" ? await login(formData) : await signup(formData);
      if (result && "error" in result && result.error) {
        setError(result.error);
      } else if (result && "success" in result && result.success) {
        setSuccess(result.success);
        setMode("login");
        setPassword("");
      }
    } catch (err: unknown) {
      const eObj = err as Error & { digest?: string };
      // Next.js redirect() throws NEXT_REDIRECT; ignore if it bubbles
      if (eObj?.digest?.startsWith("NEXT_REDIRECT")) {
        return;
      }
      setError(eObj.message || "Terjadi kesalahan saat memproses autentikasi.");
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setIsGoogleLoading(true);
      setError(null);
      setSuccess(null);

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback`,
        },
      });

      if (oauthError) throw oauthError;
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message || "Gagal melakukan login dengan Google.");
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "12px 14px",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(15,23,42,0.55)",
    color: "#ffffff",
    fontSize: "14px",
    outline: "none",
    fontFamily: "inherit",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        fontFamily: "var(--font-inter), system-ui, -apple-system, sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Ambient orbs */}
      <div
        style={{
          position: "absolute",
          top: "-20%",
          left: "-10%",
          width: "600px",
          height: "600px",
          background: "radial-gradient(circle, rgba(30,144,255,0.15) 0%, transparent 70%)",
          borderRadius: "50%",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-20%",
          right: "-10%",
          width: "500px",
          height: "500px",
          background: "radial-gradient(circle, rgba(56,163,245,0.12) 0%, transparent 70%)",
          borderRadius: "50%",
          pointerEvents: "none",
        }}
      />

      {/* Card */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          width: "100%",
          maxWidth: "430px",
          background: "rgba(255,255,255,0.05)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "24px",
          padding: "40px 34px",
          boxShadow: "0 25px 60px rgba(0,0,0,0.5)",
        }}
      >
        {/* Logo & Brand */}
        <div style={{ textAlign: "center", marginBottom: "26px" }}>
          <div
            style={{
              width: "58px",
              height: "58px",
              background: "linear-gradient(135deg, #1E90FF, #38A3F5)",
              borderRadius: "16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
              boxShadow: "0 8px 24px rgba(30,144,255,0.4)",
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          </div>
          <h1
            style={{
              fontSize: "24px",
              fontWeight: "700",
              color: "#ffffff",
              marginBottom: "6px",
              letterSpacing: "-0.5px",
            }}
          >
            KonsulPajak AI
          </h1>
          <p style={{ fontSize: "13.5px", color: "rgba(255,255,255,0.55)", lineHeight: "1.5", margin: 0 }}>
            Masuk untuk dapatkan 5 kuota konsultasi gratis per hari &amp; simpan riwayat Anda
          </p>
        </div>

        {/* Mode Tabs */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "6px",
            padding: "4px",
            background: "rgba(15,23,42,0.55)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "12px",
            marginBottom: "20px",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            style={{
              padding: "9px 12px",
              borderRadius: "9px",
              border: "none",
              background: mode === "login" ? "rgba(30,144,255,0.24)" : "transparent",
              color: mode === "login" ? "#ffffff" : "rgba(255,255,255,0.55)",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Masuk Email
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            style={{
              padding: "9px 12px",
              borderRadius: "9px",
              border: "none",
              background: mode === "signup" ? "rgba(30,144,255,0.24)" : "transparent",
              color: mode === "signup" ? "#ffffff" : "rgba(255,255,255,0.55)",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Daftar Akun
          </button>
        </div>

        {/* Error / Success feedback */}
        {error && (
          <div
            role="alert"
            style={{
              marginBottom: "16px",
              padding: "11px 14px",
              background: "rgba(239,68,68,0.15)",
              border: "1px solid rgba(239,68,68,0.3)",
              borderRadius: "12px",
              color: "#fca5a5",
              fontSize: "13px",
              textAlign: "center",
            }}
          >
            {error}
          </div>
        )}
        {success && (
          <div
            role="status"
            style={{
              marginBottom: "16px",
              padding: "11px 14px",
              background: "rgba(16,185,129,0.15)",
              border: "1px solid rgba(16,185,129,0.35)",
              borderRadius: "12px",
              color: "#6ee7b7",
              fontSize: "13px",
              textAlign: "center",
              lineHeight: 1.45,
            }}
          >
            {success}
          </div>
        )}

        {/* Email + Password Form */}
        <form onSubmit={handleEmailSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {mode === "signup" && (
            <div>
              <label htmlFor="login-name" style={{ display: "block", fontSize: "12px", color: "rgba(255,255,255,0.65)", marginBottom: "5px" }}>
                Nama Lengkap
              </label>
              <input
                id="login-name"
                name="name"
                type="text"
                placeholder="Nama Anda"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isBusy}
                style={inputStyle}
              />
            </div>
          )}

          <div>
            <label htmlFor="login-email" style={{ display: "block", fontSize: "12px", color: "rgba(255,255,255,0.65)", marginBottom: "5px" }}>
              Email
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isBusy}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="login-password" style={{ display: "block", fontSize: "12px", color: "rgba(255,255,255,0.65)", marginBottom: "5px" }}>
              Kata Sandi
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder={mode === "login" ? "Masukkan kata sandi" : "Minimal 6 karakter"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isBusy}
              style={inputStyle}
            />
          </div>

          <button
            type="submit"
            disabled={isBusy}
            style={{
              width: "100%",
              marginTop: "4px",
              padding: "13px 18px",
              borderRadius: "12px",
              border: "none",
              background: isEmailLoading ? "rgba(30,144,255,0.45)" : "linear-gradient(135deg, #1E90FF, #2563EB)",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "14.5px",
              cursor: isBusy ? "not-allowed" : "pointer",
              fontFamily: "inherit",
              boxShadow: "0 6px 18px rgba(37,99,235,0.35)",
            }}
          >
            {isEmailLoading
              ? mode === "login"
                ? "Memproses login..."
                : "Mendaftarkan akun..."
              : mode === "login"
                ? "Masuk dengan Email"
                : "Daftar dengan Email"}
          </button>
        </form>

        {/* Divider */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            margin: "18px 0",
          }}
        >
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.1)" }} />
          <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.4)" }}>atau</span>
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.1)" }} />
        </div>

        {/* Google Login Button */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isBusy}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            background: isGoogleLoading ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.95)",
            color: "#1a1a2e",
            fontWeight: "600",
            fontSize: "14.5px",
            padding: "13px 20px",
            border: "1px solid rgba(255,255,255,0.2)",
            borderRadius: "12px",
            cursor: isBusy ? "not-allowed" : "pointer",
            opacity: isBusy && !isGoogleLoading ? 0.6 : 1,
            transition: "all 0.2s ease",
            boxShadow: "0 4px 15px rgba(0,0,0,0.2)",
            fontFamily: "inherit",
          }}
        >
          {isGoogleLoading ? (
            <div
              style={{
                width: "20px",
                height: "20px",
                border: "2px solid #94a3b8",
                borderTopColor: "#1E90FF",
                borderRadius: "50%",
                animation: "spin 0.8s linear infinite",
              }}
            />
          ) : (
            <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
          )}
          <span>{isGoogleLoading ? "Menghubungkan ke Google..." : "Lanjutkan dengan Google"}</span>
        </button>

        {/* Features */}
        <div style={{ marginTop: "22px" }}>
          {[
            { icon: "🔒", text: "Login aman dengan Email atau akun Google" },
            { icon: "💬", text: "Riwayat konsultasi pajak tersimpan" },
            { icon: "⚡", text: "Akses AI konsultan 24/7" },
          ].map((item, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "7px 0",
                color: "rgba(255,255,255,0.5)",
                fontSize: "12.5px",
                borderBottom: i < 2 ? "1px solid rgba(255,255,255,0.05)" : "none",
              }}
            >
              <span style={{ fontSize: "15px" }}>{item.icon}</span>
              <span>{item.text}</span>
            </div>
          ))}
        </div>

        {/* Back link */}
        <div style={{ marginTop: "22px", textAlign: "center" }}>
          <Link
            href="/"
            style={{
              color: "rgba(30,144,255,0.85)",
              fontSize: "13px",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            ← Kembali ke halaman utama
          </Link>
        </div>

        {/* Footer */}
        <p
          style={{
            marginTop: "16px",
            textAlign: "center",
            fontSize: "11px",
            color: "rgba(255,255,255,0.28)",
            lineHeight: "1.6",
            marginBottom: 0,
          }}
        >
          Dengan masuk, Anda menyetujui syarat penggunaan kami.
          <br />
          Data Anda diproses sesuai kebijakan privasi.
        </p>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
      `}</style>
    </main>
  );
}

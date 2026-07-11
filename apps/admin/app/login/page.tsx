"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, setToken } from "../../lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("owner@karbala.iq");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.login(email, password);
      setToken(res.accessToken);
      router.replace("/");
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? "بيانات الدخول غير صحيحة"
          : "تعذّر تسجيل الدخول",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-card bg-white p-6 shadow-sm"
      >
        <h1 className="mb-1 text-2xl font-bold text-navy">راصد — Admin</h1>
        <p className="mb-6 text-sm text-navy/60">تسجيل الدخول</p>

        <label className="mb-1 block text-sm text-navy/70">البريد الإلكتروني</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-4 w-full rounded-lg border border-navy/20 px-3 py-2"
          required
        />
        <label className="mb-1 block text-sm text-navy/70">كلمة المرور</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-lg border border-navy/20 px-3 py-2"
          required
        />

        {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-navy py-2 font-medium text-white disabled:opacity-50"
        >
          {busy ? "…" : "دخول"}
        </button>
      </form>
    </main>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";

function sanitizeNext(raw: string | null): string {
  try {
    const decoded = decodeURIComponent(raw ?? "/siswa");
    return decoded.startsWith("/") ? decoded : "/siswa";
  } catch {
    return "/siswa";
  }
}

export default function LoginClient() {
  const sp = useSearchParams();
  const nextPath = useMemo(() => sanitizeNext(sp.get("next")), [sp]);
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const checkSession = async () => {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        router.replace(nextPath);
        router.refresh();
      }
    };
    void checkSession();
  }, [nextPath, router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data?.error || "Gagal login");
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Tidak bisa login";
      setErr(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-4 text-xl font-semibold">Login</h1>
      <form onSubmit={onSubmit} className="grid gap-3">
        <input
          type="email"
          className="rounded border px-3 py-2"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          className="rounded border px-3 py-2"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button
          disabled={busy}
          className="rounded bg-sky-600 px-4 py-2 text-white"
        >
          {busy ? "Masuk..." : "Masuk"}
        </button>
      </form>
    </main>
  );
}

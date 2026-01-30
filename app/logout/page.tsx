"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LogoutPage() {
  const router = useRouter();

  useEffect(() => {
    const doLogout = async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } finally {
        router.replace("/"); // kembali ke homepage
        router.refresh(); // nudge revalidate state
      }
    };
    void doLogout();
  }, [router]);

  return (
    <main className="mx-auto max-w-sm p-6 text-center">
      <p className="text-slate-600">Signing out…</p>
    </main>
  );
}

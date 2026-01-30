"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

function NavItem({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={[
        "rounded px-3 py-2 text-sm transition",
        active ? "bg-sky-600 text-white" : "text-slate-700 hover:bg-slate-100",
      ].join(" ")}
    >
      {label}
    </Link>
  );
}

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();

  const [session, setSession] = useState<{
    fullname: string;
    role: "admin" | "guru";
  } | null>(null);

  // Sinkronkan status session
  useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setSession(null);
        return;
      }
      const data = (await res.json()) as {
        fullname: string;
        role: "admin" | "guru";
      };
      setSession(data);
    };
    void load();
  }, [pathname]);

  const tabs = useMemo(() => {
    const base: {
      href: string;
      label: string;
      match: (p: string) => boolean;
    }[] = [];

    // Kalau SUDAH login → menu khusus
    if (session) {
      // Beranda hanya muncul saat sudah login
      base.push({
        href: "/",
        label: "Beranda",
        match: (p: string) => p === "/",
      });

      base.push({
        href: "/laporan/harian",
        label: "Laporan Harian",
        match: (p: string) =>
          p === "/laporan/harian" || p.startsWith("/laporan/harian"),
      });

      if (session.role === "admin") {
        base.push(
          {
            href: "/laporan",
            label: "Rekap",
            match: (p: string) =>
              p.startsWith("/laporan") && !p.startsWith("/laporan/harian"),
          },
          {
            href: "/siswa",
            label: "Siswa",
            match: (p: string) => p.startsWith("/siswa"),
          },
          {
            href: "/staff",
            label: "Staff",
            match: (p: string) => p.startsWith("/staff"),
          }
        );
      }
    }

    return base;
  }, [session]);

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-2">
          <Link href="/" className="text-base font-semibold text-slate-800">
            PresenSee
          </Link>
        </div>

        <nav className="flex items-center gap-1">
          {tabs.map((t) => (
            <NavItem
              key={t.href}
              href={t.href}
              label={t.label}
              active={t.match(pathname)}
            />
          ))}

          {session ? (
            <>
              <span className="ml-2 text-xs text-slate-600">
                {session.fullname} • {session.role}
              </span>
              <button
                onClick={() => router.push("/logout")}
                className="ml-2 rounded bg-slate-700 px-3 py-2 text-sm text-white hover:opacity-90"
                title="Keluar"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className={[
                "ml-2 rounded px-3 py-2 text-sm transition",
                pathname.startsWith("/login")
                  ? "bg-sky-600 text-white"
                  : "text-slate-700 hover:bg-slate-100",
              ].join(" ")}
            >
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

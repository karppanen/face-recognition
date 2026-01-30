import LaporanView from "@/components/laporan/LaporanView";
import { getSessionFromCookies } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function Page() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login?next=/laporan");
  if (session.role !== "admin") redirect("/laporan/harian");

  return (
    <main className="mx-auto max-w-6xl p-4">
      <h1 className="mb-4 text-xl font-semibold">Laporan Kehadiran</h1>
      <LaporanView canExport />
    </main>
  );
}

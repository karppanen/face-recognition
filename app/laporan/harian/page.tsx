import DailyLaporanClient from "./DailyLaporanClient";
import { getSessionFromCookies } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { SnackbarProvider } from "notistack";

export default async function Page() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login?next=/laporan/harian");

  return (
    <main className="mx-auto max-w-6xl p-4">
      <h1 className="mb-4 text-xl font-semibold">Laporan Harian</h1>
      <DailyLaporanClient role={session.role} />
    </main>
  );
}

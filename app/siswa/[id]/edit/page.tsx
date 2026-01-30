import { supabase } from "@/lib/supabase/supabaseServer";
import StudentEditClient from "./StudentEditClient";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const userId = Number(id);

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (error || !data) {
    return <main className="p-4">Data tidak ditemukan</main>;
  }

  // HANYA kirim data serializable ke client wrapper
  return (
    <main className="mx-auto max-w-3xl p-4">
      <h1 className="mb-4 text-xl font-semibold">Edit Siswa</h1>
      <StudentEditClient initial={data} />
    </main>
  );
}

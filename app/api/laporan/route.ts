import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireStaff } from "@/lib/auth/session";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

function toISODateOnly(d: Date) {
  return d.toISOString().slice(0,20); // YYYY-MM-DD
}

export async function GET(req: NextRequest) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const { searchParams } = new URL(req.url);
  const siswa_id = searchParams.get("siswa_id"); // numeric string
  const kelas = searchParams.get("kelas"); // string
  const start = searchParams.get("start");
  const end = searchParams.get("end");

  // Default: 30 hari terakhir
  const today = new Date();
  const dEnd = end ? new Date(end) : today;
  const dStart = start ? new Date(start) : new Date(+today - 29 * 86400000);

  const startStr = toISODateOnly(dStart);
  const endStr = toISODateOnly(dEnd);

  // Select dengan relasi users. Jika filter kelas dipakai, gunakan inner join agar bisa pakai where pada users.kelas.
  // Catatan: penamaan 'users' di select() harus sesuai foreign key attendance.user_id -> users.id
  const sel =
    "id, user_id, date, time_in, time_out, status, users(name, kelas)";

  // Base query
  let query = supabase
    .from("attendance")
    .select(sel)
    .gte("date", startStr)
    .lte("date", endStr)
    .order("date", { ascending: true })
    .order("time_in", { ascending: true });

  // Filter siswa_id
  if (siswa_id) {
    query = query.eq("user_id", Number(siswa_id));
  }

  // Filter kelas → gunakan filter ke kolom pada relasi
  if (kelas && kelas.trim() !== "") {
    query = query.eq("users.kelas", kelas);
  }

  const { data, error } = await query;
  if (error)
    return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}

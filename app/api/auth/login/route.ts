import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabase } from "@/lib/supabase/supabaseServer";
import { attachSessionCookie } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";

// schema validasi input: memastikan email valid dan password tidak kosong
const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// ===== API POST: login staff =====
export async function POST(req: NextRequest) {
  // ambil dan validasi payload
  const parsed = LoginSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.message },
      { status: 400 }
    );
  }

  // normalisasi email ke lowercase
  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  // cari akun staff berdasarkan email
  const { data: account, error } = await supabase
    .from("staffaccounts")
    .select("id, fullname, email, passwordhash, role, active")
    .eq("email", email)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // cek apakah akun ditemukan dan aktif
  if (!account || !account.active) {
    return NextResponse.json(
      { error: "Akun tidak aktif atau tidak ditemukan" },
      { status: 401 }
    );
  }

  // verifikasi password
  const passwordOk = verifyPassword(password, account.passwordhash);
  if (!passwordOk) {
    return NextResponse.json(
      { error: "Email atau password salah" },
      { status: 401 }
    );
  }

  // buat session dan set cookie
  const session = {
    id: account.id,
    fullname: account.fullname,
    email: account.email,
    role: account.role as "admin" | "guru",
  };

  // kirim response dengan session cookie
  const res = NextResponse.json(session);
  attachSessionCookie(res, session);
  return res;
}

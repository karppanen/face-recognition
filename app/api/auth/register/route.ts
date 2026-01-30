// app/api/auth/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabase } from "@/lib/supabase/supabaseServer";
import { hashPassword } from "@/lib/auth/password"; // pastikan ada
import { attachSessionCookie } from "@/lib/auth/session";

const RegisterSchema = z.object({
  fullname: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6, "Password minimal 6 karakter"),
  role: z.enum(["admin", "guru"]),
});

export async function POST(req: NextRequest) {
  const parsed = RegisterSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const { fullname, email, password, role } = parsed.data;
  const emailLower = email.toLowerCase();

  // Cek apakah email sudah dipakai
  const { data: existing, error: checkError } = await supabase
    .from("staffaccounts")
    .select("id")
    .eq("email", emailLower)
    .maybeSingle();

  if (checkError) {
    return NextResponse.json({ error: checkError.message }, { status: 500 });
  }

  if (existing) {
    return NextResponse.json(
      { error: "Email sudah terdaftar" },
      { status: 400 }
    );
  }

  // Hash password
  const passwordhash = hashPassword(password);

  // Insert user baru
  const { data: newUser, error: insertError } = await supabase
    .from("staffaccounts")
    .insert({
      fullname,
      email: emailLower,
      passwordhash,
      role,
      active: true,
    })
    .select("id, fullname, email, role, active")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // Buat session otomatis setelah register (opsional)
  const session = {
    id: newUser.id,
    fullname: newUser.fullname,
    email: newUser.email,
    role: newUser.role as "admin" | "guru",
  };

  const res = NextResponse.json(session);
  attachSessionCookie(res, session);

  return res;
}

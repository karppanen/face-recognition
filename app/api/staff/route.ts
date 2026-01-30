import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabase } from "@/lib/supabase/supabaseServer";
import { hashPassword } from "@/lib/auth/password";
import { requireStaff } from "@/lib/auth/session";

const BaseSchema = z.object({
  fullname: z.string().min(1),
  email: z.string().email(),
  role: z.enum(["admin", "guru"]),
  active: z.boolean().optional(),
});

const PostSchema = BaseSchema.extend({
  password: z.string().min(6, "Password minimal 6 karakter"),
});

const PutSchema = BaseSchema.extend({
  id: z.string().uuid(),
  password: z.string().min(6).optional(),
});

const DeleteSchema = z.object({
  id: z.string().uuid(),
  hard: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const { data, error } = await supabase
    .from("staffaccounts")
    .select("id, fullname, email, role, active, createdat, updatedat")
    .order("createdat", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data ?? []);
}

export async function POST(req: NextRequest) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const parsed = PostSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.message },
      { status: 400 }
    );
  }

  const { fullname, email, password, role, active = true } = parsed.data;
  const passwordhash = hashPassword(password);

  const { data, error } = await supabase
    .from("staffaccounts")
    .insert([
      {
        fullname,
        email: email.toLowerCase(),
        role,
        active,
        passwordhash,
      },
    ])
    .select("id, fullname, email, role, active, createdat, updatedat")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json(data);
}

export async function PUT(req: NextRequest) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const parsed = PutSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.message },
      { status: 400 }
    );
  }

  const { id, fullname, email, role, active = true, password } = parsed.data;
  const updates: Record<string, unknown> = {
    fullname,
    email: email.toLowerCase(),
    role,
    active,
    updatedat: new Date().toISOString(),
  };
  if (password) updates.passwordhash = hashPassword(password);

  const { data, error } = await supabase
    .from("staffaccounts")
    .update(updates)
    .eq("id", id)
    .select("id, fullname, email, role, active, createdat, updatedat")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json({ error: "Data tidak ditemukan" }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const parsed = DeleteSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.message },
      { status: 400 }
    );
  }

  const { id, hard = false } = parsed.data;

  if (hard) {
    const { error } = await supabase.from("staffaccounts").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  }

  const { error } = await supabase
    .from("staffaccounts")
    .update({ active: false, updatedat: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ success: true });
}

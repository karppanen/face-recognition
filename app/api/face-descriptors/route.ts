// app/api/face-descriptors/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/supabaseServer";
import { requireStaff } from "@/lib/auth/session";
import { extractVector } from "@/utils/descriptor";

export async function GET(req: NextRequest) {
  const guard = requireStaff(req, ["admin", "guru"]);
  if (guard.error) return guard.error;

  const { data, error } = await supabase
    .from("face_descriptors")
    .select("id, user_id, descriptor, users(name)")
    .order("created_at", { ascending: true });

  if (error) return NextResponse.json({ error }, { status: 500 });

  const merged = new Map<
    number,
    { id: number; label: string; descriptors: number[][] }
  >();

  (data ?? []).forEach((row) => {
    const vector = extractVector(row.descriptor);
    if (!vector || !Array.isArray(vector)) return;

    const label =
      // @ts-expect-error - supabase nested select
      row.users?.name || `user-${row.user_id}`;

    const existing = merged.get(row.user_id) || {
      id: row.user_id,
      label,
      descriptors: [] as number[][],
    };
    existing.descriptors.push(vector);
    merged.set(row.user_id, existing);
  });

  return NextResponse.json(Array.from(merged.values()));
}

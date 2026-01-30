import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/supabaseServer";
import { requireStaff } from "@/lib/auth/session";
import { extractPublicId } from "@/utils/descriptor";
import { deleteImageFromCloudinary } from "@/lib/cloudinary/upload";

function parseParam(raw: string | string[] | undefined) {
  if (!raw) return null;
  const val = Array.isArray(raw) ? raw[0] : raw;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; descriptorId: string }> }
) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const { id, descriptorId: descriptorIdParam } = await params;
  const userId = parseParam(id);
  const descriptorId = parseParam(descriptorIdParam);
  if (!userId || !descriptorId) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const { error: countError, count } = await supabase
    .from("face_descriptors")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countError) {
    return NextResponse.json({ error: countError.message }, { status: 500 });
  }
  if ((count ?? 0) <= 1) {
    return NextResponse.json(
      { error: "Minimal 1 descriptor harus tersimpan" },
      { status: 400 }
    );
  }

  const { data: row, error: fetchError } = await supabase
    .from("face_descriptors")
    .select("id, user_id, descriptor")
    .eq("id", descriptorId)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 400 });
  }
  if (!row || row.user_id !== userId) {
    return NextResponse.json(
      { error: "Data tidak ditemukan" },
      { status: 404 }
    );
  }

  const { error: deleteError } = await supabase
    .from("face_descriptors")
    .delete()
    .eq("id", descriptorId);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 400 });
  }

  const publicId = extractPublicId(row.descriptor);
  if (publicId) {
    deleteImageFromCloudinary(publicId).catch(() => null);
  }

  return NextResponse.json({ success: true });
}

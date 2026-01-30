// app/api/users/[id]/descriptors/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabase } from "@/lib/supabase/supabaseServer";
import { requireStaff } from "@/lib/auth/session";
import {
  buildStoredDescriptor,
  extractImageUrl,
  extractVector,
} from "@/utils/descriptor";
import { uploadImageToCloudinary } from "@/lib/cloudinary/upload";

const DescriptorPayloadSchema = z.object({
  descriptor: z.array(z.number()).length(128, "descriptor must be 128 numbers"),
  imageBase64: z.string().min(1, "imageBase64 required"),
});

function parseUserId(raw: string | string[] | undefined) {
  if (!raw) return null;
  const val = Array.isArray(raw) ? raw[0] : raw;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = requireStaff(req, ["admin", "guru"]);
  if (guard.error) return guard.error;
  const { id } = await params;
  const userId = parseUserId(id);
  if (!userId) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("face_descriptors")
    .select("id, user_id, descriptor, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows =
    data?.map((row) => ({
      id: row.id,
      user_id: row.user_id,
      created_at: row.created_at,
      descriptor: extractVector(row.descriptor),
      image_url: extractImageUrl(row.descriptor),
    })) ?? [];

  return NextResponse.json(rows.filter((r) => r.descriptor));
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const { id } = await params;
  const userId = parseUserId(id);
  if (!userId) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = DescriptorPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const { descriptor, imageBase64 } = parsed.data;

  const { data: userRow, error: userError } = await supabase
    .from("users")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (userError) {
    return NextResponse.json({ error: userError.message }, { status: 400 });
  }
  if (!userRow) {
    return NextResponse.json(
      { error: "User tidak ditemukan" },
      { status: 404 }
    );
  }

  const { count, error: countError } = await supabase
    .from("face_descriptors")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countError) {
    return NextResponse.json({ error: countError.message }, { status: 500 });
  }
  if ((count ?? 0) >= 20) {
    return NextResponse.json(
      { error: "Maksimal 20 descriptor per siswa" },
      { status: 400 }
    );
  }

  try {
    const upload = await uploadImageToCloudinary(imageBase64, "student_faces");

    const payload = buildStoredDescriptor({
      vector: descriptor,
      imageUrl: upload.secure_url,
      publicId: upload.public_id,
    });

    const { data, error } = await supabase
      .from("face_descriptors")
      .insert([{ user_id: userId, descriptor: payload }])
      .select("id, user_id, descriptor, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      id: data.id,
      user_id: data.user_id,
      created_at: data.created_at,
      descriptor: extractVector(data.descriptor),
      image_url: extractImageUrl(data.descriptor),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal menambahkan descriptor";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

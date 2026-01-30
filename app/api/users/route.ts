import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabase } from "@/lib/supabase/supabaseServer";
import { requireStaff } from "@/lib/auth/session";
import {
  buildStoredDescriptor,
  extractPublicId,
} from "@/utils/descriptor";
import {
  deleteImageFromCloudinary,
  uploadImageToCloudinary,
} from "@/lib/cloudinary/upload";

const BaseSchema = z.object({
  name: z.string().min(1),
  role: z.enum(["siswa"]),
  kelas: z.string().nullable().optional(),
  nis: z.string().nullable().optional(),
});

const DescriptorSchema = z.object({
  descriptor: z
    .array(z.number())
    .length(128, "descriptor must be 128 float numbers"),
  imageBase64: z.string().min(1, "imageBase64 required"),
});

const PostSchema = BaseSchema.extend({
  descriptors: z
    .array(DescriptorSchema)
    .min(1, "Minimal 1 descriptor")
    .max(20, "Maksimal 20 descriptor"),
});

const PutSchema = BaseSchema.extend({
  id: z.number(),
});

// paksa string kosong -> null (tanpa any)
function normalizeNulls<T extends Record<string, unknown>>(o: T): T {
  const out = {} as T;

  (Object.keys(o) as (keyof T)[]).forEach((k) => {
    const v = o[k];
    if (typeof v === "string" && v.trim() === "") {
      out[k] = null as T[keyof T];
    } else {
      out[k] = v;
    }
  });

  return out;
}

// GET
export async function GET(req: NextRequest) {
  const guard = requireStaff(req, ["admin", "guru"]);
  if (guard.error) return guard.error;

  const { searchParams } = new URL(req.url);
  const roleParam = (searchParams.get("role") || "").toLowerCase();

  let query = supabase.from("users").select("*");

  if (roleParam === "siswa") {
    query = query.eq("role", "siswa");
  }

  const { data, error } = await query.order("id", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json(data);
}

// POST
export async function POST(req: NextRequest) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const raw = normalizeNulls(await req.json());
  const body = {
    ...raw,
    descriptors: raw.descriptors ?? (raw.descriptor && raw.imageBase64
      ? [{ descriptor: raw.descriptor, imageBase64: raw.imageBase64 }]
      : raw.descriptors),
  };

  const parsed = PostSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const { name, role, kelas = null, nis = null, descriptors } = parsed.data;

  const { data: user, error: errorUser } = await supabase
    .from("users")
    .insert([{ name, role, kelas, nis }])
    .select()
    .maybeSingle();

  if (errorUser) {
    return NextResponse.json({ error: errorUser.message }, { status: 400 });
  }
  if (!user) {
    return NextResponse.json({ error: "Insert user gagal" }, { status: 400 });
  }

  const storedPublicIds: string[] = [];

  try {
    for (const d of descriptors) {
      const upload = await uploadImageToCloudinary(
        d.imageBase64,
        "student_faces",
      );
      storedPublicIds.push(upload.public_id);
      const payload = buildStoredDescriptor({
        vector: d.descriptor,
        imageUrl: upload.secure_url,
        publicId: upload.public_id,
      });

      const { error: errorDesc } = await supabase
        .from("face_descriptors")
        .insert([{ user_id: user.id, descriptor: payload }]);

      if (errorDesc) {
        throw new Error(errorDesc.message);
      }
    }
  } catch (err) {
    await supabase.from("users").delete().eq("id", user.id);
    storedPublicIds.forEach((pid) =>
      pid ? deleteImageFromCloudinary(pid).catch(() => null) : null,
    );
    const message =
      err instanceof Error ? err.message : "Gagal menyimpan descriptor";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  return NextResponse.json(user);
}

// PUT
export async function PUT(req: NextRequest) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const body = normalizeNulls(await req.json());
  const parsed = PutSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const { id, name, role, kelas = null, nis = null } = parsed.data;

  const { data, error } = await supabase
    .from("users")
    .update({ name, role, kelas, nis })
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Update gagal: data tidak ditemukan / tidak ter-update." },
      { status: 404 }
    );
  }

  return NextResponse.json(data);
}

// DELETE
export async function DELETE(req: NextRequest) {
  const guard = requireStaff(req, ["admin"]);
  if (guard.error) return guard.error;

  const { id } = (await req.json()) as { id?: number };

  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  const { data: descRows } = await supabase
    .from("face_descriptors")
    .select("descriptor")
    .eq("user_id", id);

  const { error: e1 } = await supabase
    .from("face_descriptors")
    .delete()
    .eq("user_id", id);

  if (e1) {
    return NextResponse.json({ error: e1.message }, { status: 400 });
  }

  (descRows ?? []).forEach((row) => {
    const pid = extractPublicId(row.descriptor);
    if (pid) deleteImageFromCloudinary(pid).catch(() => null);
  });

  const { error: e2 } = await supabase.from("users").delete().eq("id", id);

  if (e2) {
    return NextResponse.json({ error: e2.message }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}

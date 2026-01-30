import { isFloatVec128 } from "@/utils/face";

type DescriptorObject = {
  vector?: unknown;
  descriptor?: unknown;
  image_url?: unknown;
  imageUrl?: unknown;
  public_id?: unknown;
  publicId?: unknown;
};

export function extractVector(raw: unknown): number[] | null {
  if (isFloatVec128(raw)) return raw;
  if (raw && typeof raw === "object") {
    const obj = raw as DescriptorObject;
    if (isFloatVec128(obj.vector)) return obj.vector;
    if (isFloatVec128(obj.descriptor)) return obj.descriptor;
  }
  return null;
}

export function extractImageUrl(raw: unknown): string | null {
  if (raw && typeof raw === "object") {
    const obj = raw as DescriptorObject;
    const url = (obj.image_url ?? obj.imageUrl) as unknown;
    if (typeof url === "string" && url.trim()) return url;
  }
  return null;
}

export function extractPublicId(raw: unknown): string | null {
  if (raw && typeof raw === "object") {
    const obj = raw as DescriptorObject;
    const val = (obj.public_id ?? obj.publicId) as unknown;
    if (typeof val === "string" && val.trim()) return val;
  }
  return null;
}

export function buildStoredDescriptor(params: {
  vector: number[];
  imageUrl?: string;
  publicId?: string;
}) {
  const payload: Record<string, unknown> = { vector: params.vector };
  if (params.imageUrl) payload.image_url = params.imageUrl;
  if (params.publicId) payload.public_id = params.publicId;
  return payload;
}

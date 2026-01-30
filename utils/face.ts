import * as faceapiNS from "@vladmandic/face-api";
import { FaceLabel } from "@/types/user";

export const MODEL_PATH = "/models";
export const MATCH_THRESHOLD = 0.49;
export const MIN_SCORE = 0.5;
export const MIN_FACE_SIZE = 80;
export const LOOP_FPS = 10;

export async function loadFaceApi() {
  const faceapi = await import("@vladmandic/face-api");
  await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_PATH);
  await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_PATH);
  await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_PATH);
  return faceapi;
}

export function isFloatVec128(a: unknown): a is number[] {
  return (
    Array.isArray(a) &&
    a.length === 128 &&
    a.every((x) => typeof x === "number")
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizePayload(raw: any[]): FaceLabel[] {
  if (!Array.isArray(raw)) return [];
  const out: FaceLabel[] = [];
  for (const x of raw) {
    if (!x) continue;
    // backend kadang kirim user_id / userId / id, jadi ambil semuanya
    const rawId =
      x.user_id ?? x.userId ?? (typeof x.id === "number" ? x.id : Number(x.id));
    const id = typeof rawId === "number" ? rawId : Number(rawId);
    const label =
      typeof x.label === "string" ? x.label : (x.name ?? `user-${id}`);
    let descriptors: number[][] = [];
    if (Array.isArray(x.descriptors)) {
      descriptors = x.descriptors.filter(isFloatVec128);
    } else if (isFloatVec128(x.descriptor)) {
      descriptors = [x.descriptor];
    }
    if (!Number.isFinite(id)) continue;
    if (!label || !descriptors.length) continue;
    out.push({ id, label, descriptors });
  }
  return out;
}

export function buildMatcher(faceapi: typeof faceapiNS, labels: FaceLabel) {
  const lfd = new faceapi.LabeledFaceDescriptors(
    labels.label,
    labels.descriptors.map((d) => new Float32Array(d)),
  );
  return new faceapi.FaceMatcher([lfd], MATCH_THRESHOLD);
}

export function buildMatcherMany(
  faceapi: typeof faceapiNS,
  labels: FaceLabel[],
) {
  const lfd = labels.map(
    (l) =>
      new faceapi.LabeledFaceDescriptors(
        l.label,
        l.descriptors.map((d) => new Float32Array(d)),
      ),
  );
  return new faceapi.FaceMatcher(lfd, MATCH_THRESHOLD);
}

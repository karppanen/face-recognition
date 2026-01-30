"use client";
import React, { useState } from "react";
import FaceCapture from "@/components/FaceCapture";
import { z } from "zod";
import FaceUpload from "../FaceUpload";
import type { CapturedDescriptor } from "@/types/descriptor";

const StudentSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1),
  role: z.enum(["siswa"]).default("siswa"),
  kelas: z.string().nullable().optional(),
  nis: z.string().nullable().optional(),
});

type FormValues = z.infer<typeof StudentSchema>;

const MAX_DESCRIPTORS = 20;

const KELAS_LIST = ["I", "II", "III", "IV", "V", "VI"];

const toNull = (v: unknown) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "string" && v.trim() === "") return null;
  return v;
};

export default function StudentForm({
  initial,
  onSaved,
}: {
  initial?: Partial<FormValues>;
  onSaved?: () => void;
}) {
  const [values, setValues] = useState<FormValues>({
    name: initial?.name ?? "",
    role: "siswa", // 🔒 role otomatis
    kelas: initial?.kelas ?? "",
    nis: initial?.nis ?? "",
    id: initial?.id,
  });

  const [descriptors, setDescriptors] = useState<CapturedDescriptor[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isNew = !values.id;

  const addDescriptor = (d: CapturedDescriptor) => {
    setError(null);
    setDescriptors((prev) => {
      if (prev.length >= MAX_DESCRIPTORS) {
        setError(`Maksimal ${MAX_DESCRIPTORS} descriptor`);
        return prev;
      }
      return [...prev, d];
    });
  };

  const enforceNulls = (vals: FormValues): FormValues => {
    return {
      ...vals,
      kelas: toNull(vals.kelas) as string | null,
      nis: toNull(vals.nis) as string | null,
    };
  };

  const submit = async () => {
    setBusy(true);
    setError(null);

    try {
      // 🔒 ini memaksa agar  role selalu "siswa"
      const payload = enforceNulls({ ...values, role: "siswa" });

      StudentSchema.parse(payload);

      if (isNew) {
        if (!descriptors.length) {
          throw new Error("Minimal 1 descriptor wajah diperlukan");
        }
        if (descriptors.length > MAX_DESCRIPTORS) {
          throw new Error(`Maksimal ${MAX_DESCRIPTORS} descriptor`);
        }
        (payload as unknown as Record<string, unknown>).descriptors = descriptors;
      }

      const method = values.id ? "PUT" : "POST";
      const res = await fetch("/api/users", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed");

      onSaved?.();
    } catch (e) {
      const err = e as Error;
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <label className="text-sm">Nama</label>
        <input
          className="rounded border px-3 py-2"
          value={values.name}
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
        />
      </div>

      <div className="grid gap-2">
        <label className="text-sm">Kelas</label>
        <select
          className="rounded border px-3 py-2"
          value={values.kelas ?? ""}
          onChange={(e) => setValues((v) => ({ ...v, kelas: e.target.value }))}
          required
        >
          <option value="">-- Pilih Kelas --</option>
          {KELAS_LIST.map((k) => (
            <option key={k} value={k}>
              Kelas {k}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2">
        <label className="text-sm">NIS</label>
        <input
          className="rounded border px-3 py-2"
          value={values.nis ?? ""}
          onChange={(e) => setValues((v) => ({ ...v, nis: e.target.value }))}
        />
      </div>

      {isNew ? (
        <>
          <div className="grid gap-2">
            <label className="text-sm">Capture / Upload Wajah</label>
            <FaceCapture onCaptured={addDescriptor} />
            <p className="text-xs text-slate-500">
              Capture atau upload hingga {MAX_DESCRIPTORS} descriptor (saat ini{" "}
              {descriptors.length})
            </p>
          </div>

          <FaceUpload
            onCaptured={addDescriptor}
            disabled={descriptors.length >= MAX_DESCRIPTORS}
          />

          {descriptors.length > 0 && (
            <div className="rounded border p-3 text-sm">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-semibold">Descriptor yang akan disimpan</p>
                <span className="text-xs text-slate-600">
                  {descriptors.length} / {MAX_DESCRIPTORS}
                </span>
              </div>
              <div className="grid gap-2">
                {descriptors.map((d, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded border px-2 py-1"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">#{idx + 1}</span>
                      {d.imageBase64 && (
                        <img
                          src={d.imageBase64}
                          alt={`descriptor-${idx + 1}`}
                          className="h-12 w-12 rounded object-cover"
                        />
                      )}
                      <span className="text-xs text-slate-600">
                        {d.fileName || "upload"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-red-700 underline"
                      onClick={() =>
                        setDescriptors((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm text-slate-600">
          Kelola descriptor wajah di panel bawah form ini.
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-2">
        <button
          disabled={busy}
          onClick={submit}
          className="rounded bg-emerald-600 px-4 py-2 text-white disabled:opacity-60"
        >
          {values.id ? "Simpan Perubahan" : "Tambah Siswa"}
        </button>
      </div>
    </div>
  );
}

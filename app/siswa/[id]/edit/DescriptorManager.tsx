"use client";
import { useEffect, useState } from "react";
import FaceUpload from "@/components/FaceUpload";
import type { CapturedDescriptor } from "@/types/descriptor";

type DescriptorRow = {
  id: number;
  image_url?: string | null;
  created_at?: string | null;
};

export default function DescriptorManager({ userId }: { userId: number }) {
  const [items, setItems] = useState<DescriptorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/users/${userId}/descriptors`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal memuat descriptor");
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat descriptor");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleAdd = async (payload: CapturedDescriptor) => {
    setBusy(true);
    setError(null);
    try {
      if (items.length >= 20) {
        throw new Error("Maksimal 20 descriptor per siswa");
      }
      const res = await fetch(`/api/users/${userId}/descriptors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal menambah descriptor");
      setItems((prev) => [...prev, data]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah descriptor");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (items.length <= 1) {
      setError("Minimal 1 descriptor harus tersimpan");
      return;
    }
    if (!confirm("Hapus descriptor ini?")) return;

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/users/${userId}/descriptors/${id}`,
        { method: "DELETE" },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menghapus");
      setItems((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus descriptor");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 rounded border p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Descriptor Wajah</h2>
        <span className="text-xs text-slate-600">
          {items.length} / 20
        </span>
      </div>

      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-600">Memuat descriptor...</p>
      ) : (
        <div className="grid gap-2">
          {items.length === 0 && (
            <p className="text-sm text-slate-600">
              Belum ada descriptor untuk siswa ini.
            </p>
          )}
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded border px-3 py-2"
            >
              <div className="flex items-center gap-3">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={`descriptor-${item.id}`}
                    className="h-14 w-14 rounded object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded bg-slate-100 text-xs text-slate-500">
                    no img
                  </div>
                )}
                <div className="text-xs text-slate-600">
                  <p>ID: {item.id}</p>
                  {item.created_at && (
                    <p className="text-[11px]">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
              <button
                disabled={busy}
                onClick={() => handleDelete(item.id)}
                className="text-xs text-red-700 underline disabled:opacity-50"
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 border-t pt-3">
        <FaceUpload onCaptured={handleAdd} disabled={busy || items.length >= 20} />
      </div>
    </div>
  );
}

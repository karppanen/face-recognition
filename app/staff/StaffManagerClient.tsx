"use client";

import { useEffect, useState } from "react";

type StaffRole = "admin" | "guru";
type StaffRow = {
  id: string;
  fullname: string;
  email: string;
  role: StaffRole;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
};

const emptyForm = (): Partial<StaffRow> => ({
  fullname: "",
  email: "",
  role: "guru",
  active: true,
});

export default function StaffManagerClient() {
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Partial<StaffRow>>(emptyForm());
  const [password, setPassword] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/staff", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal memuat staff");
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Tidak dapat memuat staff";
      setError(message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setEditing(emptyForm());
    setPassword("");
  };

  const saveNew = async () => {
    if (!editing.fullname || !editing.email || !password) {
      setError("Nama, email, dan password wajib diisi.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullname: editing.fullname,
          email: editing.email,
          role: editing.role ?? "guru",
          active: editing.active ?? true,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal menambah staff");
      resetForm();
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gagal menambah staff";
      setError(message);
    } finally {
      setCreating(false);
    }
  };

  const saveEdit = async () => {
    if (!editing.id || !editing.fullname || !editing.email) {
      setError("Pilih data yang akan diedit dan lengkapi form.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/staff", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          fullname: editing.fullname,
          email: editing.email,
          role: editing.role ?? "guru",
          active: editing.active ?? true,
          password: password || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal menyimpan perubahan");
      resetForm();
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gagal menyimpan perubahan";
      setError(message);
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (row: StaffRow) => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/staff", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          fullname: row.fullname,
          email: row.email,
          role: row.role,
          active: !row.active,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal mengubah status");
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gagal mengubah status";
      setError(message);
    } finally {
      setCreating(false);
    }
  };

  const resetPassword = async (row: StaffRow) => {
    const next = prompt(
      `Password baru untuk ${row.fullname}? Kosongkan untuk batalkan.`
    );
    if (!next) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/staff", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          fullname: row.fullname,
          email: row.email,
          role: row.role,
          active: row.active,
          password: next,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal reset password");
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gagal reset password";
      setError(message);
    } finally {
      setCreating(false);
      setPassword("");
    }
  };

  const remove = async (row: StaffRow) => {
    if (!confirm(`Hapus akun ${row.fullname}?`)) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/staff", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, hard: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menghapus akun");
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gagal menghapus akun";
      setError(message);
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (row: StaffRow) => {
    setEditing(row);
    setPassword("");
  };

  return (
    <div className="grid gap-6">
      <div className="rounded border p-4">
        <h2 className="mb-3 text-lg font-semibold">
          {editing.id ? "Edit Staff" : "Tambah Staff"}
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="grid gap-2">
            <label className="text-sm text-slate-600">Nama Lengkap</label>
            <input
              className="rounded border px-3 py-2"
              value={editing.fullname ?? ""}
              onChange={(e) =>
                setEditing((v) => ({ ...v, fullname: e.target.value }))
              }
              placeholder="Nama"
            />
          </div>
          <div className="grid gap-2">
            <label className="text-sm text-slate-600">Email</label>
            <input
              className="rounded border px-3 py-2"
              value={editing.email ?? ""}
              onChange={(e) =>
                setEditing((v) => ({ ...v, email: e.target.value }))
              }
              placeholder="email@sekolah.sch.id"
            />
          </div>
          <div className="grid gap-2">
            <label className="text-sm text-slate-600">Role</label>
            <select
              className="rounded border px-3 py-2"
              value={editing.role ?? "guru"}
              onChange={(e) =>
                setEditing((v) => ({
                  ...v,
                  role: e.target.value as StaffRole,
                }))
              }
            >
              <option value="guru">Guru</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="grid gap-2">
            <label className="text-sm text-slate-600">
              {editing.id ? "Password Baru (opsional)" : "Password"}
            </label>
            <input
              type="password"
              className="rounded border px-3 py-2"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editing.id ? "Biarkan kosong jika tidak diubah" : ""}
            />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          {editing.id ? (
            <>
              <button
                onClick={saveEdit}
                disabled={creating}
                className="rounded bg-emerald-600 px-4 py-2 text-white"
              >
                Simpan Perubahan
              </button>
              <button
                onClick={resetForm}
                className="rounded border px-3 py-2 text-sm"
                disabled={creating}
              >
                Batalkan
              </button>
            </>
          ) : (
            <button
              onClick={saveNew}
              disabled={creating}
              className="rounded bg-sky-600 px-4 py-2 text-white"
            >
              Tambah Staff
            </button>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </div>

      <div className="rounded border p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Daftar Staff</h2>
          <button
            onClick={load}
            className="rounded border px-3 py-2 text-sm"
            disabled={loading}
          >
            Muat Ulang
          </button>
        </div>
        {loading ? (
          <p>Memuat...</p>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-[760px] w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="border px-2 py-2 text-left">Nama</th>
                  <th className="border px-2 py-2 text-left">Email</th>
                  <th className="border px-2 py-2 text-left">Role</th>
                  <th className="border px-2 py-2 text-left">Status</th>
                  <th className="border px-2 py-2 text-left">Dibuat</th>
                  <th className="border px-2 py-2 text-left">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td className="px-3 py-4 text-center" colSpan={6}>
                      Belum ada data staff.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.id}>
                      <td className="border px-2 py-2">{r.fullname}</td>
                      <td className="border px-2 py-2">{r.email}</td>
                      <td className="border px-2 py-2 capitalize">{r.role}</td>
                      <td className="border px-2 py-2">
                        <span
                          className={`rounded px-2 py-1 text-xs ${
                            r.active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {r.active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="border px-2 py-2 text-xs text-slate-500">
                        {r.createdat
                          ? new Date(r.createdat).toLocaleString("id-ID")
                          : "-"}
                      </td>
                      <td className="border px-2 py-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            className="rounded bg-sky-600 px-3 py-1 text-white"
                            onClick={() => startEdit(r)}
                            disabled={creating}
                          >
                            Edit
                          </button>
                          <button
                            className="rounded bg-indigo-600 px-3 py-1 text-white"
                            onClick={() => resetPassword(r)}
                            disabled={creating}
                          >
                            Reset Password
                          </button>
                          <button
                            className="rounded bg-amber-600 px-3 py-1 text-white"
                            onClick={() => toggleActive(r)}
                            disabled={creating}
                          >
                            {r.active ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button
                            className="rounded bg-red-600 px-3 py-1 text-white"
                            onClick={() => remove(r)}
                            disabled={creating}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

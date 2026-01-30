"use client";
import React, { useEffect, useState } from "react";
import { UserRow } from "@/types/user";

export default function StudentList() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await fetch("/api/users?role=siswa");
    const data = await res.json();
    setRows(Array.isArray(data) ? data : []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (id: number) => {
    if (!confirm("Hapus data ini?")) return;
    const res = await fetch("/api/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) load();
  };

  return (
    <div className="grid gap-3">
      {loading ? (
        <p>Loading...</p>
      ) : (
        <table className="w-full border text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="border px-2 py-1">Nama</th>
              <th className="border px-2 py-1">Role</th>
              <th className="border px-2 py-1">Kelas</th>
              <th className="border px-2 py-1">NIS</th>
              <th className="border px-2 py-1">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="border px-2 py-1">{r.name}</td>
                <td className="border px-2 py-1">{r.role}</td>
                <td className="border px-2 py-1">{r.kelas ?? "-"}</td>
                <td className="border px-2 py-1">{r.nis ?? "-"}</td>
                <td className="border px-2 py-1">
                  <a
                    href={`/siswa/${r.id}/edit`}
                    className="mr-2 text-sky-700 underline"
                  >
                    Edit
                  </a>
                  <button
                    onClick={() => remove(r.id)}
                    className="text-red-700 underline"
                  >
                    Hapus
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div>
        <a
          href="/siswa/new"
          className="rounded bg-sky-600 px-3 py-2 text-white inline-block"
        >
          Tambah
        </a>
      </div>
    </div>
  );
}

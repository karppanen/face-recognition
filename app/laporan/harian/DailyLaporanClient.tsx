"use client";

import { enqueueSnackbar, SnackbarProvider } from "notistack";
import { useEffect, useMemo, useState } from "react";

type Role = "admin" | "guru";
type Row = {
  attendance_id: number | null;
  user_id: number;
  name: string;
  date: string;
  time_in: string | null;
  time_out: string | null;
  status: string | null;
  users: { name: string | null } | null;
};

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function DailyLaporanClient({ role }: { role: Role }) {
  const [date, setDate] = useState<string>(todayStr());
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const load = async (targetDate = date) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/absensi?date=${targetDate}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Gagal memuat absensi");
      }
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gagal memuat data";
      setError(message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = () => load();

  const updateStatus = async (
    user_id: number,
    status: Row["status"],
    date: string
  ) => {
    setUpdating(true);
    setError(null);
    try {
      const res = await fetch("/api/absensi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id, status, date }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal update absensi");
      enqueueSnackbar(
        `Berhasil Update ${
          rows.find((data) => data.user_id === user_id)?.name
        } - ${status}`,
        {
          variant: "success",
          style: { textTransform: "capitalize" },
        }
      );

      await load();
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Tidak bisa memperbarui absensi";
      setError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setUpdating(false);
    }
  };

  const summary = useMemo(() => {
    const total = rows.length;
    const byStatus = rows.reduce<Record<string, number>>((acc, r) => {
      const key = (r.status ?? "unknown").toLowerCase();
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});
    return { total, byStatus };
  }, [rows]);

  return (
    <SnackbarProvider>
      <div className="grid gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1">
            <label className="text-sm text-slate-600">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              onBlur={() => load(date)}
              className="rounded border px-3 py-2"
              disabled={role === "guru"}
            />
            {role === "guru" && (
              <p className="text-xs text-slate-500">
                Guru hanya dapat mengakses laporan hari ini.
              </p>
            )}
          </div>
          <button
            onClick={() => load(date)}
            className="self-end rounded bg-sky-600 px-4 py-2 text-white"
            disabled={loading}
          >
            {loading ? "Memuat..." : "Terapkan"}
          </button>
          <button
            onClick={refresh}
            className="self-end rounded border px-3 py-2 text-sm"
            disabled={loading}
          >
            Segarkan
          </button>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded border p-3">
            <div className="text-xs text-slate-500">Total</div>
            <div className="text-xl font-semibold">{summary.total}</div>
          </div>
          {Object.entries(summary.byStatus).map(([k, v]) => (
            <div key={k} className="rounded border p-3">
              <div className="text-xs text-slate-500 capitalize">{k}</div>
              <div className="text-xl font-semibold">{v}</div>
            </div>
          ))}
        </div>

        <div className="overflow-auto rounded border">
          <table className="min-w-[760px] w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="border px-2 py-2 text-left">Nama</th>
                <th className="border px-2 py-2 text-left">Tanggal</th>
                <th className="border px-2 py-2 text-left">Status</th>
                <th className="border px-2 py-2 text-left">Jam Masuk</th>
                <th className="border px-2 py-2 text-left">Jam Pulang</th>
                <th className="border px-2 py-2 text-left">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="px-3 py-4 text-center" colSpan={6}>
                    {loading
                      ? "Memuat..."
                      : "Belum ada absensi pada tanggal ini."}
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.user_id}>
                    <td className="border px-2 py-2">{r.name ?? "-"}</td>
                    <td className="border px-2 py-2">{r.date}</td>
                    <td className="border px-2 py-2 capitalize">
                      {r.status ?? "-"}
                    </td>
                    <td className="border px-2 py-2">{r.time_in ?? "-"}</td>
                    <td className="border px-2 py-2">{r.time_out ?? "-"}</td>
                    <td className="border px-2 py-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          className="rounded bg-emerald-600 px-3 py-1 text-white"
                          onClick={() =>
                            updateStatus(
                              r.user_id!,
                              (r.status as Row["status"]) || "hadir",
                              r.date
                            )
                          }
                          disabled={updating}
                        >
                          Konfirmasi
                        </button>
                        <button
                          className="rounded bg-amber-600 px-3 py-1 text-white"
                          onClick={() =>
                            updateStatus(r.user_id!, "perlu_ulang", r.date)
                          }
                          disabled={updating}
                        >
                          Ulang
                        </button>
                        <select
                          className="rounded border px-2 py-1 text-sm"
                          onChange={(e) => {
                            const val = e.target.value as Row["status"];
                            if (val) updateStatus(r.user_id!, val, r.date);
                            e.target.value = "";
                          }}
                          defaultValue=""
                          disabled={updating}
                        >
                          <option value="" disabled>
                            Keterangan...
                          </option>
                          <option value="hadir">Hadir</option>
                          <option value="terlambat">Terlambat</option>
                          <option value="pulang">Pulang</option>
                          <option value="sakit">Sakit</option>
                          <option value="izin">Izin</option>
                          <option value="alpha">Alpha</option>
                          <option value="perlu_ulang">Perlu Ulang</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </SnackbarProvider>
  );
}

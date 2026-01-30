"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

import React, { useEffect, useMemo, useState } from "react";

type Row = {
  id: number;
  user_id: number;
  date: string; // YYYY-MM-DD
  time_in: string | null;
  time_out: string | null;
  status: string | null; // hadir/izin/sakit/alpha, dsb
  users: { name: string; kelas: string | null } | null;
};

type User = {
  id: number;
  name: string;
  role: "siswa";
  kelas: string | null;
};

function toISODateOnly(d: Date) {
  return d.toISOString().slice(0, 10);
}

// ====== CSV EXPORT (AttendanceID sudah DIHAPUS) ======
function downloadCSV(filename: string, rows: Row[]) {
  const headers = [
    "Tanggal",
    "Nama",
    "Kelas",
    "Status",
    "Jam Masuk",
    "Jam Pulang",
    "UserID",
  ];

  const lines = [headers.join(",")];

  for (const r of rows) {
    const nama = r.users?.name ?? "";
    const kelas = r.users?.kelas ?? "";

    const vals = [
      r.date,
      nama,
      kelas,
      r.status ?? "",
      r.time_in ?? "",
      r.time_out ?? "",
      String(r.user_id),
    ].map((v) => `"${(v ?? "").toString().replace(/"/g, '""')}"`);

    lines.push(vals.join(","));
  }

  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// =====================================================

export default function LaporanView({ canExport = false }: { canExport?: boolean }) {
  // Default 30 hari terakhir
  const today = new Date();
  const [start, setStart] = useState<string>(
    toISODateOnly(new Date(+today - 29 * 86400000))
  );
  const [end, setEnd] = useState<string>(toISODateOnly(today));
  const [kelas, setKelas] = useState<string>("");
  const [siswaId, setSiswaId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [siswaOpts, setSiswaOpts] = useState<User[]>([]);
  const [kelasOpts, setKelasOpts] = useState<string[]>([]);

  // Ambil opsi siswa (role = siswa) dan daftar kelas (unik)
  const loadOptions = async () => {
    const res = await fetch("/api/users?role=siswa");
    const data: User[] = await res.json();
    setSiswaOpts(data);
    const uniq = Array.from(
      new Set((data || []).map((d) => d.kelas).filter(Boolean))
    ) as string[];
    setKelasOpts(uniq.sort());
  };

  // Ambil data laporan
  const loadData = async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (start) qs.set("start", start);
    if (end) qs.set("end", end);
    if (siswaId) qs.set("siswa_id", siswaId);
    if (kelas) qs.set("kelas", kelas);
    const res = await fetch(`/api/laporan?${qs.toString()}`);
    const data: Row[] = await res.json();
    setRows(Array.isArray(data) ? data : []);
    setLoading(false);
  };

  useEffect(() => {
    loadOptions();
  }, []);

  // Ketika user klik "Terapkan Filter"
  const apply = () => {
    loadData();
  };

  // Ringkasan status & total hari
  const summary = useMemo(() => {
    const total = rows.length;
    const byStatus = rows.reduce<Record<string, number>>((acc, r) => {
      const k = (r.status ?? "unknown").toLowerCase();
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {});
    return { total, byStatus };
  }, [rows]);

  const selectedSiswa = siswaOpts.find((s) => String(s.id) === siswaId);

  // Kunci status dinamis dari data yang ada
  const statusKeys = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) set.add((r.status ?? "unknown").toLowerCase());
    return Array.from(set).sort();
  }, [rows]);

  // Data harian: { date, hadir, izin, sakit, alpha, unknown, ... }
  const dailyData = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = new Map<string, Record<string, any>>();
    for (const r of rows) {
      const d = r.date; // YYYY-MM-DD
      const st = (r.status ?? "unknown").toLowerCase();
      if (!map.has(d)) map.set(d, { date: d });
      const obj = map.get(d)!;
      obj[st] = (obj[st] ?? 0) + 1;
    }
    // Pastikan semua status keys ada walau nol, agar legend konsisten
    for (const v of map.values()) {
      for (const k of statusKeys) if (v[k] == null) v[k] = 0;
    }
    // urut tanggal ASC
    return Array.from(map.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }, [rows, statusKeys]);

  // Palet warna sederhana untuk bar (urut sesuai statusKeys)
  const barColors = [
    "#2563eb", // blue-600
    "#16a34a", // green-600
    "#f59e0b", // amber-500
    "#ef4444", // red-500
    "#7c3aed", // violet-600
    "#0ea5e9", // sky-500
    "#22c55e", // green-500
    "#fb7185", // rose-400
  ];

  return (
    <div className="grid gap-4">
      {/* Filter */}
      <div className="grid gap-3 rounded border p-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="grid gap-1">
            <label className="text-sm text-slate-600">Tanggal Mulai</label>
            <input
              type="date"
              className="rounded border px-2 py-2"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <label className="text-sm text-slate-600">Tanggal Akhir</label>
            <input
              type="date"
              className="rounded border px-2 py-2"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <label className="text-sm text-slate-600">Kelas</label>
            <select
              className="rounded border px-2 py-2"
              value={kelas}
              onChange={(e) => setKelas(e.target.value)}
            >
              <option value="">(Semua)</option>
              {kelasOpts.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1">
            <label className="text-sm text-slate-600">Siswa</label>
            <select
              className="rounded border px-2 py-2"
              value={siswaId}
              onChange={(e) => setSiswaId(e.target.value)}
            >
              <option value="">(Semua)</option>
              {siswaOpts
                .filter((s) => !kelas || s.kelas === kelas)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.kelas ? ` — ${s.kelas}` : ""}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={apply}
            className="rounded bg-sky-600 px-4 py-2 text-white"
            disabled={loading}
          >
            {loading ? "Memuat..." : "Terapkan Filter"}
          </button>
          {canExport && (
            <button
              onClick={() =>
                downloadCSV(
                  `laporan_${start}_sd_${end}${kelas ? `_${kelas}` : ""}${
                    siswaId ? `_uid${siswaId}` : ""
                  }.csv`,
                  rows
                )
              }
              className="rounded bg-slate-700 px-4 py-2 text-white"
              disabled={!rows.length}
            >
              Ekspor CSV
            </button>
          )}
          {selectedSiswa && (
            <span className="text-sm text-slate-600">
              Terpilih: {selectedSiswa.name}
              {selectedSiswa.kelas ? ` (${selectedSiswa.kelas})` : ""}
            </span>
          )}
        </div>
      </div>

      {/* Chart Kehadiran per Hari */}
      <div className="rounded border p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold">Grafik Kehadiran per Hari</h2>
          <span className="text-xs text-slate-500">
            Range: {start} s/d {end}
            {kelas ? ` • Kelas: ${kelas}` : ""}
            {siswaId ? ` • SiswaID: ${siswaId}` : ""}
          </span>
        </div>
        {dailyData.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Tidak ada data untuk ditampilkan pada grafik.
          </div>
        ) : (
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyData}
                margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                {statusKeys.map((key, idx) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    stackId="total"
                    fill={barColors[idx % barColors.length]}
                    radius={idx === statusKeys.length - 1 ? [4, 4, 0, 0] : 0}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="rounded border p-3">
          <div className="text-xs text-slate-500">Total Baris</div>
          <div className="text-xl font-semibold">{summary.total}</div>
        </div>
        {Object.entries(summary.byStatus).map(([k, v]) => (
          <div key={k} className="rounded border p-3">
            <div className="text-xs text-slate-500">Status: {k}</div>
            <div className="text-xl font-semibold">{v}</div>
          </div>
        ))}
      </div>

      {/* Tabel */}
      <div className="overflow-auto rounded border">
        <table className="min-w-[800px] w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="border px-2 py-2 text-left">Tanggal</th>
              <th className="border px-2 py-2 text-left">Nama</th>
              <th className="border px-2 py-2 text-left">Kelas</th>
              <th className="border px-2 py-2 text-left">Status</th>
              <th className="border px-2 py-2 text-left">Jam Masuk</th>
              <th className="border px-2 py-2 text-left">Jam Pulang</th>
              <th className="border px-2 py-2 text-left">UserID</th>
              {/* Kolom ID attendance dihilangkan dari tampilan */}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                {/* total kolom = 7 */}
                <td className="px-2 py-3 text-center" colSpan={7}>
                  {loading
                    ? "Memuat..."
                    : "Tidak ada data pada rentang & filter ini."}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="border px-2 py-1">{r.date}</td>
                  <td className="border px-2 py-1">{r.users?.name ?? "-"}</td>
                  <td className="border px-2 py-1">{r.users?.kelas ?? "-"}</td>
                  <td className="border px-2 py-1 capitalize">
                    {r.status ?? "-"}
                  </td>
                  <td className="border px-2 py-1">{r.time_in ?? "-"}</td>
                  <td className="border px-2 py-1">{r.time_out ?? "-"}</td>
                  <td className="border px-2 py-1">{r.user_id}</td>
                  {/* <td className="border px-2 py-1">{r.id}</td>  // sengaja disembunyikan */}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

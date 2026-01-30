// app/api/absensi/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/supabaseServer";
import { requireStaff } from "@/lib/auth/session";
import { z } from "zod";

// ===== konfigurasi dapat disesuaikan =====
const SCHOOL_TZ = process.env.SCHOOL_TZ || "Asia/Jakarta";

// check-in dan keterlambatan
const CHECKIN_OPEN = "05:30";
const CHECKIN_CLOSE = "08:00";
const ONTIME_CUTOFF = "07:00";

// check-out dan early leave
const CHECKOUT_OPEN = "10:00";
const CHECKOUT_CLOSE = "12:00";
const EARLY_LEAVE_CUTOFF = "11:00";
// =========================================

// Helpers
function nowParts(tz: string) {
  // mengambil tanggal & waktu sekarang di timezone tertentu
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  // untuk memecah string tanggal menjadi object { year, month, ... }
  const parts = Object.fromEntries(
    fmt.formatToParts(new Date()).map((p) => [p.type, p.value])
  ) as Record<string, string>;

  // return format standar database: YYYY-MM-DD dan HH:MM:SS
  const date = `${parts.year}-${parts.month}-${parts.day}`; // YYYY-MM-DD
  const time = `${parts.hour}:${parts.minute}:${parts.second}`; // HH:MM:SS
  return { date, time };
}

// memastikan tanggal yang diminta adalah hari ini
function isToday(dateStr: string, tz: string) {
  return dateStr === nowParts(tz).date;
}

// konversi waktu ke integer (menit)
function hhmmToMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function timeStrToMinutes(time: string) {
  // waktu dalam format HH:MM atau HH:MM:SS
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

 // cek apakah hari ini adalah hari sekolah (Senin–Sabtu)
function isWeekday(tz: string) {
  // 1=Mon ... 6=Sat
  const nowStr = new Date().toLocaleString("en-US", { timeZone: tz });
  const local = new Date(nowStr);
  const dow = local.getDay(); // 0=Sun,1=Mon,...,6=Sat
  return dow >= 1 && dow <= 6;
}

// cek range Waktu
function withinWindow(currentHHMM: string, startHHMM: string, endHHMM: string) {
  const cur = timeStrToMinutes(currentHHMM);
  return cur >= hhmmToMinutes(startHHMM) && cur <= hhmmToMinutes(endHHMM);
}

// =====  API GET: MONITORING ABSENSI =====
// endpoint: /api/absensi?date=YYYY-MM-DD
export async function GET(req: NextRequest) {
  // akses hanya untuk staff (admin & guru)
  const guard = requireStaff(req, ["admin", "guru"]);
  if (guard.error) return guard.error;

  const today = nowParts(SCHOOL_TZ).date;
  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") ?? today;

  // validasi role guru hanya bisa melihat laporan hari ini (admin bisa melihat semua -> tanggal sebelumnya)
  if (guard.session?.role === "guru" && date !== today) {
    return NextResponse.json(
      { error: "Guru hanya bisa melihat laporan hari ini" },
      { status: 403 }
    );
  }

  // ambil data siswa
  const { data: students, error: studentsError } = await supabase
    .from("users")
    .select("id, name, kelas, nis")
    .eq("role", "siswa")
    .order("name", { ascending: true });

  if (studentsError) {
    return NextResponse.json(
      { error: studentsError.message || String(studentsError) },
      { status: 500 }
    );
  }

  // ambil data absensi pada tanggal terpilih
  const { data: attendanceRecords, error: attendanceError } = await supabase
    .from("attendance")
    .select("id, user_id, date, time_in, time_out, status")
    .eq("date", date);

  if (attendanceError) {
    return NextResponse.json(
      { error: attendanceError.message || String(attendanceError) },
      { status: 500 }
    );
  }

  // map attendance by user_id untuk efisiensi
  const attendanceMap = new Map(
    attendanceRecords?.map((record) => [record.user_id, record]) || []
  );

  // menggabungkan data siswa dengan data absensi
  const result = students?.map((student) => {
    const attendance = attendanceMap.get(student.id);

    return {
      user_id: student.id,
      name: student.name,
      kelas: student.kelas,
      nis: student.nis,
      attendance_id: attendance?.id || null,
      date: date,
      time_in: attendance?.time_in || null,
      time_out: attendance?.time_out || null,
      status: attendance?.status || null, // null = belum absen
    };
  });

  return NextResponse.json(result);
}

// ===== API POST: check-in / check-out =====
export async function POST(req: NextRequest) {
  // akses hanya untuk staff (admin & guru)
  const guard = requireStaff(req, ["admin", "guru"]);
  if (guard.error) return guard.error;

  try {
    const body = (await req.json()) as { user_id?: number };
    const user_id = body.user_id;

    if (!user_id) {
      return NextResponse.json(
        { error: "user_id wajib diisi" },
        { status: 400 }
      );
    }

    // ambil tanggal & waktu lokal sekolah
    const { date: today, time } = nowParts(SCHOOL_TZ);
    const nowHHMM = time.slice(0, 6); // HH:MM

    // validasi hari: tolak jika hari bukan hari sekolah
    if (!isWeekday(SCHOOL_TZ)) {
      return NextResponse.json(
        { error: "Hari ini bukan hari sekolah (Senin–Sabtu)" },
        { status: 400 }
      );
    }

    // cek apakah sudah ada record attendance hari ini
    const { data: existing, error: existErr } = await supabase
      .from("attendance")
      .select("id, time_in, time_out, status")
      .eq("user_id", user_id)
      .eq("date", today)
      .maybeSingle();

    if (existErr) {
      return NextResponse.json(
        { error: existErr.message || String(existErr) },
        { status: 400 }
      );
    }

    const markedForRedo =
      existing &&
      existing.status === "perlu_ulang" &&
      !existing.time_in &&
      !existing.time_out;

    // === CASE 1: belum ada record atau perlu ulang -> CHECK-IN ===
    if (!existing || markedForRedo) {
      // validasi window check-in
      if (!withinWindow(nowHHMM, CHECKIN_OPEN, CHECKIN_CLOSE)) {
        return NextResponse.json(
          {
            error: `Waktu check-in di luar jam yang diizinkan (${CHECKIN_OPEN}–${CHECKIN_CLOSE})`,
          },
          { status: 400 }
        );
      }

      const status =
        timeStrToMinutes(nowHHMM) <= hhmmToMinutes(ONTIME_CUTOFF)
          ? "hadir"
          : "terlambat";
      const time_in = time; // HH:MM:SS

      const payload = {
        user_id,
        date: today,
        time_in,
        time_out: null as string | null,
        status,
      };

      // simpan ke database
      const { data, error } = markedForRedo
        ? await supabase
            .from("attendance")
            .update(payload)
            .eq("id", existing!.id)
            .select()
            .maybeSingle()
        : await supabase
            .from("attendance")
            .insert([payload])
            .select()
            .maybeSingle();

      if (error) {
        return NextResponse.json(
          { error: error.message || String(error) },
          { status: 400 }
        );
      }

      if (!data) {
        return NextResponse.json(
          { error: "Absensi gagal, data tidak tersimpan" },
          { status: 400 }
        );
      }

      return NextResponse.json({ ...data, note: "Absensi berhasil" });
    }

    // === CASE 2: sudah ada record ===
    // 2a. sudah check-out
    if (existing.time_out) {
      return NextResponse.json(
        { error: "Sudah absen pulang hari ini" },
        { status: 400 }
      );
    }

    // 2b. Belum check-out -> lakukan CHECK-OUT
    if (!withinWindow(nowHHMM, CHECKOUT_OPEN, CHECKOUT_CLOSE)) {
      return NextResponse.json(
        {
          error: `Waktu check-out di luar jam yang diizinkan (${CHECKOUT_OPEN}–${CHECKOUT_CLOSE})`,
        },
        { status: 400 }
      );
    }

    const earlyLeave =
      timeStrToMinutes(nowHHMM) < hhmmToMinutes(EARLY_LEAVE_CUTOFF);

    // prioritaskan status "terlambat" jika sudah terlambat saat datang
    const newStatus =
      existing.status === "terlambat"
        ? "terlambat"
        : earlyLeave
        ? "pulang"
        : "hadir";

        // update record
    const { data: updated, error: updErr } = await supabase
      .from("attendance")
      .update({ time_out: time, status: newStatus })
      .eq("id", existing.id)
      .select()
      .maybeSingle();

    if (updErr) {
      return NextResponse.json(
        { error: updErr.message || String(updErr) },
        { status: 400 }
      );
    }

    if (!updated) {
      return NextResponse.json(
        { error: "Update absensi gagal (record tidak ditemukan)" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ...updated,
      note: earlyLeave
        ? "Check-out berhasil (sudah pulang)"
        : "Check-out berhasil",
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Terjadi kesalahan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const PatchSchema = z.object({
  user_id: z.number(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum([
    "hadir",
    "terlambat",
    "pulang",
    "sakit",
    "izin",
    "alpha",
    "perlu_ulang",
  ]),
});

export async function PATCH(req: NextRequest) {
  const guard = requireStaff(req, ["admin", "guru"]);
  if (guard.error) return guard.error;
  const { session } = guard;

  const parsed = PatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const { user_id, date, status } = parsed.data;

  // validasi: guru hanya boleh mengubah absensi hari ini
  if (session?.role === "guru" && !isToday(date, SCHOOL_TZ)) {
    return NextResponse.json(
      { error: "Guru hanya boleh mengubah absensi hari ini" },
      { status: 403 }
    );
  }

  // cek apakah sudah ada record attendance
  const { data: existing, error: existErr } = await supabase
    .from("attendance")
    .select("id, date, status, time_in, time_out")
    .eq("user_id", user_id)
    .eq("date", date)
    .maybeSingle();

  if (existErr) {
    return NextResponse.json({ error: existErr.message }, { status: 400 });
  }

  const updates: Record<string, unknown> = { status };
  if (status === "perlu_ulang") {
    updates.time_in = null;
    updates.time_out = null;
  }

  let result;

  if (existing) {
    // update record yang sudah ada
    const { data: updated, error: updErr } = await supabase
      .from("attendance")
      .update(updates)
      .eq("id", existing.id)
      .select("id, user_id, date, time_in, time_out, status")
      .maybeSingle();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }
    result = updated;
  } else {
    // buat record baru untuk siswa yang belum absen
    const { data: inserted, error: insErr } = await supabase
      .from("attendance")
      .insert([
        {
          user_id,
          date,
          time_in: null,
          time_out: null,
          status,
        },
      ])
      .select("id, user_id, date, time_in, time_out, status")
      .maybeSingle();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 400 });
    }
    result = inserted;
  }

  if (!result) {
    return NextResponse.json(
      { error: "Update gagal: data tidak ditemukan" },
      { status: 404 }
    );
  }

  // ambil data siswa untuk response lengkap
  const { data: user } = await supabase
    .from("users")
    .select("name, kelas, nis")
    .eq("id", user_id)
    .maybeSingle();

  return NextResponse.json({
    ...result,
    name: user?.name,
    kelas: user?.kelas,
    nis: user?.nis,
  });
}

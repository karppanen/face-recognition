-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

-- Akun staff (admin & guru)
CREATE TABLE public.staffaccounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fullname text NOT NULL,
  email text NOT NULL UNIQUE,
  passwordhash text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'guru')),
  active boolean NOT NULL DEFAULT TRUE,
  createdat timestamptz DEFAULT now(),
  updatedat timestamptz DEFAULT now()
);

-- Data siswa (tetap memakai nama tabel "users" agar kompatibel dengan kode)
CREATE TABLE public.users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  role text NOT NULL DEFAULT 'siswa',
  kelas text,
  nis text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.face_descriptors (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  descriptor json NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.attendance (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  date date NOT NULL,
  time_in time without time zone,
  time_out time without time zone,
  status text,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT attendance_unique_user_date UNIQUE (user_id, date)
);

-- Opsional: logging perubahan absensi oleh staff
CREATE TABLE public.attendancelogs (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attendance_id integer REFERENCES public.attendance(id) ON DELETE CASCADE,
  actor_staff_id uuid REFERENCES public.staffaccounts(id),
  action text NOT NULL,
  detail jsonb,
  created_at timestamptz DEFAULT now()
);

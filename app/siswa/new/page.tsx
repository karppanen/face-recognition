"use client";
import StudentForm from "@/components/students/StudentForm";

export default function Page() {
  return (
    <main className="mx-auto max-w-3xl p-4">
      <h1 className="mb-4 text-xl font-semibold">Tambah Siswa</h1>
      <StudentForm onSaved={() => location.assign("/siswa")} />
    </main>
  );
}

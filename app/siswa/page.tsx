import StudentList from "@/components/students/StudentList";

export default function Page() {
  return (
    <main className="mx-auto max-w-4xl p-4">
      <h1 className="mb-4 text-xl font-semibold">Daftar Siswa</h1>
      <div>
        <StudentList />
      </div>
    </main>
  );
}

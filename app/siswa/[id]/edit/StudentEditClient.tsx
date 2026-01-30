"use client";

import { useRouter } from "next/navigation";
import StudentForm from "@/components/students/StudentForm";
import type { UserRow } from "@/types/user";
import DescriptorManager from "./DescriptorManager";

export default function StudentEditClient({
  initial,
}: {
  initial: Partial<UserRow>;
}) {
  const router = useRouter();

  return (
    <div className="grid gap-4">
      <StudentForm
        initial={{
          ...initial,
          role: "siswa" as const, // fix: pastikan role = siswa
        }}
        onSaved={() => router.push("/siswa")}
      />
      {initial.id && <DescriptorManager userId={initial.id} />}
    </div>
  );
}

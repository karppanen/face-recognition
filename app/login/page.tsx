import { Suspense } from "react";
import LoginClient from "./LoginClient";

export default function Page() {
  return (
    <Suspense fallback={<main className="p-6">Memuat…</main>}>
      <LoginClient />
    </Suspense>
  );
}

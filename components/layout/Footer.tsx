export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-10 border-t bg-white">
      <div className="mx-auto max-w-6xl p-4 text-center text-xs text-slate-500">
        © {year} PresenSee. All rights reserved.
      </div>
    </footer>
  );
}

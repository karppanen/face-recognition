import { NextResponse, NextRequest } from "next/server";
const PROTECTED = ["/", "/siswa", "/laporan", "/staff"];
const SESSION_COOKIE = "ps_staff_session";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!isProtected(pathname)) return NextResponse.next();

  const session = await parseSession(
    req.cookies.get(SESSION_COOKIE)?.value || undefined
  );
  if (!session) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (
    pathname.startsWith("/laporan") &&
    !pathname.startsWith("/laporan/harian") &&
    session.role !== "admin"
  ) {
    return NextResponse.redirect(new URL("/laporan/harian", req.url));
  }

  if (
    (pathname.startsWith("/siswa") || pathname.startsWith("/staff")) &&
    session.role !== "admin"
  ) {
    return NextResponse.redirect(new URL("/laporan/harian", req.url));
  }

  return NextResponse.next();
}

function isProtected(pathname: string) {
  return PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

async function parseSession(token?: string | null) {
  if (!token) return null;
  const [raw, sig] = token.split(".");
  if (!raw || !sig) return null;

  const secret =
    process.env.AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!secret) return null;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const expected = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(raw))
  );
  const provided = base64UrlToUint8Array(sig);
  if (expected.length !== provided.length) return null;
  for (let i = 0; i < expected.length; i++) {
    if (expected[i] !== provided[i]) return null;
  }

  try {
    const payloadStr = new TextDecoder().decode(base64UrlToUint8Array(raw));
    const data = JSON.parse(payloadStr) as { exp?: number; role?: string };
    if (typeof data.exp === "number" && data.exp * 1000 < Date.now()) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function base64UrlToUint8Array(input: string) {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded =
    normalized + "===".slice(((normalized.length + 3) % 4) || 0);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export const config = {
  matcher: ["/", "/siswa/:path*", "/laporan/:path*", "/staff/:path*"],
};

import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export type StaffRole = "admin" | "guru";

export interface StaffSession {
  id: string;
  email: string;
  fullname: string;
  role: StaffRole;
}

type InternalSession = StaffSession & { exp: number };

const SESSION_COOKIE = "ps_staff_session";
const DEFAULT_MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

function secret() {
  const val =
    process.env.AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!val) throw new Error("Missing AUTH_SECRET/SESSION_SECRET");
  return val;
}

function sign(data: string) {
  return createHmac("sha256", secret()).update(data).digest();
}

export function createSessionToken(
  payload: StaffSession,
  maxAgeSec: number = DEFAULT_MAX_AGE,
) {
  const exp = Math.floor(Date.now() / 1000) + maxAgeSec;
  const encoded = Buffer.from(JSON.stringify({ ...payload, exp })).toString(
    "base64url",
  );
  const sig = sign(encoded).toString("base64url");
  return `${encoded}.${sig}`;
}

export function parseSessionToken(
  token?: string | null,
): InternalSession | null {
  if (!token) return null;
  const [raw, sig] = token.split(".");
  if (!raw || !sig) return null;

  try {
    const expected = sign(raw);
    const provided = Buffer.from(sig, "base64url");
    if (expected.length !== provided.length) return null;
    if (!timingSafeEqual(expected, provided)) return null;

    const data = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8"),
    ) as InternalSession;
    if (!data || typeof data.exp !== "number") return null;
    if (data.exp * 1000 < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(
  req: NextRequest,
): InternalSession | null {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  return parseSessionToken(token);
}

export async function getSessionFromCookies(): Promise<InternalSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    return parseSessionToken(token);
  } catch {
    return null;
  }
}

export function attachSessionCookie(
  res: NextResponse,
  session: StaffSession,
  maxAge: number = DEFAULT_MAX_AGE,
) {
  const token = createSessionToken(session, maxAge);
  res.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    maxAge: 0,
    path: "/",
  });
  return res;
}

export function requireStaff(
  req: NextRequest,
  roles?: StaffRole[],
): { session?: InternalSession; error?: NextResponse } {
  const session = getSessionFromRequest(req);
  if (!session) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (roles && !roles.includes(session.role)) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { session };
}

export { SESSION_COOKIE };

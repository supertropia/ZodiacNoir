import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { NO_TRACK_COOKIE } from "@/lib/no-track";

export const dynamic = "force-dynamic";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Activa «no contar mis visitas» en este navegador. Solo la administración puede usarlo. */
export async function POST() {
  if (!(await requireAdminSession())) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, on: true });
  res.cookies.set(NO_TRACK_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR,
  });
  return res;
}

/** Desactiva «no contar mis visitas» en este navegador. */
export async function DELETE() {
  if (!(await requireAdminSession())) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, on: false });
  res.cookies.set(NO_TRACK_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

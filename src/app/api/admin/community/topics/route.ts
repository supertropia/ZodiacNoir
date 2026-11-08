import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/require-admin";
import { cleanText } from "@/lib/community";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await requireAdminSession())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const body = await req.json().catch(() => null);
  const title = cleanText(body?.title, 120).replace(/\n/g, " ");
  if (title.length < 3) return NextResponse.json({ error: "Escribe el título del tema." }, { status: 400 });
  const description = cleanText(body?.description, 2000);
  const featured = body?.featured === true;
  if (featured) await prisma.communityTopic.updateMany({ where: { featured: true }, data: { featured: false } });
  const topic = await prisma.communityTopic.create({ data: { title, description, featured } });
  return NextResponse.json({ topic }, { status: 201 });
}

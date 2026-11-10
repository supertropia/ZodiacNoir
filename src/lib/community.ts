// Reglas comunes de comentarios y de la Comunidad Zodiac Noir. Se usa en el servidor.

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasActiveMembership } from "@/lib/membership";
import { isAdminEmail } from "@/lib/admin";
import { isPageLive } from "@/lib/page-visibility";

export const COMMENT_MAX = 1500;
export const POST_TITLE_MAX = 120;
export const POST_BODY_MAX = 5000;
export const POSTS_PER_DAY = 5;
export const COMMENTS_PER_10_MIN = 6;
export const COMMUNITY_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export type Viewer = { id: string; email: string; isAdmin: boolean };

/** La persona con sesión iniciada, o null. */
export async function getViewer(): Promise<Viewer | null> {
  const session = await getServerSession(authOptions);
  const id = (session?.user as { id?: string } | undefined)?.id;
  const email = session?.user?.email;
  if (!id || !email) return null;
  return { id, email, isAdmin: isAdminEmail(email) };
}

/**
 * Persona con membresía activa (la administración también entra, para poder moderar y probar).
 * Si la Comunidad está oculta o programada y todavía no abrió, solo entra la administración.
 */
export async function getMemberViewer(): Promise<Viewer | null> {
  const viewer = await getViewer();
  if (!viewer) return null;
  if (viewer.isAdmin) return viewer;
  if (!(await isPageLive("comunidad"))) return null;
  return (await hasActiveMembership(viewer.email)) ? viewer : null;
}

/** Nombre que se muestra junto a un comentario o publicación. Nunca se muestra el correo. */
export function displayName(name: string | null | undefined, fallback: string): string {
  const clean = (name ?? "").trim();
  return clean ? clean.slice(0, 60) : fallback;
}

/** Limpia un texto escrito por una persona: sin caracteres de control, saltos de línea normales, largo máximo. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

/** Frena el correo no deseado más obvio: demasiados enlaces en un mismo texto. */
export function looksLikeSpam(text: string): boolean {
  const links = text.match(/https?:\/\/|www\./gi);
  return (links?.length ?? 0) > 2;
}

/** ¿Escribió demasiados comentarios en poco tiempo? */
export async function tooManyComments(userId: string): Promise<boolean> {
  const since = new Date(Date.now() - 10 * 60 * 1000);
  const [a, b] = await Promise.all([
    prisma.articleComment.count({ where: { userId, createdAt: { gte: since } } }),
    prisma.communityComment.count({ where: { userId, createdAt: { gte: since } } }),
  ]);
  return a + b >= COMMENTS_PER_10_MIN;
}

export async function tooManyPosts(userId: string): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return (await prisma.communityPost.count({ where: { userId, createdAt: { gte: since } } })) >= POSTS_PER_DAY;
}

/** Solo se aceptan imágenes que estén en nuestro almacenamiento. */
export function isOwnImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

export function formatCommunityDate(date: Date): string {
  return date.toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "long", year: "numeric" });
}


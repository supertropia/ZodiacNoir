import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Corrector de textos del sitio: busca erratas y frases repetidas que están guardadas en la base de datos
// (lecturas, productos y planes de membresía) y las corrige de una sola vez.
// Primero se muestra la lista de cambios (apply = false); recién después se guardan (apply = true).
// Solo cambia frases exactas que están en la lista de abajo: lo que no coincide, no se toca.

export type TextChange = {
  kind: "Lectura" | "Producto" | "Plan";
  id: string;
  name: string;
  field: string;
  before: string;
  after: string;
};

type Rule = { from: string; to: string };

const RULES: Rule[] = [
  { from: "perpectiva", to: "perspectiva" },
  { from: "astrologia Humanista y Junguiana", to: "astrología humanista y junguiana" },
  { from: "Astrologia Humanista y Junguiana", to: "Astrología humanista y junguiana" },
  { from: "esta muy bien", to: "está muy bien" },
  { from: "de corazon", to: "de corazón" },
  { from: "Tu Journal de trabajo personal de Astrologíco y Arteterapia", to: "tu diario de trabajo personal de astrología y arteterapia" },
  { from: "Astrologíco", to: "Astrológico" },
  { from: "Zodiac Noir Membresia Plus", to: "Zodiac Noir Plus" },
].sort((a, b) => b.from.length - a.from.length);

function applyRules(text: string): string {
  let out = text;
  for (const rule of RULES) {
    if (out.includes(rule.from)) out = out.split(rule.from).join(rule.to);
  }
  return out;
}

function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Aplica las correcciones a todos los textos que haya dentro de un valor JSON (listas y objetos). */
function deepMap(value: unknown): unknown {
  if (typeof value === "string") return applyRules(value);
  if (Array.isArray(value)) return value.map(deepMap);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) out[key] = deepMap(inner);
    return out;
  }
  return value;
}

/** Saca de una lista de preguntas frecuentes las que están repetidas. */
function dedupeFaq(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  const questionOf = (item: unknown): string =>
    item && typeof item === "object" && typeof (item as { question?: unknown }).question === "string"
      ? norm((item as { question: string }).question)
      : "";
  const questions = value.map(questionOf);
  const hasArchetypal = questions.some((q) => q.includes("carta natal arquetipica"));
  const seen = new Set<string>();
  return value.filter((item, index) => {
    const q = questions[index];
    if (!q) return true;
    if (seen.has(q)) return false;
    seen.add(q);
    // «¿Qué es la carta natal y para qué me sirve?» repite lo que ya explica «¿Qué es una carta natal arquetípica?».
    if (hasArchetypal && q.startsWith("que es la carta natal y para que me sirve")) return false;
    return true;
  });
}

/** Beneficios del plan (separados por «|»): quita los «Próximamente» y el que repite «contenido Premium». */
function fixBenefits(text: string): string {
  const parts = text.split("|").map((b) => b.trim()).filter(Boolean);
  const hasPremium = parts.some((b) => norm(b) === "acceso a contenido premium");
  return parts
    .filter((b) => !/pr[oó]ximamente/i.test(b))
    .filter((b) => !(hasPremium && norm(b) === "desbloquea el acceso a contenido premium"))
    .join("|");
}

function diffSnippet(before: string, after: string): { before: string; after: string } {
  const max = Math.min(before.length, after.length);
  let start = 0;
  while (start < max && before[start] === after[start]) start++;
  let endB = before.length;
  let endA = after.length;
  while (endB > start && endA > start && before[endB - 1] === after[endA - 1]) {
    endB--;
    endA--;
  }
  const pad = 40;
  const from = Math.max(0, start - pad);
  const cut = (text: string, end: number) =>
    (from > 0 ? "…" : "") + text.slice(from, Math.min(text.length, end + pad)) + (end + pad < text.length ? "…" : "");
  return { before: cut(before, endB), after: cut(after, endA) };
}

type Rec = Record<string, unknown>;

function fixRecord(
  kind: TextChange["kind"],
  id: string,
  name: string,
  rec: Rec,
  opts: { strings: string[]; lists?: string[]; json?: string[]; faq?: string[]; benefits?: string[] }
): { data: Rec; changes: TextChange[] } {
  const data: Rec = {};
  const changes: TextChange[] = [];
  const note = (field: string, before: unknown, after: unknown) => {
    const a = typeof before === "string" ? before : JSON.stringify(before);
    const b = typeof after === "string" ? after : JSON.stringify(after);
    if (a === b) return;
    data[field] = after;
    const snippet = diffSnippet(a, b);
    changes.push({ kind, id, name, field, before: snippet.before, after: snippet.after });
  };

  for (const field of opts.strings) {
    const value = rec[field];
    if (typeof value !== "string") continue;
    let next = applyRules(value);
    if (opts.benefits?.includes(field)) next = fixBenefits(next);
    note(field, value, next);
  }
  for (const field of opts.lists ?? []) {
    const value = rec[field];
    if (Array.isArray(value)) note(field, value, value.map((v) => (typeof v === "string" ? applyRules(v) : v)));
  }
  for (const field of opts.json ?? []) {
    const value = rec[field];
    if (value === null || value === undefined) continue;
    let next = deepMap(value);
    if (opts.faq?.includes(field)) next = dedupeFaq(next);
    note(field, value, next);
  }
  return { data, changes };
}

export async function runTextFixes(apply: boolean): Promise<TextChange[]> {
  const all: TextChange[] = [];

  const services = await prisma.readingService.findMany();
  for (const s of services) {
    const { data, changes } = fixRecord("Lectura", s.id, s.name, s as unknown as Rec, {
      strings: ["name", "eyebrow", "summary", "description", "idealFor", "cta", "pdfNote", "metaTitle", "metaDescription"],
      lists: ["includes"],
      json: ["faq"],
      faq: ["faq"],
    });
    all.push(...changes);
    if (apply && changes.length > 0) {
      await prisma.readingService.update({ where: { id: s.id }, data: data as Prisma.ReadingServiceUpdateInput });
    }
  }

  const products = await prisma.product.findMany();
  for (const p of products) {
    const { data, changes } = fixRecord("Producto", p.id, p.title, p as unknown as Rec, {
      strings: ["title", "description", "audienceText", "metaTitle", "metaDescription", "variantLabel"],
      json: ["faq", "contentHighlights"],
      faq: ["faq"],
    });
    all.push(...changes);
    if (apply && changes.length > 0) {
      await prisma.product.update({ where: { id: p.id }, data: data as Prisma.ProductUpdateInput });
    }
  }

  const plans = await prisma.membershipPlan.findMany();
  for (const plan of plans) {
    const { data, changes } = fixRecord("Plan", plan.id, plan.name, plan as unknown as Rec, {
      strings: ["name", "description", "benefits"],
      benefits: ["benefits"],
    });
    all.push(...changes);
    if (apply && changes.length > 0) {
      await prisma.membershipPlan.update({ where: { id: plan.id }, data: data as Prisma.MembershipPlanUpdateInput });
    }
  }

  return all;
}

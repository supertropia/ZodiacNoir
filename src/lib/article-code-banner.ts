// Banner del final de los artículos: «Si llegaste hasta aquí, tienes un X % de descuento». Se guarda como un texto JSON
// en los ajustes del sitio (SiteSetting) y muestra un código de descuento que ya existe. Se oculta solo cuando
// ese código se apaga, vence o se agota.

import { prisma, safeQuery } from "@/lib/prisma";
import { codeAvailability } from "@/lib/discount-code-shared";
import { BANNER_TEXT_LIMITS, DEFAULT_BANNER_TEXT, DEFAULT_BANNER_TITLE } from "@/lib/article-code-banner-shared";

export { BANNER_TEXT_LIMITS, DEFAULT_BANNER_TEXT, DEFAULT_BANNER_TITLE };

const KEY = "article_code_banner";

export type ArticleCodeBannerSetting = {
  enabled: boolean;
  /** Id del código elegido (DiscountCode). */
  codeId: string;
  title: string;
  /** Puede llevar {porcentaje}, que se reemplaza por el descuento real del código. */
  text: string;
};

export const EMPTY_BANNER_SETTING: ArticleCodeBannerSetting = {
  enabled: false,
  codeId: "",
  title: DEFAULT_BANNER_TITLE,
  text: DEFAULT_BANNER_TEXT,
};

function asText(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function parse(raw: string | null | undefined): ArticleCodeBannerSetting {
  if (!raw) return { ...EMPTY_BANNER_SETTING };
  try {
    const d = JSON.parse(raw) as Record<string, unknown>;
    return {
      enabled: d.enabled === true,
      codeId: asText(d.codeId, 60),
      title: asText(d.title, BANNER_TEXT_LIMITS.title) || DEFAULT_BANNER_TITLE,
      text: asText(d.text, BANNER_TEXT_LIMITS.text) || DEFAULT_BANNER_TEXT,
    };
  } catch {
    return { ...EMPTY_BANNER_SETTING };
  }
}

export async function getArticleCodeBannerSetting(): Promise<ArticleCodeBannerSetting> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: KEY } }));
    return parse(row?.value);
  } catch {
    return { ...EMPTY_BANNER_SETTING };
  }
}

export async function saveArticleCodeBannerSetting(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!input || typeof input !== "object") return { ok: false, error: "No pudimos leer los datos." };
  const b = input as Record<string, unknown>;
  const enabled = b.enabled === true;
  const codeId = asText(b.codeId, 60).trim();
  const title = asText(b.title, BANNER_TEXT_LIMITS.title).trim() || DEFAULT_BANNER_TITLE;
  const text = asText(b.text, BANNER_TEXT_LIMITS.text).trim() || DEFAULT_BANNER_TEXT;

  if (enabled) {
    if (!codeId) return { ok: false, error: "Elige el código que va a mostrar el banner." };
    const exists = await prisma.discountCode.findUnique({ where: { id: codeId }, select: { id: true } });
    if (!exists) return { ok: false, error: "El código elegido ya no existe." };
  }

  const value = JSON.stringify({ enabled, codeId, title, text } satisfies ArticleCodeBannerSetting);
  await prisma.siteSetting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  return { ok: true };
}

export type PublicArticleCodeBanner = {
  code: string;
  percent: number;
  title: string;
  text: string;
  startsAt: Date | null;
  endsAt: Date | null;
};

/** Lo que ve el público. Ante cualquier duda (apagado, vencido, agotado, sin código), no muestra nada. */
export async function getPublicArticleCodeBanner(): Promise<PublicArticleCodeBanner | null> {
  try {
    const setting = await getArticleCodeBannerSetting();
    if (!setting.enabled || !setting.codeId) return null;
    const code = await safeQuery(() => prisma.discountCode.findUnique({ where: { id: setting.codeId } }));
    if (!code || codeAvailability(code) !== "active") return null;
    return {
      code: code.code,
      percent: code.percent,
      title: setting.title,
      text: setting.text.replace(/\{porcentaje\}/gi, String(code.percent)),
      startsAt: code.startsAt,
      endsAt: code.endsAt,
    };
  } catch {
    return null;
  }
}

import { parseOptionalUrl } from "@/lib/media";
import { slugify } from "@/lib/slugify";
import { isValidGiftSlug } from "@/lib/gift";

export type GiftData = {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string | null;
  fileUrl: string;
  buttonText: string;
  published: boolean;
};

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Valida y limpia lo que llega del formulario del panel. Devuelve el error ya escrito en español si algo no sirve. */
export function parseGiftInput(body: unknown): { ok: true; data: GiftData } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;

  const title = text(b.title, 140);
  if (!title) return { ok: false, error: "Escribe el título del regalo." };

  const slug = text(b.slug, 80) ? slugify(text(b.slug, 80)) : slugify(title).slice(0, 80);
  if (!isValidGiftSlug(slug)) {
    return { ok: false, error: "La dirección del regalo debe tener al menos 3 letras o números (se escribe sola a partir del título)." };
  }

  const file = parseOptionalUrl(b.fileUrl);
  if (!file.ok || !file.url) return { ok: false, error: "Sube el PDF del regalo: es lo que se envía por correo." };

  const image = parseOptionalUrl(b.imageUrl);
  if (!image.ok) return { ok: false, error: "La dirección de la imagen no es válida." };

  return {
    ok: true,
    data: {
      slug,
      title,
      subtitle: text(b.subtitle, 240),
      description: typeof b.description === "string" ? b.description.trim().slice(0, 4000) : "",
      imageUrl: image.url,
      fileUrl: file.url,
      buttonText: text(b.buttonText, 40) || "Quiero mi regalo",
      published: b.published === true,
    },
  };
}

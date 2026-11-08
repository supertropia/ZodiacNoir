// Ayudas para videos de YouTube: se acepta el link tal como se copia del navegador o del celular.

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** Devuelve el identificador del video (11 caracteres) o null si el link no es de YouTube. */
export function parseYoutubeId(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, "").toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be") {
    id = url.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else {
      const match = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
      id = match ? match[1] : null;
    }
  }
  return id && ID_RE.test(id) ? id : null;
}

/** Link limpio para guardar en la base de datos. */
export function canonicalYoutubeUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function youtubeThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function youtubeEmbedUrl(id: string, autoplay = false): string {
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0${autoplay ? "&autoplay=1" : ""}`;
}

/** Valida el campo del formulario: vacío es válido (sin video). */
export function normalizeVideoField(input: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (typeof input !== "string" || !input.trim()) return { ok: true, value: null };
  const id = parseYoutubeId(input);
  if (!id) return { ok: false, error: "El link del video no parece ser de YouTube. Copia la dirección completa desde YouTube." };
  return { ok: true, value: canonicalYoutubeUrl(id) };
}

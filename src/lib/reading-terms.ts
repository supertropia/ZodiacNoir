// Condiciones del servicio de lecturas (PDF legal) y mensaje de recepción editable.
// Se guardan en la tabla SiteSetting, así que no hace falta crear tablas nuevas.
// Si la base falla, las condiciones figuran como "no publicadas" y la compra sigue funcionando.

import { prisma, safeQuery } from "@/lib/prisma";
import { DEFAULT_RECEPTION_MESSAGE, RECEPTION_MESSAGE_MAX, type ReadingTerms } from "@/lib/reading-terms-shared";

const TERMS_KEY = "reading_terms";
const MESSAGE_KEY = "reading_reception_message";

type StoredTerms = { url: string; name: string; version: number; updatedAt: string };

async function readStored(): Promise<StoredTerms | null> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: TERMS_KEY } }));
    if (!row) return null;
    const data = JSON.parse(row.value) as Partial<StoredTerms>;
    if (typeof data.version !== "number") return null;
    return {
      url: typeof data.url === "string" ? data.url : "",
      name: typeof data.name === "string" ? data.name : "",
      version: data.version,
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

async function writeStored(value: StoredTerms): Promise<void> {
  const text = JSON.stringify(value);
  await prisma.siteSetting.upsert({
    where: { key: TERMS_KEY },
    update: { value: text },
    create: { key: TERMS_KEY, value: text },
  });
}

/** El PDF de condiciones vigente, o null si todavía no hay ninguno publicado. */
export async function getReadingTerms(): Promise<ReadingTerms | null> {
  const stored = await readStored();
  if (!stored || !stored.url) return null;
  return stored;
}

/** Publica un PDF nuevo: la versión sube en uno (aunque antes se hayan quitado las condiciones). */
export async function saveReadingTerms(url: string, name: string): Promise<ReadingTerms> {
  const previous = await readStored();
  const next: StoredTerms = {
    url,
    name,
    version: (previous?.version ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  await writeStored(next);
  return next;
}

/** Quita las condiciones publicadas. Se conserva el número de versión para que la siguiente no lo repita. */
export async function clearReadingTerms(): Promise<void> {
  const previous = await readStored();
  if (!previous) return;
  await writeStored({ url: "", name: "", version: previous.version, updatedAt: new Date().toISOString() });
}

/** El mensaje de recepción guardado, o el texto original si nunca se editó. */
export async function getReceptionMessage(): Promise<{ text: string; isDefault: boolean }> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: MESSAGE_KEY } }));
    const text = row?.value?.trim();
    if (text) return { text: text.slice(0, RECEPTION_MESSAGE_MAX), isDefault: false };
  } catch {
    // Si la base falla se usa el texto original: el correo de la clienta nunca debe quedar sin mensaje.
  }
  return { text: DEFAULT_RECEPTION_MESSAGE, isDefault: true };
}

export async function saveReceptionMessage(text: string): Promise<void> {
  await prisma.siteSetting.upsert({
    where: { key: MESSAGE_KEY },
    update: { value: text },
    create: { key: MESSAGE_KEY, value: text },
  });
}

export async function resetReceptionMessage(): Promise<void> {
  await prisma.siteSetting.deleteMany({ where: { key: MESSAGE_KEY } });
}

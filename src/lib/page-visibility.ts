import { prisma, safeQuery } from "@/lib/prisma";
import {
  type PageKey,
  type PageMode,
  isPageMode,
  isPageOpen,
} from "@/lib/page-visibility-shared";

// Visibilidad de páginas (lecturas, comunidad): lectura y escritura en la base de datos.
//
// No hay ninguna tarea automática que "abra" la página: se compara la hora de apertura con la hora
// actual EN CADA VISITA (todas las páginas son dinámicas, no se guardan copias). Por eso la página se
// abre en el segundo exacto de la hora elegida.

export type PageState = {
  key: PageKey;
  mode: PageMode;
  publishAt: Date | null;
  /** ¿Está abierta para el público ahora mismo? */
  live: boolean;
  notifiedFor: Date | null;
};

// Qué pasa si una página nunca se configuró desde el panel:
//   - Comunidad ya estaba abierta antes de existir este control: sigue abierta.
//   - Cursos y Carrito nacen ocultos: no se ven hasta que se abran desde el panel (Visibilidad).
//   - Lecturas se manejaba con el interruptor anterior ("readings_enabled"): se respeta ese valor.
const LEGACY_READINGS_KEY = "readings_enabled";

async function defaultMode(key: PageKey): Promise<PageMode> {
  if (key === "comunidad") return "visible";
  if (key === "cursos" || key === "carrito") return "hidden";
  const legacy = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: LEGACY_READINGS_KEY } }));
  return legacy?.value === "true" ? "visible" : "hidden";
}

export async function getPageState(key: PageKey, now: Date = new Date()): Promise<PageState> {
  try {
    const row = await safeQuery(() => prisma.pageVisibility.findUnique({ where: { key } }));
    if (row && isPageMode(row.mode)) {
      return {
        key,
        mode: row.mode,
        publishAt: row.publishAt,
        live: isPageOpen(row.mode, row.publishAt, now),
        notifiedFor: row.notifiedFor,
      };
    }
    const mode = await defaultMode(key);
    return { key, mode, publishAt: null, live: isPageOpen(mode, null, now), notifiedFor: null };
  } catch {
    // Si la base falla: lecturas queda oculta (ante la duda no se vende), comunidad sigue como estaba.
    const live = key === "comunidad";
    return { key, mode: live ? "visible" : "hidden", publishAt: null, live, notifiedFor: null };
  }
}

export async function isPageLive(key: PageKey): Promise<boolean> {
  return (await getPageState(key)).live;
}

export async function savePageVisibility(key: PageKey, mode: PageMode, publishAt: Date | null): Promise<void> {
  const data = {
    mode,
    publishAt: mode === "scheduled" ? publishAt : null,
    // Cada vez que se guarda, el aviso "ya se publicó" queda pendiente para la nueva hora.
    notifiedFor: null,
  };
  await prisma.pageVisibility.upsert({
    where: { key },
    update: data,
    create: { key, ...data },
  });
}

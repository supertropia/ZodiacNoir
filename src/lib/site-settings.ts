import { prisma, safeQuery } from "@/lib/prisma";
import { getPageState, savePageVisibility } from "@/lib/page-visibility";

/**
 * ¿Están visibles las lecturas para el público?
 * Se decide con el control de visibilidad del panel (Visible / Oculta / Programada).
 * Si nunca se configuró, se usa el interruptor anterior; si la base falla, devuelve false:
 * ante la duda, el servicio queda oculto.
 */
export async function getReadingsEnabled(): Promise<boolean> {
  return (await getPageState("lecturas")).live;
}

/** Se conserva por compatibilidad con la ruta anterior: abre o cierra las lecturas sin programación. */
export async function setReadingsEnabled(enabled: boolean): Promise<void> {
  await savePageVisibility("lecturas", enabled ? "visible" : "hidden", null);
}

const PAYPAL_KEY = "paypal_enabled";

/**
 * ¿Están visibles los botones de PayPal para el público?
 * Si nunca se activaron (no hay registro) o si la base falla, devuelve false:
 * ante la duda, quedan ocultos y solo los ve la administración.
 */
export async function getPaypalEnabled(): Promise<boolean> {
  try {
    const row = await safeQuery(() => prisma.siteSetting.findUnique({ where: { key: PAYPAL_KEY } }));
    return row?.value === "true";
  } catch {
    return false;
  }
}

export async function setPaypalEnabled(enabled: boolean): Promise<void> {
  const value = enabled ? "true" : "false";
  await prisma.siteSetting.upsert({
    where: { key: PAYPAL_KEY },
    update: { value },
    create: { key: PAYPAL_KEY, value },
  });
}

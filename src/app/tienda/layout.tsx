import type { ReactNode } from "react";
import { getActiveStoreTheme } from "@/lib/store-theme-settings";
import { StoreThemeShell } from "@/components/store/StoreThemeShell";

export const dynamic = "force-dynamic";

// Aplica la plantilla de temporada (Black Friday, Navidad…) a toda la tienda: el listado, las categorías y cada ficha.
// Si no hay ninguna plantilla vigente, la tienda se ve exactamente como siempre.
export default async function TiendaLayout({ children }: { children: ReactNode }) {
  const theme = await getActiveStoreTheme();
  return <StoreThemeShell theme={theme}>{children}</StoreThemeShell>;
}

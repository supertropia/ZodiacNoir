import type { ReactNode } from "react";
import { THEME_OVERRIDE_CSS, themeContainerStyle, type StoreTheme } from "@/lib/store-themes";

/**
 * Envuelve toda la tienda con la plantilla de temporada elegida en el panel (Admin › Campañas).
 * Sin plantilla, muestra la tienda tal cual, sin ningún cambio.
 *
 * Solo cambia colores, fondo y la franja decorativa de arriba. Los botones de Mercado Pago y PayPal
 * tienen sus colores fijos y la plantilla no los toca.
 */
export function StoreThemeShell({ theme, children }: { theme: StoreTheme | null; children: ReactNode }) {
  if (!theme) return <>{children}</>;
  return (
    <div className="store-themed" data-store-theme={theme.id} style={themeContainerStyle(theme)}>
      <style dangerouslySetInnerHTML={{ __html: THEME_OVERRIDE_CSS }} />
      <div aria-hidden="true" className="h-2 w-full" style={{ background: theme.strip }} />
      {children}
    </div>
  );
}

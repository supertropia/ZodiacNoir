// Plantillas de temporada para la tienda (Black Friday, Navidad, San Valentín, Pascuas…).
//
// Cada plantilla cambia los colores, el fondo decorativo y la franja de arriba de TODA la tienda (/tienda y sus fichas).
// No toca los botones de pago: Mercado Pago y PayPal conservan siempre los colores de su marca.
//
// Este archivo no usa la base de datos: lo pueden importar tanto el panel como la tienda.
// Todos los pares de colores (texto sobre fondo, texto sobre botón) cumplen contraste mínimo 4,5:1 para leer bien.

import type { CSSProperties } from "react";

export type MotifKey =
  | "heart" | "spark" | "snow" | "egg" | "moon" | "flower" | "bolt" | "percent"
  | "venus" | "ghost" | "sun" | "leaf" | "dot" | "bar" | "line";

export type ThemeColors = {
  bg: string; surface: string; surface2: string; line: string;
  /** Color de los botones y etiquetas rellenos. */
  gold: string; goldBright: string;
  /** Texto principal y secundario. */
  pale: string; dim: string;
  wine: string; wineBright: string;
  star: string; accent: string;
};

export type StoreTheme = {
  id: string;
  name: string;
  /** Para qué ocasión sirve (se muestra en el panel). */
  occasion: string;
  /** true = fondo oscuro. */
  dark: boolean;
  colors: ThemeColors;
  /** Color de los textos de acento (enlaces, etiquetas) sobre el fondo. */
  accentText: string;
  /** Color del texto que va sobre los botones rellenos. */
  onGold: string;
  /** Adornos del fondo: [motivo, x, y, tamaño, giro] dentro de un cuadro de 240 × 240 que se repite. */
  motifs: [MotifKey, number, number, number, number][];
  /** Franja decorativa de 8 px en la parte de arriba de la tienda. */
  strip: string;
};

export const STORE_THEMES: StoreTheme[] = [
  {
    id: "black-friday",
    name: "Black Friday",
    occasion: "Amarillo intenso con negro: el día de las grandes ofertas.",
    dark: false,
    colors: { bg: "#FFD93B", surface: "#FFF6C7", surface2: "#FFEB85", line: "#0A0A0A", gold: "#0A0A0A", goldBright: "#2A2A2A", pale: "#0A0A0A", dim: "#4A3F00", wine: "#B3001B", wineBright: "#B3001B", star: "#0A0A0A", accent: "#0A0A0A" },
    accentText: "#7A0012",
    onGold: "#FFD93B",
    motifs: [["percent", 30, 40, 30, -10],["bolt", 150, 30, 26, 12],["percent", 190, 130, 34, 8],["bolt", 70, 150, 24, -14],["spark", 120, 200, 16, 0],["percent", 20, 205, 22, 0]],
    strip: "#0A0A0A",
  },
  {
    id: "cyber",
    name: "Cyber Monday y Hot Sale",
    occasion: "Azul eléctrico y cian para ofertas relámpago online.",
    dark: true,
    colors: { bg: "#070B1F", surface: "#101736", surface2: "#19224A", line: "#2B3772", gold: "#00E5FF", goldBright: "#5CF0FF", pale: "#EEF7FF", dim: "#B7C4E8", wine: "#7A1F4D", wineBright: "#FF8FB8", star: "#FF2E93", accent: "#00E5FF" },
    accentText: "#5CF0FF",
    onGold: "#04121F",
    motifs: [["bolt", 40, 40, 30, -8],["spark", 150, 36, 18, 0],["bolt", 190, 140, 26, 14],["percent", 90, 150, 26, 6],["spark", 30, 200, 14, 0],["spark", 210, 40, 12, 0]],
    strip: "linear-gradient(90deg, #00E5FF, #7C4DFF, #FF2E93)",
  },
  {
    id: "navidad",
    name: "Navidad",
    occasion: "Rojo, verde y blanco cálido, con copos de nieve.",
    dark: false,
    colors: { bg: "#FBF5EA", surface: "#FFFFFF", surface2: "#F3E7D3", line: "#E3D2B5", gold: "#C62828", goldBright: "#D63A3A", pale: "#14301F", dim: "#4D5E52", wine: "#8E1B1B", wineBright: "#A61C1C", star: "#2E7D32", accent: "#2E7D32" },
    accentText: "#B71C1C",
    onGold: "#FFFFFF",
    motifs: [["snow", 36, 44, 30, 0],["spark", 150, 34, 14, 0],["snow", 196, 120, 26, 15],["spark", 80, 140, 12, 0],["snow", 110, 200, 22, -10],["spark", 20, 200, 12, 0]],
    strip: "linear-gradient(90deg, #B71C1C, #E8B84A, #2E7D32, #E8B84A, #B71C1C)",
  },
  {
    id: "fin-de-ano",
    name: "Fin de año y Año Nuevo",
    occasion: "Azul noche con dorado y plata, como una brindis de medianoche.",
    dark: true,
    colors: { bg: "#0B1230", surface: "#141C45", surface2: "#1D275C", line: "#323E7A", gold: "#E8C55B", goldBright: "#F3D77F", pale: "#F4F1E6", dim: "#BDC3E0", wine: "#7A2E4A", wineBright: "#FF9DB5", star: "#C0C8E8", accent: "#E8C55B" },
    accentText: "#F0D071",
    onGold: "#0B1230",
    motifs: [["spark", 36, 44, 24, 0],["dot", 120, 40, 5, 0],["spark", 190, 70, 16, 0],["bar", 70, 130, 10, 30],["dot", 160, 150, 6, 0],["spark", 110, 205, 20, 0],["bar", 205, 195, 9, -25],["dot", 20, 190, 4, 0]],
    strip: "linear-gradient(90deg, #E8C55B, #F4F1E6, #C0C8E8, #E8C55B)",
  },
  {
    id: "reyes",
    name: "Reyes Magos",
    occasion: "Púrpura profundo y dorado, con la estrella que guía.",
    dark: true,
    colors: { bg: "#1E0F36", surface: "#2C1A4D", surface2: "#3A2463", line: "#54397F", gold: "#F2B63D", goldBright: "#FFCB5E", pale: "#FBF3E0", dim: "#CDBFE3", wine: "#8A2347", wineBright: "#FF9FBA", star: "#F2B63D", accent: "#F2B63D" },
    accentText: "#F5C25A",
    onGold: "#1E0F36",
    motifs: [["spark", 40, 44, 34, 0],["spark", 160, 30, 16, 0],["dot", 110, 100, 5, 0],["spark", 200, 130, 22, 0],["moon", 70, 160, 24, -20],["spark", 150, 205, 14, 0],["dot", 20, 120, 4, 0]],
    strip: "linear-gradient(90deg, #F2B63D, #8A2347, #F2B63D)",
  },
  {
    id: "san-valentin",
    name: "San Valentín",
    occasion: "Rojos y rosas, corazones y Venus para los enamorados.",
    dark: false,
    colors: { bg: "#FFF1F3", surface: "#FFFFFF", surface2: "#FFE0E6", line: "#F7C1CC", gold: "#D81B60", goldBright: "#C2185B", pale: "#4A0F22", dim: "#7A4152", wine: "#9C1239", wineBright: "#B0123F", star: "#F06292", accent: "#E91E63" },
    accentText: "#B0124A",
    onGold: "#FFFFFF",
    motifs: [["heart", 34, 44, 28, -14],["heart", 150, 34, 18, 10],["heart", 196, 120, 26, 14],["venus", 84, 130, 24, 0],["heart", 30, 196, 20, 8],["spark", 140, 196, 14, 0]],
    strip: "linear-gradient(90deg, #D81B60, #F8BBD0, #D81B60)",
  },
  {
    id: "dia-mujer",
    name: "Día de la Mujer",
    occasion: "Lila y violeta con el símbolo de Venus.",
    dark: false,
    colors: { bg: "#F6F0FB", surface: "#FFFFFF", surface2: "#EBDDF6", line: "#D8C0EC", gold: "#7B2CBF", goldBright: "#9140D6", pale: "#2A0F45", dim: "#5B4573", wine: "#8E1B54", wineBright: "#A5185F", star: "#B45CE0", accent: "#9C4DCC" },
    accentText: "#6A1FAE",
    onGold: "#FFFFFF",
    motifs: [["venus", 34, 44, 30, 0],["flower", 150, 40, 22, 0],["venus", 196, 128, 24, 0],["spark", 90, 140, 14, 0],["flower", 40, 196, 20, 0],["heart", 150, 198, 16, 0]],
    strip: "linear-gradient(90deg, #7B2CBF, #E1BEE7, #7B2CBF)",
  },
  {
    id: "pascuas",
    name: "Pascuas",
    occasion: "Colores pastel con huevos de colores.",
    dark: false,
    colors: { bg: "#F4FBF2", surface: "#FFFFFF", surface2: "#E4F3F8", line: "#CFE6C8", gold: "#F29CC3", goldBright: "#F7B6D4", pale: "#2F2A45", dim: "#5E5878", wine: "#9A2A5A", wineBright: "#A82B63", star: "#FFD54F", accent: "#8FD0A8" },
    accentText: "#A02A66",
    onGold: "#3A1230",
    motifs: [["egg", 34, 44, 28, -12],["egg", 150, 36, 24, 14],["flower", 196, 128, 22, 0],["egg", 84, 140, 22, 8],["leaf", 30, 198, 18, -20],["flower", 150, 198, 18, 0]],
    strip: "linear-gradient(90deg, #F29CC3, #FFD54F, #8FD0A8, #90CAF9)",
  },
  {
    id: "dia-madre",
    name: "Día de la Madre",
    occasion: "Coral y rosa suave, con flores.",
    dark: false,
    colors: { bg: "#FFF4EF", surface: "#FFFFFF", surface2: "#FDE3DA", line: "#F5CABB", gold: "#C93A52", goldBright: "#B02E45", pale: "#4A1D26", dim: "#7B4B54", wine: "#9A2540", wineBright: "#B02545", star: "#F28FA0", accent: "#E8788A" },
    accentText: "#B3283E",
    onGold: "#FFFFFF",
    motifs: [["flower", 34, 44, 30, 0],["heart", 150, 34, 18, 8],["flower", 196, 128, 26, 0],["flower", 84, 140, 20, 0],["heart", 30, 198, 18, -8],["leaf", 150, 198, 18, 20]],
    strip: "linear-gradient(90deg, #C93A52, #F8C9D0, #C93A52)",
  },
  {
    id: "dia-padre",
    name: "Día del Padre",
    occasion: "Azul petróleo y dorado, sobrio y cálido.",
    dark: false,
    colors: { bg: "#EEF4F8", surface: "#FFFFFF", surface2: "#DCE8F0", line: "#BFD3E0", gold: "#1F5F8B", goldBright: "#2B77AB", pale: "#0F2535", dim: "#46606F", wine: "#8A2A2A", wineBright: "#A02F2F", star: "#E0A526", accent: "#E0A526" },
    accentText: "#174B6F",
    onGold: "#FFFFFF",
    motifs: [["spark", 34, 44, 20, 0],["line", 150, 40, 30, 0],["spark", 196, 128, 16, 0],["line", 84, 140, 30, 0],["spark", 36, 198, 14, 0],["line", 160, 198, 26, 0]],
    strip: "linear-gradient(90deg, #1F5F8B, #E0A526, #1F5F8B)",
  },
  {
    id: "halloween",
    name: "Noche de Brujas",
    occasion: "Negro, naranja y violeta, con lunas y fantasmas.",
    dark: true,
    colors: { bg: "#120B1A", surface: "#1E1229", surface2: "#2B1A3A", line: "#44285C", gold: "#FF7A00", goldBright: "#FF9533", pale: "#FDF1E3", dim: "#D2BFD9", wine: "#7A1F3D", wineBright: "#FF8FA8", star: "#9B5DE5", accent: "#9B5DE5" },
    accentText: "#FF9A3C",
    onGold: "#120B1A",
    motifs: [["ghost", 34, 44, 28, -8],["moon", 150, 36, 24, -15],["spark", 196, 128, 14, 0],["ghost", 86, 140, 22, 10],["spark", 36, 198, 12, 0],["moon", 150, 198, 18, 10]],
    strip: "linear-gradient(90deg, #FF7A00, #9B5DE5, #FF7A00)",
  },
  {
    id: "luna-llena",
    name: "Luna llena y eclipses",
    occasion: "Azul nocturno y plata lunar: la plantilla más astrológica.",
    dark: true,
    colors: { bg: "#0B1020", surface: "#141C33", surface2: "#1E2848", line: "#34426B", gold: "#BFD0FF", goldBright: "#DCE6FF", pale: "#F1F4FF", dim: "#B4BFDF", wine: "#6D2A4E", wineBright: "#FF9DBB", star: "#F5E7B5", accent: "#F5E7B5" },
    accentText: "#C7D5FF",
    onGold: "#0B1020",
    motifs: [["moon", 34, 44, 30, -20],["spark", 150, 34, 14, 0],["dot", 196, 100, 4, 0],["moon", 90, 140, 22, 15],["spark", 34, 198, 12, 0],["spark", 160, 198, 18, 0],["dot", 120, 100, 3, 0]],
    strip: "linear-gradient(90deg, #34426B, #F5E7B5, #34426B)",
  },
  {
    id: "primavera",
    name: "Primavera y equinoccio",
    occasion: "Verdes tiernos y flores rosadas.",
    dark: false,
    colors: { bg: "#F5FAEE", surface: "#FFFFFF", surface2: "#E5F1D6", line: "#CFE3B8", gold: "#2E7D4F", goldBright: "#256B42", pale: "#1D3324", dim: "#4F6652", wine: "#A12F5C", wineBright: "#B02F63", star: "#F28AB2", accent: "#F28AB2" },
    accentText: "#25683F",
    onGold: "#FFFFFF",
    motifs: [["flower", 34, 44, 28, 0],["leaf", 150, 36, 22, -15],["flower", 196, 128, 22, 0],["leaf", 84, 140, 20, 30],["flower", 34, 198, 18, 0],["spark", 150, 198, 12, 0]],
    strip: "linear-gradient(90deg, #2E7D4F, #F28AB2, #A5D6A7)",
  },
  {
    id: "verano",
    name: "Verano y solsticio",
    occasion: "Amarillos y naranjas de pleno sol.",
    dark: false,
    colors: { bg: "#FFF8E7", surface: "#FFFFFF", surface2: "#FFE9B8", line: "#F5D58A", gold: "#E8590C", goldBright: "#F2711F", pale: "#33200A", dim: "#6B5230", wine: "#9C2B1B", wineBright: "#B3301F", star: "#F5B700", accent: "#F5B700" },
    accentText: "#B33F00",
    onGold: "#2B1500",
    motifs: [["sun", 34, 44, 30, 0],["spark", 150, 34, 14, 0],["sun", 196, 128, 22, 0],["leaf", 84, 140, 18, -30],["spark", 34, 198, 12, 0],["sun", 150, 198, 18, 0]],
    strip: "linear-gradient(90deg, #E8590C, #F5B700, #E8590C)",
  },
];

/** Colores del banner automático de cada evento (fondo, texto y etiquetas de porcentaje). */
export type ThemeBanner = { bg: string; text: string; chipBg: string; chipText: string; font?: string; upper?: boolean };

const THEME_BANNERS: Record<string, ThemeBanner> = {
  "black-friday": { bg: "linear-gradient(135deg, #FFD93B, #FFC400)", text: "#0A0A0A", chipBg: "#0A0A0A", chipText: "#FFD93B", font: "Arial, Helvetica, sans-serif", upper: true },
  cyber: { bg: "linear-gradient(135deg, #0B1030, #2A0B5E 60%, #5E0B6B)", text: "#FFFFFF", chipBg: "#00E5FF", chipText: "#04121F" },
  navidad: { bg: "linear-gradient(180deg, #0F3B26, #17613B)", text: "#FFF8EC", chipBg: "#C62828", chipText: "#FFFFFF" },
  "fin-de-ano": { bg: "linear-gradient(180deg, #070C26, #1B1F5E)", text: "#F4F1E6", chipBg: "#E8C55B", chipText: "#0B1230" },
  reyes: { bg: "linear-gradient(180deg, #1E0F36, #4A2275)", text: "#FBF3E0", chipBg: "#F2B63D", chipText: "#1E0F36" },
  "san-valentin": { bg: "linear-gradient(180deg, #FFD6E0, #FFB3C7)", text: "#5A0F2A", chipBg: "#B0124A", chipText: "#FFFFFF" },
  "dia-mujer": { bg: "linear-gradient(180deg, #EBD5FA, #F8D6EA)", text: "#3A0F5C", chipBg: "#6A1FAE", chipText: "#FFFFFF" },
  pascuas: { bg: "linear-gradient(180deg, #D9F2E4, #FFF3C9)", text: "#2F2A45", chipBg: "#A02A66", chipText: "#FFFFFF" },
  "dia-madre": { bg: "linear-gradient(180deg, #FFD9D0, #FFC2CE)", text: "#4A1D26", chipBg: "#B3283E", chipText: "#FFFFFF" },
  "dia-padre": { bg: "linear-gradient(180deg, #CFE3F2, #9FC3E0)", text: "#0F2535", chipBg: "#174B6F", chipText: "#FFFFFF" },
  halloween: { bg: "linear-gradient(180deg, #1B0F26, #3A1750)", text: "#FDF1E3", chipBg: "#FF7A00", chipText: "#120B1A" },
  "luna-llena": { bg: "linear-gradient(180deg, #070B1C, #1B2748)", text: "#F1F4FF", chipBg: "#BFD0FF", chipText: "#0B1020" },
  primavera: { bg: "linear-gradient(180deg, #E6F5D3, #FDE3EE)", text: "#1D3324", chipBg: "#25683F", chipText: "#FFFFFF" },
  verano: { bg: "linear-gradient(180deg, #FFE08A, #FFB35C)", text: "#33200A", chipBg: "#B33F00", chipText: "#FFFFFF" },
};

export function getThemeBanner(themeId: string): ThemeBanner {
  return THEME_BANNERS[themeId] ?? { bg: "linear-gradient(180deg, #222, #111)", text: "#FFFFFF", chipBg: "#FFFFFF", chipText: "#111111" };
}

export function getStoreTheme(id: string | null | undefined): StoreTheme | null {
  return STORE_THEMES.find((t) => t.id === id) ?? null;
}

function rgbTriplet(hex: string): string {
  const h = hex.replace("#", "");
  return `${parseInt(h.slice(0, 2), 16)} ${parseInt(h.slice(2, 4), 16)} ${parseInt(h.slice(4, 6), 16)}`;
}

/** Variables de color que reemplazan a las del sitio dentro de la tienda (mismos nombres que globals.css). */
export function themeCssVars(theme: StoreTheme): Record<string, string> {
  const c = theme.colors;
  return {
    "--c-bg": rgbTriplet(c.bg),
    "--c-surface": rgbTriplet(c.surface),
    "--c-surface2": rgbTriplet(c.surface2),
    "--c-line": rgbTriplet(c.line),
    "--c-gold": rgbTriplet(c.gold),
    "--c-gold-bright": rgbTriplet(c.goldBright),
    "--c-pale": rgbTriplet(c.pale),
    "--c-dim": rgbTriplet(c.dim),
    "--c-wine": rgbTriplet(c.wine),
    "--c-wine-bright": rgbTriplet(c.wineBright),
    "--c-star": rgbTriplet(c.star),
    "--c-moonstar": rgbTriplet(c.bg),
    "--c-accent": rgbTriplet(c.accent),
    "--c-focus": rgbTriplet(c.accent),
    "--t-accent-text": theme.accentText,
    "--t-on-gold": theme.onGold,
  };
}

const MOTIFS: Record<MotifKey, (c: string) => string> = {
  heart: (c) => `<path fill="${c}" d="M12 21s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.4-7 10-7 10z"/>`,
  spark: (c) => `<path fill="${c}" d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/>`,
  snow: (c) =>
    `<g fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 4L12 6.5 14.5 4M9.5 20L12 17.5l2.5 2.5"/></g>`,
  egg: (c) =>
    `<path fill="${c}" d="M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11z"/><path d="M5.2 14l2.2-2 2.2 2 2.2-2 2.2 2 2.2-2 2.2 2" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.4"/>`,
  moon: (c) => `<path fill="${c}" d="M15 3a9 9 0 1 0 6 14A8 8 0 0 1 15 3z"/>`,
  flower: (c) =>
    `<g fill="${c}"><circle cx="12" cy="6" r="3.4"/><circle cx="18" cy="10.4" r="3.4"/><circle cx="15.7" cy="17.6" r="3.4"/><circle cx="8.3" cy="17.6" r="3.4"/><circle cx="6" cy="10.4" r="3.4"/></g><circle cx="12" cy="12" r="2.4" fill="#fff" fill-opacity=".8"/>`,
  bolt: (c) => `<path fill="${c}" d="M13 2L4 14h6l-1 8 9-12h-6z"/>`,
  percent: (c) =>
    `<g fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M19 5L5 19"/></g>`,
  venus: (c) =>
    `<g fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="9" r="5"/><path d="M12 14v8M8.5 18.5h7"/></g>`,
  ghost: (c) =>
    `<path fill="${c}" d="M12 3a7 7 0 0 0-7 7v11l2.3-2 2.3 2 2.4-2 2.4 2 2.3-2 2.3 2V10a7 7 0 0 0-7-7z"/><circle cx="9.5" cy="10.5" r="1.3" fill="#000" fill-opacity=".55"/><circle cx="14.5" cy="10.5" r="1.3" fill="#000" fill-opacity=".55"/>`,
  sun: (c) =>
    `<g fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></g>`,
  leaf: (c) => `<path fill="${c}" d="M4 20C4 10 10 4 20 4c0 10-6 16-16 16z"/>`,
  dot: (c) => `<circle cx="12" cy="12" r="6" fill="${c}"/>`,
  bar: (c) => `<rect x="9" y="2" width="6" height="20" rx="3" fill="${c}"/>`,
  line: (c) => `<path d="M2 22L22 2" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`,
};

/** Fondo decorativo (SVG que se repite) en el color de acento de la plantilla, muy suave para no molestar la lectura. */
export function themePatternUrl(theme: StoreTheme): string {
  const color = theme.colors.accent;
  const opacity = theme.dark ? 0.13 : 0.17;
  const items = theme.motifs
    .map(([key, x, y, size, rot]) => {
      const scale = size / 24;
      return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale}) translate(-12 -12)">${MOTIFS[key](color)}</g>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><g opacity="${opacity}">${items}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Estilo del contenedor de la tienda: variables de color, fondo y adornos. Se usa también en la vista previa del panel. */
export function themeContainerStyle(theme: StoreTheme): CSSProperties {
  const c = theme.colors;
  const glow = `radial-gradient(ellipse 70% 40% at 50% 0%, ${c.accent}26, transparent 70%)`;
  return {
    ...(themeCssVars(theme) as CSSProperties),
    backgroundColor: c.bg,
    backgroundImage: `${glow}, ${themePatternUrl(theme)}`,
    backgroundSize: "auto, 240px 240px",
    color: c.pale,
  };
}

/**
 * Reglas que hacen que los textos de acento y los textos sobre botones usen los colores de la plantilla
 * (el sitio los fija a mano en el tema claro). Solo afectan dentro de la tienda con plantilla.
 * No incluyen los botones de pago: tienen sus colores propios y no se tocan.
 */
export const THEME_OVERRIDE_CSS = `
html[data-theme] .store-themed .text-gold,
html[data-theme] .store-themed .hover\\:text-gold:hover,
html[data-theme] .store-themed .group:hover .group-hover\\:text-gold { color: var(--t-accent-text); }
html[data-theme] .store-themed .text-gold-bright,
html[data-theme] .store-themed .hover\\:text-gold-bright:hover { color: var(--t-accent-text); }
html[data-theme] .store-themed .bg-gold.text-noir-bg,
html[data-theme] .store-themed .hover\\:text-noir-bg:hover { color: var(--t-on-gold); }
.store-themed ::selection { background: rgb(var(--c-accent)); color: var(--t-on-gold); }
`;

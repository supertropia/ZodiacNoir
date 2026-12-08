// Los tres botones de la tienda, con el mismo estilo que la portada: terracota para comprar, contorno oscuro para lo secundario
// y mostaza clara para la muestra gratis. Así todos los botones tienen el mismo alto, la misma forma y la misma letra.
const BASE =
  "focus-ring inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-6 py-3 text-center font-ui text-sm font-bold uppercase tracking-[0.08em] transition";

/** Comprar o pedir: el botón principal. */
export const BTN_PRIMARY = `${BASE} bg-[#D9694A] text-[#101A33] hover:bg-[#E8805F]`;

/** Acciones secundarias (ver ejemplo, Amazon…): contorno bien marcado, que se lee en modo claro y oscuro. */
export const BTN_SECONDARY = `${BASE} border-2 border-gold-pale text-gold-pale hover:bg-gold-pale hover:text-noir-bg`;

/** Muestra gratis: mostaza clara, para distinguirla del botón de compra. */
export const BTN_SAMPLE = `${BASE} border-2 border-[#E5A93C] bg-[#FBF1DB] text-[#1B2A4A] hover:bg-[#F5E2B5]`;

/** «Ver cómo es por dentro»: violeta con letras turquesa. Va justo debajo de las imágenes de la ficha. */
export const BTN_PEEK = `${BASE} border-2 border-[#43E0D0]/60 bg-[#3A2470] text-[#43E0D0] hover:bg-[#4A2E8C]`;

/** Aviso de beneficio (descuento de miembro, etc.): fondo claro y texto oscuro, con buen contraste. */
export const NOTE_BOX = "rounded-xl border-2 border-[#E5A93C]/70 bg-[#FBF1DB] px-4 py-3 font-ui text-sm leading-relaxed text-[#1B2A4A]";

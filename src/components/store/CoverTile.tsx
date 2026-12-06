// Portada de producto presentada como en la portada del sitio: fondo de color con degradé, libro inclinado y tablet con la versión digital.
// No tiene lógica propia: se usa en las tarjetas de la tienda y como primera imagen de la ficha.

const GLOW = "radial-gradient(circle at 50% 40%, rgba(255,255,255,0.26), rgba(255,255,255,0) 62%)";

export const TILE_COLORS = [
  `${GLOW}, linear-gradient(160deg, #D9694A, #7A2E1A)`,
  `${GLOW}, linear-gradient(160deg, #E5A93C, #8A5A0C)`,
  `${GLOW}, linear-gradient(160deg, #3B5C94, #1B2A4A)`,
];

/** Un color estable para cada producto (siempre el mismo, en la tarjeta y en la ficha). */
export function tileIndexFor(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) % 9973;
  return h % TILE_COLORS.length;
}

const SIZES = {
  card: { box: "h-[330px]", book: 232, tabletW: 118, tabletH: 164, tabletBottom: 26 },
  hero: { box: "h-[400px] sm:h-[520px]", book: 330, tabletW: 140, tabletH: 196, tabletBottom: 34 },
} as const;

export function CoverTile({
  src,
  alt,
  colorIndex,
  size = "card",
  isNew = false,
  rounded = "rounded-[28px]",
}: {
  src: string;
  alt: string;
  colorIndex: number;
  size?: keyof typeof SIZES;
  isNew?: boolean;
  rounded?: string;
}) {
  const s = SIZES[size];
  return (
    <div
      className={`relative flex ${s.box} items-center justify-center overflow-hidden ${rounded}`}
      style={{ background: TILE_COLORS[colorIndex % TILE_COLORS.length] }}
    >
      {isNew && (
        <span className="absolute left-4 top-4 z-10 rounded-full bg-[#D9694A] px-3 py-1 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-[#101A33]">
          Nuevo
        </span>
      )}
      <div
        className="relative inline-block shrink-0"
        style={{
          height: s.book,
          maxWidth: "62%",
          transform: "perspective(1100px) rotateY(-17deg) rotateX(2deg)",
          filter: "drop-shadow(0 30px 28px rgba(0,0,0,0.55))",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          style={{
            height: "100%",
            width: "auto",
            maxWidth: "100%",
            objectFit: "contain",
            display: "block",
            borderRadius: "2px 5px 5px 2px",
            boxShadow: "5px 0 0 #efe8d8, 8px 1px 0 #cfc6b0, 11px 3px 0 #b9af97",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 top-0 w-[8%] rounded-l-sm"
          style={{ background: "linear-gradient(90deg, rgba(0,0,0,0.42), rgba(255,255,255,0.2) 45%, rgba(0,0,0,0))" }}
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute right-[6%] rotate-[7deg] rounded-[18px] bg-[#0b0b10] p-[8px]"
        style={{
          bottom: s.tabletBottom,
          width: s.tabletW,
          height: s.tabletH,
          boxShadow: "0 26px 40px rgba(0,0,0,0.55), inset 0 0 0 1.5px #2c2c36",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="h-full w-full rounded-[10px] object-cover object-top" />
      </div>
    </div>
  );
}

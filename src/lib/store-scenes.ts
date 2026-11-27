// Ilustraciones de cada plantilla de temporada (Navidad, Reyes Magos, San Valentín, Pascuas…).
//
// Son dibujos vectoriales (SVG) hechos a mano con formas simples, sin fotos y sin personajes con derechos de autor.
// Se usan en el banner automático de cada evento. Este archivo no usa la base de datos ni nada del navegador.
// Cada escena mide 1200 × 240 y se recorta por los costados en pantallas angostas, así que lo importante va al centro.

const f = (n: number) => Math.round(n * 100) / 100;

/** Coloca un elemento: x = centro, y = el suelo (base del dibujo), s = tamaño relativo. */
const at = (x: number, y: number, s: number, body: string, rot = 0) =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${f(s)})">${body}</g>`;

const star5 = (cx: number, cy: number, r: number, fill: string) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.42;
    pts.push(`${f(cx + Math.cos(a) * rad)},${f(cy + Math.sin(a) * rad)}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
};

const sparkle = (cx: number, cy: number, r: number, fill: string) =>
  `<path d="M${cx},${cy - r} Q${cx + r * 0.18},${cy - r * 0.18} ${cx + r},${cy} Q${cx + r * 0.18},${cy + r * 0.18} ${cx},${cy + r} Q${cx - r * 0.18},${cy + r * 0.18} ${cx - r},${cy} Q${cx - r * 0.18},${cy - r * 0.18} ${cx},${cy - r} Z" fill="${fill}"/>`;

const heartPath = (s: number) =>
  `M0,${f(s * 0.9)} C${f(-s * 1.6)},${f(-s * 0.2)} ${f(-s * 0.9)},${f(-s * 1.1)} 0,${f(-s * 0.35)} C${f(s * 0.9)},${f(-s * 1.1)} ${f(s * 1.6)},${f(-s * 0.2)} 0,${f(s * 0.9)} Z`;
const heart = (x: number, y: number, s: number, fill: string, op = 1, rot = 0) =>
  `<path transform="translate(${x} ${y}) rotate(${rot})" d="${heartPath(s)}" fill="${fill}" opacity="${op}"/>`;

const dot = (x: number, y: number, r: number, fill: string, op = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${op}"/>`;

const flake = (x: number, y: number, r: number, c = "#fff", op = 0.9) =>
  `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="${f(r * 0.16)}" stroke-linecap="round" opacity="${op}" fill="none"><path d="M0,${-r}V${r}M${-r * 0.87},${-r * 0.5}L${r * 0.87},${r * 0.5}M${-r * 0.87},${r * 0.5}L${r * 0.87},${-r * 0.5}"/></g>`;

/** Agranda toda la escena desde el centro de abajo, para que los dibujos se vean más grandes. */
const grow = (k: number, body: string) => `<g transform="translate(600 240) scale(${k}) translate(-600 -240)">${body}</g>`;

// ───────────────────────── Navidad ─────────────────────────

const tree = () =>
  `<rect x="-7" y="-16" width="14" height="16" rx="2" fill="#6B4226"/>
  <path d="M0,-74 L-60,-14 H60 Z" fill="#1E6B3B"/><path d="M0,-98 L-46,-42 H46 Z" fill="#26844A"/><path d="M0,-120 L-32,-70 H32 Z" fill="#33A05A"/>
  <path d="M-52,-24 Q-20,-10 14,-30 T56,-22" stroke="#F8E7A8" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <path d="M-36,-52 Q-8,-40 22,-58" stroke="#F8E7A8" stroke-width="2" fill="none" stroke-linecap="round"/>
  ${star5(0, -126, 11, "#FFD54A")}
  ${dot(-30, -22, 5, "#E53935")}${dot(22, -34, 5, "#FFD54A")}${dot(-14, -58, 4.5, "#E53935")}${dot(26, -22, 4.5, "#42A5F5")}${dot(-4, -84, 4, "#FFD54A")}${dot(10, -62, 4, "#E53935")}${dot(-38, -34, 4, "#FFD54A")}`;

const santa = () =>
  `<ellipse cx="0" cy="1" rx="34" ry="4" fill="#000" opacity=".12"/>
  <rect x="-26" y="-12" width="20" height="12" rx="4" fill="#1F1F24"/><rect x="6" y="-12" width="20" height="12" rx="4" fill="#1F1F24"/>
  <path d="M-34,-10 C-40,-46 -30,-84 0,-88 C30,-84 40,-46 34,-10 Z" fill="#D32F2F"/>
  <path d="M-34,-10 C-37,-30 -36,-46 -30,-62" stroke="#B71C1C" stroke-width="3" fill="none" opacity=".5"/>
  <rect x="-36" y="-18" width="72" height="10" rx="5" fill="#fff"/>
  <rect x="-35" y="-48" width="70" height="11" fill="#1F1F24"/><rect x="-8" y="-50" width="16" height="15" rx="2" fill="none" stroke="#FFD54A" stroke-width="3.2"/>
  <rect x="-3" y="-90" width="6" height="42" fill="#fff" opacity=".95"/>
  <path d="M30,-70 C52,-78 60,-98 52,-114" stroke="#D32F2F" stroke-width="13" fill="none" stroke-linecap="round"/><circle cx="52" cy="-118" r="8" fill="#fff"/>
  <path d="M-30,-70 C-48,-62 -52,-44 -46,-30" stroke="#D32F2F" stroke-width="13" fill="none" stroke-linecap="round"/><circle cx="-46" cy="-26" r="8" fill="#fff"/>
  <circle cx="0" cy="-104" r="18" fill="#F8D7B8"/>
  <path d="M-19,-102 C-24,-70 24,-70 19,-102 C14,-88 -14,-88 -19,-102 Z" fill="#fff"/>
  <path d="M-12,-96 Q0,-88 12,-96 Q0,-102 -12,-96 Z" fill="#fff" stroke="#E5E5E5" stroke-width="1"/>
  <circle cx="-6.5" cy="-108" r="1.9" fill="#2B2B2B"/><circle cx="6.5" cy="-108" r="1.9" fill="#2B2B2B"/><circle cx="0" cy="-103" r="3.4" fill="#F2A9A0"/>
  <path d="M-22,-110 C-22,-142 14,-148 30,-128 C18,-126 16,-118 22,-110 Z" fill="#D32F2F"/>
  <rect x="-23" y="-116" width="46" height="10" rx="5" fill="#fff"/><circle cx="30" cy="-128" r="7" fill="#fff"/>`;

const snowman = () =>
  `<ellipse cx="0" cy="1" rx="30" ry="4" fill="#000" opacity=".1"/>
  <circle cx="0" cy="-26" r="27" fill="#fff" stroke="#CFE0EE" stroke-width="1.5"/><circle cx="0" cy="-70" r="20" fill="#fff" stroke="#CFE0EE" stroke-width="1.5"/><circle cx="0" cy="-103" r="15" fill="#fff" stroke="#CFE0EE" stroke-width="1.5"/>
  <path d="M-19,-74 L-48,-90 M-52,-96 L-48,-90 L-54,-88 M19,-74 L48,-90 M52,-96 L48,-90 L54,-88" stroke="#6B4226" stroke-width="3" stroke-linecap="round" fill="none"/>
  ${dot(-5, -107, 1.9, "#222")}${dot(5, -107, 1.9, "#222")}
  <path d="M0,-102 L15,-99 L0,-96 Z" fill="#F57C00"/>
  <path d="M-4,-95 Q0,-92 4,-95" stroke="#333" stroke-width="1.4" fill="none"/>
  ${dot(0, -78, 2.6, "#333")}${dot(0, -64, 2.6, "#333")}${dot(0, -48, 2.6, "#333")}
  <rect x="-17" y="-92" width="34" height="8" rx="4" fill="#C62828"/><path d="M8,-90 L14,-66 L22,-68 L16,-90 Z" fill="#C62828"/>
  <rect x="-16" y="-122" width="32" height="5" rx="2" fill="#1F1F24"/><rect x="-10" y="-138" width="20" height="18" rx="2" fill="#1F1F24"/><rect x="-10" y="-126" width="20" height="4" fill="#C62828"/>`;

const nutcracker = () =>
  `<ellipse cx="0" cy="1" rx="22" ry="3.5" fill="#000" opacity=".15"/>
  <rect x="-18" y="-8" width="36" height="8" rx="2" fill="#7B4A1E"/>
  <rect x="-11" y="-12" width="9" height="12" fill="#1F1F24"/><rect x="2" y="-12" width="9" height="12" fill="#1F1F24"/>
  <rect x="-11" y="-42" width="9" height="32" fill="#F4F0E6"/><rect x="2" y="-42" width="9" height="32" fill="#F4F0E6"/>
  <path d="M-16,-42 L16,-42 L18,-86 L-18,-86 Z" fill="#C62828"/>
  <rect x="-16" y="-50" width="32" height="6" fill="#FFD54A"/>
  <rect x="-2" y="-86" width="4" height="36" fill="#FFD54A"/>${dot(-9, -64, 2.4, "#FFD54A")}${dot(9, -64, 2.4, "#FFD54A")}${dot(-9, -76, 2.4, "#FFD54A")}${dot(9, -76, 2.4, "#FFD54A")}
  <rect x="-27" y="-84" width="12" height="9" rx="3" fill="#FFD54A"/><rect x="15" y="-84" width="12" height="9" rx="3" fill="#FFD54A"/>
  <path d="M-16,-82 C-30,-70 -30,-56 -26,-46" stroke="#C62828" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="-26" cy="-43" r="5" fill="#fff"/>
  <path d="M16,-82 C30,-70 30,-56 26,-46" stroke="#C62828" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="26" cy="-43" r="5" fill="#fff"/>
  <circle cx="0" cy="-98" r="12" fill="#F6D2B0"/>
  <path d="M-12,-96 C-14,-78 14,-78 12,-96 C8,-88 -8,-88 -12,-96 Z" fill="#fff"/>
  <rect x="-8" y="-93" width="16" height="3.5" rx="1.7" fill="#7B2D2D"/>
  ${dot(-4.5, -101, 1.7, "#2B2B2B")}${dot(4.5, -101, 1.7, "#2B2B2B")}${dot(-6.5, -97, 2.4, "#F4A09A", 0.6)}${dot(6.5, -97, 2.4, "#F4A09A", 0.6)}
  <rect x="-13" y="-132" width="26" height="30" rx="2" fill="#C62828"/><rect x="-13" y="-112" width="26" height="5" fill="#FFD54A"/><rect x="-13" y="-132" width="26" height="4" fill="#FFD54A"/>
  <path d="M0,-132 C6,-146 14,-142 12,-134" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>`;

/** Reno (un reno cualquiera, de nariz oscura). */
const reindeer = () =>
  `<ellipse cx="0" cy="1" rx="38" ry="4" fill="#000" opacity=".12"/>
  <rect x="-26" y="-34" width="6" height="34" rx="3" fill="#7A4B25"/><rect x="-14" y="-34" width="6" height="34" rx="3" fill="#8A5A2E"/>
  <rect x="12" y="-34" width="6" height="34" rx="3" fill="#7A4B25"/><rect x="24" y="-34" width="6" height="34" rx="3" fill="#8A5A2E"/>
  <ellipse cx="0" cy="-46" rx="38" ry="19" fill="#9A6A3A"/><ellipse cx="2" cy="-38" rx="30" ry="9" fill="#C79C6B" opacity=".65"/>
  <path d="M26,-54 C34,-70 36,-82 42,-92" stroke="#9A6A3A" stroke-width="16" fill="none" stroke-linecap="round"/>
  <ellipse cx="50" cy="-96" rx="14" ry="10" fill="#9A6A3A" transform="rotate(-18 50 -96)"/><ellipse cx="60" cy="-92" rx="6" ry="5" fill="#C79C6B"/>
  ${dot(64, -93, 2.6, "#3A2615")}${dot(48, -100, 2.3, "#222")}
  <path d="M42,-104 C38,-114 36,-120 40,-128 M40,-118 C34,-120 30,-118 28,-114 M44,-104 C48,-114 52,-122 50,-130 M50,-120 C56,-122 60,-120 62,-116" stroke="#6B4226" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="38" cy="-102" rx="4" ry="8" fill="#9A6A3A" transform="rotate(-30 38 -102)"/>
  <path d="M-38,-52 Q-48,-50 -46,-42" stroke="#9A6A3A" stroke-width="7" fill="none" stroke-linecap="round"/>
  <rect x="22" y="-76" width="14" height="5" rx="2.5" fill="#C62828" transform="rotate(35 29 -74)"/>`;

const giftBox = (a: string, b: string, w = 40, h = 32) =>
  `<rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" rx="3" fill="${a}"/><rect x="${-w / 2}" y="${-h}" width="${w}" height="${f(h * 0.26)}" rx="3" fill="${a}" stroke="rgba(0,0,0,.08)"/>
  <rect x="-4.5" y="${-h}" width="9" height="${h}" fill="${b}"/><rect x="${-w / 2}" y="${f(-h * 0.62)}" width="${w}" height="7" fill="${b}" opacity=".0"/>
  <path d="M0,${-h} C-14,${-h - 16} -22,${-h - 2} -4,${-h} Z M0,${-h} C14,${-h - 16} 22,${-h - 2} 4,${-h} Z" fill="${b}"/>${dot(0, -h, 3.6, b)}`;

const mistletoe = () =>
  `<path d="M0,-10 C0,10 0,20 0,28" stroke="#2E6B3A" stroke-width="3" fill="none"/>
  <ellipse cx="-17" cy="40" rx="8" ry="21" fill="#2E8B4E" transform="rotate(40 -17 40)"/><ellipse cx="17" cy="40" rx="8" ry="21" fill="#37A15A" transform="rotate(-40 17 40)"/>
  <ellipse cx="-4" cy="50" rx="7" ry="18" fill="#2A7D45" transform="rotate(12 -4 50)"/><ellipse cx="6" cy="52" rx="7" ry="17" fill="#37A15A" transform="rotate(-10 6 52)"/>
  <circle cx="-5" cy="30" r="5.6" fill="#FFF8EC" stroke="#E4DCC8" stroke-width="1"/><circle cx="6" cy="31" r="5.6" fill="#FFF8EC" stroke="#E4DCC8" stroke-width="1"/><circle cx="0" cy="38" r="5.6" fill="#FFF8EC" stroke="#E4DCC8" stroke-width="1"/>
  <path d="M0,-6 C-12,-18 -24,-8 -2,0 C-24,8 -12,18 0,6 Z M0,-6 C12,-18 24,-8 2,0 C24,8 12,18 0,6 Z" fill="#D32F2F" transform="translate(0 -8)"/>${dot(0, -8, 3.4, "#B71C1C")}`;

const holly = () =>
  `<path d="M0,0 C-22,-4 -30,-22 -34,-26 C-18,-30 -8,-22 0,0 Z M0,0 C22,-4 30,-22 34,-26 C18,-30 8,-22 0,0 Z" fill="#2E8B4E"/>${dot(-4, 3, 5, "#D32F2F")}${dot(5, 4, 5, "#D32F2F")}${dot(0, -3, 5, "#E53935")}`;

const candyCane = () =>
  `<path d="M0,0 V-52 C0,-74 28,-74 28,-52" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round"/>
  <path d="M0,0 V-52 C0,-74 28,-74 28,-52" stroke="#D32F2F" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="7 9"/>`;

export function navidadScene(): string {
  const snow = `<path d="M0,240 V196 C120,176 220,206 360,192 C520,176 600,206 760,192 C920,176 1040,204 1200,186 V240 Z" fill="#F7FBFF"/><path d="M0,240 V214 C160,200 300,222 480,212 C700,200 900,224 1200,208 V240 Z" fill="#DDEBF7"/>`;
  const flakes = [[60, 40, 8], [150, 90, 6], [250, 30, 7], [330, 80, 5], [470, 36, 6], [560, 96, 5], [690, 30, 7], [800, 86, 6], [920, 40, 8], [1010, 100, 5], [1100, 34, 7], [1160, 90, 6], [410, 120, 5], [880, 130, 5]]
    .map(([x, y, r]) => flake(x, y, r))
    .join("");
  return [
    flakes,
    at(60, 196, 0.8, tree()), at(125, 200, 0.62, tree()),
    at(230, 204, 0.95, nutcracker()),
    at(335, 206, 0.95, reindeer()),
    at(450, 208, 1.1, santa()),
    at(545, 190, 1, giftBox("#C62828", "#FFD54A", 44, 34)), at(588, 192, 0.8, giftBox("#2E7D32", "#F4F0E6", 38, 28)),
    at(330, 4, 1, mistletoe()), at(870, 4, 1, mistletoe()),
    at(700, 208, 1.05, snowman()),
    at(790, 204, 0.9, candyCane()), at(830, 206, 1, giftBox("#1565C0", "#FFD54A", 40, 30)),
    at(910, 206, 0.95, reindeer()),
    at(1000, 206, 0.95, nutcracker()),
    at(1085, 200, 0.7, tree()), at(1146, 196, 0.85, tree()),
    snow,
    at(120, 232, 1.1, holly()), at(990, 232, 1.1, holly()), at(560, 234, 1, holly()),
  ].join("");
}

// ───────────────────────── Fin de año ─────────────────────────

const burst = (cx: number, cy: number, r: number, c1: string, c2: string, rays = 16) => {
  let out = "";
  for (let i = 0; i < rays; i++) {
    const a = (Math.PI * 2 * i) / rays;
    const long = i % 2 === 0;
    const r0 = r * 0.3;
    const r1 = r * (long ? 0.82 : 0.62);
    const col = long ? c1 : c2;
    out += `<line x1="${f(cx + Math.cos(a) * r0)}" y1="${f(cy + Math.sin(a) * r0)}" x2="${f(cx + Math.cos(a) * r1)}" y2="${f(cy + Math.sin(a) * r1)}" stroke="${col}" stroke-width="${long ? 3.2 : 2.4}" stroke-linecap="round" opacity=".95"/>`;
    out += dot(f(cx + Math.cos(a) * (r1 + 9)), f(cy + Math.sin(a) * (r1 + 9)), long ? 3.2 : 2.4, col);
  }
  return out + sparkle(cx, cy, r * 0.16, "#fff");
};

const flute = (liquid: string) =>
  `<path d="M-14,-100 L14,-100 L10,-46 C9,-30 -9,-30 -10,-46 Z" fill="rgba(255,255,255,.16)" stroke="#EAF0FF" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M-12,-82 L12,-82 L9,-46 C8,-34 -8,-34 -9,-46 Z" fill="${liquid}"/>
  <rect x="-2" y="-34" width="4" height="30" fill="#EAF0FF"/><ellipse cx="0" cy="-3" rx="16" ry="3.6" fill="#EAF0FF"/>
  ${dot(-3, -60, 1.8, "#fff", 0.9)}${dot(3, -52, 1.5, "#fff", 0.9)}${dot(-1, -70, 1.4, "#fff", 0.9)}${dot(4, -64, 1.2, "#fff", 0.8)}
  <path d="M-8,-96 L-7,-52" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`;

const bottle = () =>
  `<path d="M-14,0 V-52 C-14,-70 -6,-72 -6,-92 V-108 H6 V-92 C6,-72 14,-70 14,-52 V0 Z" fill="#14502F"/>
  <path d="M-6,-108 H6 V-92 H-6 Z" fill="#14502F"/><rect x="-8" y="-114" width="16" height="22" rx="3" fill="#E8C55B"/><rect x="-6" y="-122" width="12" height="9" rx="2" fill="#F4F1E6"/>
  <rect x="-14" y="-40" width="28" height="22" fill="#F4F1E6"/><circle cx="0" cy="-29" r="5.5" fill="#E8C55B"/>
  <path d="M-9,-66 V-18" stroke="#fff" stroke-width="2.4" opacity=".28" stroke-linecap="round"/>`;

const skyline = (fill: string, win: string, seed: number) => {
  let out = "";
  let x = -10;
  let n = seed;
  const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  while (x < 1210) {
    const w = 34 + Math.floor(rnd() * 46);
    const h = 40 + Math.floor(rnd() * 86);
    out += `<rect x="${x}" y="${240 - h}" width="${w}" height="${h}" fill="${fill}"/>`;
    for (let wy = 240 - h + 8; wy < 232; wy += 12) {
      for (let wx = x + 6; wx < x + w - 6; wx += 10) {
        if (rnd() > 0.72) out += `<rect x="${wx}" y="${wy}" width="4" height="5" fill="${win}" opacity=".7"/>`;
      }
    }
    x += w + 2;
  }
  return out;
};

const confetti = (seed: number, colors: string[], count: number, w = 1200, h = 190) => {
  let n = seed;
  const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  let out = "";
  for (let i = 0; i < count; i++) {
    const x = f(rnd() * w);
    const y = f(rnd() * h);
    const c = colors[i % colors.length];
    const t = i % 3;
    out += t === 0 ? `<rect x="${x}" y="${y}" width="7" height="3.4" rx="1" fill="${c}" transform="rotate(${Math.floor(rnd() * 180)} ${x} ${y})" opacity=".9"/>`
      : t === 1 ? dot(x, y, 2.6, c, 0.9) : `<path d="M${x},${y} l4,6 l-8,0 Z" fill="${c}" opacity=".85"/>`;
  }
  return out;
};

export function finDeAnoScene(): string {
  return [
    confetti(11, ["#E8C55B", "#F4F1E6", "#FF8FB1", "#7FD6FF"], 60),
    burst(190, 100, 74, "#E8C55B", "#F4F1E6"), burst(330, 52, 44, "#FF8FB1", "#FFD1DF", 12),
    burst(870, 94, 78, "#7FD6FF", "#E6F7FF"), burst(1030, 54, 48, "#E8C55B", "#FFF1C2", 12),
    burst(600, 64, 54, "#F4F1E6", "#C0C8E8", 14),
    skyline("#070C26", "#E8C55B", 7),
    at(548, 206, 1.35, flute("#F2D16B"), 13), at(652, 206, 1.35, flute("#F4DE92"), -13),
    sparkle(600, 82, 15, "#fff"), sparkle(578, 62, 7, "#FFF1C2"), sparkle(626, 66, 8, "#FFF1C2"),
    at(432, 206, 1.15, bottle(), -8),
    dot(405, 70, 7, "#E8C55B"), `<path d="M414,64 C440,40 462,30 478,34" stroke="#F4F1E6" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="2 7" opacity=".8"/>`,
    at(790, 206, 0.9, giftBox("#E8C55B", "#F4F1E6", 44, 34)),
    sparkle(80, 40, 12, "#fff"), sparkle(1130, 40, 12, "#fff"), sparkle(740, 30, 8, "#E8C55B"), sparkle(470, 150, 8, "#E8C55B"),
  ].join("");
}

// ───────────────────────── Black Friday ─────────────────────────

const bag = (w: number, h: number, handle = "#0A0A0A", fill = "#0A0A0A") =>
  `<path d="M${-w / 2},${-h} H${w / 2} L${w / 2 + 4},0 H${-w / 2 - 4} Z" fill="${fill}"/>
  <path d="M${-w * 0.22},${-h} C${-w * 0.22},${-h - 26} ${w * 0.22},${-h - 26} ${w * 0.22},${-h}" stroke="${handle}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <circle cx="0" cy="${-h * 0.45}" r="${f(w * 0.26)}" fill="#FFD60A"/>
  <circle cx="${-w * 0.1}" cy="${-h * 0.45 - w * 0.1}" r="${f(w * 0.055)}" fill="#0A0A0A"/><circle cx="${w * 0.1}" cy="${-h * 0.45 + w * 0.1}" r="${f(w * 0.055)}" fill="#0A0A0A"/>
  <path d="M${w * 0.12},${-h * 0.45 - w * 0.14} L${-w * 0.12},${-h * 0.45 + w * 0.14}" stroke="#0A0A0A" stroke-width="${f(w * 0.05)}" stroke-linecap="round"/>`;

const priceTag = () =>
  `<path d="M-30,-62 H18 L36,-40 L18,-18 H-30 Z" fill="#0A0A0A" transform="rotate(-8)"/>
  <circle cx="-16" cy="-40" r="5" fill="#FFD60A" transform="rotate(-8)"/>
  <g transform="rotate(-8)"><circle cx="2" cy="-48" r="4" fill="#FFD60A"/><circle cx="16" cy="-32" r="4" fill="#FFD60A"/><path d="M18,-52 L0,-28" stroke="#FFD60A" stroke-width="3.4" stroke-linecap="round"/></g>
  <path d="M-16,-40 C-26,-70 -4,-84 8,-72" stroke="#0A0A0A" stroke-width="2.4" fill="none"/>`;

const bolt = (c: string) => `<path d="M10,-60 L-16,-22 H-2 L-10,0 L18,-40 H4 Z" fill="${c}"/>`;

const cart = () =>
  `<path d="M-48,-84 H-30 L-14,-30 H34 L46,-66 H-24" stroke="#0A0A0A" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M-22,-62 H42 L34,-36 H-14 Z" fill="#0A0A0A" opacity=".9"/><circle cx="-6" cy="-12" r="8" fill="#0A0A0A"/><circle cx="26" cy="-12" r="8" fill="#0A0A0A"/>
  <circle cx="-6" cy="-12" r="3" fill="#FFD60A"/><circle cx="26" cy="-12" r="3" fill="#FFD60A"/>
  <circle cx="10" cy="-49" r="6.5" fill="#FFD60A"/>`;

export function blackFridayScene(): string {
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 18;
    return `<path d="M600,230 L${f(600 + Math.cos(a) * 520)},${f(230 + Math.sin(a) * 520)}" stroke="#FFF08A" stroke-width="22" opacity=".28"/>`;
  }).join("");
  return [
    `<g>${rays}</g>`,
    `<rect x="0" y="206" width="1200" height="34" fill="#0A0A0A"/>`,
    sparkle(120, 60, 13, "#fff"), sparkle(1090, 70, 13, "#fff"), sparkle(430, 40, 8, "#fff"), sparkle(790, 36, 8, "#fff"),
    at(160, 206, 1.1, bag(60, 84)), at(228, 206, 0.8, bag(54, 70, "#0A0A0A", "#3A3200")),
    at(330, 206, 1.15, cart()),
    at(450, 206, 0.9, bolt("#0A0A0A")),
    at(520, 206, 1.15, priceTag()),
    // gran insignia de porcentaje
    `<g transform="translate(600 126)"><circle r="64" fill="#0A0A0A"/><circle r="56" fill="none" stroke="#FFD60A" stroke-width="3" stroke-dasharray="5 6"/>
      <circle cx="-20" cy="-20" r="13" fill="#FFD60A"/><circle cx="20" cy="20" r="13" fill="#FFD60A"/><path d="M26,-30 L-26,30" stroke="#FFD60A" stroke-width="9" stroke-linecap="round"/></g>`,
    at(690, 206, 1.1, giftBox("#0A0A0A", "#FFFFFF", 50, 40)),
    at(770, 206, 0.9, bolt("#0A0A0A")),
    at(850, 206, 1.1, bag(58, 90, "#0A0A0A", "#0A0A0A")), at(930, 206, 0.82, bag(54, 70, "#0A0A0A", "#3A3200")),
    at(1020, 206, 1.1, priceTag()), at(1100, 206, 1.05, bag(58, 80)),
  ].join("");
}

// ───────────────────────── Reyes Magos ─────────────────────────

const camelKing = (silhouette: string, robe: string) =>
  `<rect x="-34" y="-34" width="7" height="34" rx="3" fill="${silhouette}"/><rect x="-22" y="-34" width="7" height="34" rx="3" fill="${silhouette}"/>
  <rect x="14" y="-34" width="7" height="34" rx="3" fill="${silhouette}"/><rect x="26" y="-34" width="7" height="34" rx="3" fill="${silhouette}"/>
  <ellipse cx="0" cy="-46" rx="40" ry="18" fill="${silhouette}"/><ellipse cx="-8" cy="-66" rx="13" ry="14" fill="${silhouette}"/>
  <path d="M28,-54 C42,-66 42,-86 48,-98" stroke="${silhouette}" stroke-width="15" fill="none" stroke-linecap="round"/>
  <ellipse cx="55" cy="-102" rx="14" ry="8.5" fill="${silhouette}" transform="rotate(-14 55 -102)"/><ellipse cx="44" cy="-108" rx="3.4" ry="6" fill="${silhouette}"/>
  <path d="M-40,-52 C-50,-46 -50,-34 -47,-26" stroke="${silhouette}" stroke-width="4.4" fill="none" stroke-linecap="round"/>
  <path d="M-30,-56 H18 L14,-36 H-26 Z" fill="${robe}"/><path d="M-30,-56 H18" stroke="#F2B63D" stroke-width="2.4"/>
  <path d="M-16,-74 C-18,-104 14,-104 12,-74 Z" fill="${robe}"/><path d="M-16,-74 C-18,-104 14,-104 12,-74" stroke="#F2B63D" stroke-width="1.8" fill="none"/>
  <path d="M10,-92 C26,-92 30,-82 24,-70" stroke="${robe}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <circle cx="-2" cy="-112" r="8" fill="${silhouette}"/>
  <path d="M-10,-117 L-10,-128 L-5,-122 L-2,-131 L1,-122 L6,-128 L6,-117 Z" fill="#F2B63D"/>`;

const chest = (gold: string) =>
  `<rect x="-26" y="-26" width="52" height="26" rx="3" fill="${gold}"/><path d="M-26,-26 C-26,-50 26,-50 26,-26 Z" fill="${gold}"/>
  <path d="M-26,-26 H26" stroke="rgba(0,0,0,.28)" stroke-width="2"/><rect x="-5" y="-32" width="10" height="14" rx="2" fill="#7A4E12"/>
  ${dot(-15, -13, 2.6, "#fff", 0.6)}${dot(15, -13, 2.6, "#fff", 0.6)}${dot(-12, -38, 3, "#C62828")}${dot(0, -42, 3, "#2E7D32")}${dot(12, -38, 3, "#1E88E5")}`;
const incense = () =>
  `<path d="M-16,-26 C-16,-6 -8,0 0,0 C8,0 16,-6 16,-26 Z" fill="#F2B63D"/><ellipse cx="0" cy="-26" rx="16" ry="4.2" fill="#FFD27A"/>
  <path d="M0,-30 C-12,-46 10,-52 -2,-70 C-8,-80 4,-84 0,-96" stroke="#E8DDF5" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".75"/>`;
const myrrh = () =>
  `<path d="M-10,0 C-22,-4 -22,-26 -10,-34 V-44 H10 V-34 C22,-26 22,-4 10,0 Z" fill="#F2B63D"/><rect x="-8" y="-52" width="16" height="9" rx="3" fill="#FFD27A"/>
  <path d="M-12,-20 C-6,-14 6,-14 12,-20" stroke="rgba(0,0,0,.25)" stroke-width="2" fill="none"/>`;
const shoeWithGrass = () =>
  `<path d="M-30,0 C-30,-18 -26,-26 -14,-30 L-4,-34 C4,-26 14,-24 26,-22 C34,-20 34,0 34,0 Z" fill="#8A5A2E"/><rect x="-30" y="-4" width="64" height="5" rx="2" fill="#5E3B17"/>
  <path d="M-10,-30 C-14,-52 -20,-60 -26,-72 M-6,-32 C-4,-54 -2,-64 4,-76 M-2,-31 C8,-48 14,-56 24,-62 M-12,-31 C-24,-44 -32,-48 -42,-50" stroke="#6FBF73" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
const waterGlass = () =>
  `<path d="M-12,-48 L12,-48 L9,0 L-9,0 Z" fill="rgba(255,255,255,.16)" stroke="#E8DDF5" stroke-width="2"/><path d="M-10.6,-30 L10.6,-30 L8.6,-2 L-8.6,-2 Z" fill="#5BB8F5" opacity=".85"/>`;

const palm = (fill: string) =>
  `<path d="M0,0 C4,-40 -2,-70 6,-98" stroke="${fill}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M6,-98 C-14,-102 -32,-96 -44,-82 M6,-98 C22,-110 40,-108 52,-96 M6,-98 C-6,-116 -22,-122 -36,-120 M6,-98 C16,-118 32,-126 46,-124 M6,-98 C6,-94 6,-90 6,-86" stroke="${fill}" stroke-width="5" fill="none" stroke-linecap="round"/>`;

export function reyesScene(): string {
  const sil = "#0E0620";
  const comet = `<g transform="translate(300 64)"><path d="M0,0 C-70,12 -150,30 -230,70" stroke="#FFE08A" stroke-width="10" fill="none" stroke-linecap="round" opacity=".22"/><path d="M0,0 C-50,8 -110,22 -170,50" stroke="#FFE08A" stroke-width="5" fill="none" stroke-linecap="round" opacity=".4"/>
    <path d="M0,-52 L8,-8 L52,0 L8,8 L0,52 L-8,8 L-52,0 L-8,-8 Z" fill="#FFD27A"/><path d="M0,-30 L5,-5 L30,0 L5,5 L0,30 L-5,5 L-30,0 L-5,-5 Z" fill="#FFF6D6"/><circle r="9" fill="#fff"/></g>`;
  const stars = [[60, 40, 6], [140, 120, 4], [210, 30, 5], [520, 30, 5], [650, 22, 6], [820, 52, 5], [930, 28, 4], [1060, 60, 6], [1150, 28, 5], [720, 104, 4]]
    .map(([x, y, r]) => sparkle(x, y, r, "#FFE9B0")).join("");
  return [
    stars, comet,
    `<path d="M0,240 V190 C160,168 300,196 470,184 C640,172 760,198 920,184 C1040,174 1130,188 1200,178 V240 Z" fill="#150A2A"/>`,
    at(1110, 206, 1.15, palm("#0A0416")), at(1160, 206, 0.9, palm("#0A0416")), at(60, 206, 1, palm("#0A0416")),
    at(150, 214, 1, shoeWithGrass()), at(206, 214, 1.05, waterGlass()),
    at(430, 210, 0.98, camelKing(sil, "#8A2347")), at(590, 210, 1.06, camelKing(sil, "#1F7A8C")), at(750, 210, 0.98, camelKing(sil, "#C98A1B")),
    at(900, 212, 0.9, chest("#E3AA2F")), at(960, 212, 0.9, incense()), at(1012, 212, 0.9, myrrh()),
  ].join("");
}

// ───────────────────────── San Valentín ─────────────────────────

const rose = (petal: string, dark: string, light: string) =>
  `<path d="M0,0 C-2,-26 2,-44 0,-62" stroke="#2E7D4F" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M0,-24 C-18,-26 -22,-40 -22,-40 C-8,-44 -2,-36 0,-24 Z" fill="#3E9A62"/><path d="M0,-34 C16,-36 22,-50 22,-50 C8,-54 2,-46 0,-34 Z" fill="#2E8450"/>
  <circle cx="0" cy="-76" r="17" fill="${petal}"/><path d="M-17,-72 C-14,-58 14,-58 17,-72 C10,-64 -10,-64 -17,-72 Z" fill="${dark}"/>
  <path d="M-10,-78 C-10,-90 10,-90 10,-78 C10,-70 -6,-68 -6,-76 C-6,-82 3,-82 3,-77" stroke="${light}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;

const chocolateBox = () => {
  const choco = (x: number, y: number, c: string, extra = "") =>
    `<circle cx="${x}" cy="${y}" r="8.6" fill="${c}"/><circle cx="${x - 2.6}" cy="${y - 2.8}" r="2.6" fill="#fff" opacity=".3"/>${extra}`;
  return `<ellipse cx="0" cy="2" rx="58" ry="5" fill="#000" opacity=".12"/>
  <path transform="translate(0 -52) scale(1.5)" d="${heartPath(40)}" fill="#A3123F"/>
  <path transform="translate(0 -52) scale(1.38)" d="${heartPath(40)}" fill="#F8D7E0"/>
  <path transform="translate(0 -52) scale(1.28)" d="${heartPath(40)}" fill="#FCE9EF"/>
  ${choco(-26, -78, "#5B2C1A")}${choco(-2, -88, "#7A3E22", `<path d="M-9,-90 q4,-5 9,0 q4,5 9,0" transform="translate(-2 -0)" stroke="#F8BBD0" stroke-width="2" fill="none"/>`)}${choco(24, -80, "#4A2314")}
  ${choco(-34, -54, "#7A3E22")}${choco(-9, -62, "#4A2314", `<circle cx="-9" cy="-62" r="3" fill="#F8BBD0"/>`)}${choco(16, -56, "#5B2C1A")}${choco(36, -52, "#7A3E22")}
  ${choco(-14, -36, "#5B2C1A")}${choco(8, -34, "#7A3E22")}${choco(-34, -78, "#3F1D10")}
  <path d="M-16,-6 L16,-6 L12,-16 L-12,-16 Z" fill="#FFD54A" opacity="0"/>
  <path d="M-22,-110 C-8,-124 8,-124 22,-110 C8,-108 -8,-108 -22,-110 Z" fill="#FFD54A" opacity="0"/>`;
};

const lidBow = () =>
  `<path d="M0,0 C-26,-26 -38,-4 -8,0 C-38,8 -26,26 0,0 Z M0,0 C26,-26 38,-4 8,0 C38,8 26,26 0,0 Z" fill="#FFD54A" stroke="#E0A900" stroke-width="1.5"/><circle r="5.5" fill="#F2B800"/>`;

const envelope = () =>
  `<rect x="-36" y="-52" width="72" height="52" rx="5" fill="#FFF8F3" stroke="#E7B7C4" stroke-width="2"/>
  <path d="M-36,-52 L0,-24 L36,-52" stroke="#E7B7C4" stroke-width="2.4" fill="none"/>${heart(0, -30, 7, "#D81B60")}`;

const arrowThroughHeart = () =>
  `<path transform="translate(0 -54) scale(1.2)" d="${heartPath(34)}" fill="#E53970"/>
  <path d="M-62,-24 L62,-92" stroke="#6B4226" stroke-width="4" stroke-linecap="round"/>
  <path d="M62,-92 L48,-94 L54,-80 Z" fill="#6B4226"/><path d="M-62,-24 L-76,-24 L-70,-34 Z M-56,-27 L-70,-27 L-64,-37 Z" fill="#F8BBD0"/>`;

export function sanValentinScene(): string {
  const hearts = [[70, 50, 9, "#F06292", 0.8], [150, 110, 7, "#E53970", 0.7], [250, 40, 11, "#F8BBD0", 0.95], [340, 90, 8, "#E53970", 0.75], [470, 36, 7, "#F06292", 0.8],
    [740, 38, 8, "#F06292", 0.8], [860, 96, 10, "#E53970", 0.7], [960, 40, 12, "#F8BBD0", 0.95], [1060, 100, 7, "#F06292", 0.8], [1140, 46, 9, "#E53970", 0.8], [600, 30, 9, "#F8BBD0", 0.9]]
    .map(([x, y, s, c, o]) => heart(x as number, y as number, s as number, c as string, o as number, ((x as number) % 3) * 12 - 12)).join("");
  return grow(1.2, [
    hearts,
    `<path d="M0,240 V208 C200,192 400,222 600,208 C800,194 1000,222 1200,206 V240 Z" fill="#F7B6C9" opacity=".7"/>`,
    at(70, 214, 1.0, rose("#D81B60", "#AD1457", "#F8BBD0")), at(130, 218, 0.8, rose("#EC407A", "#C2185B", "#FCE4EC")),
    at(230, 214, 1.1, envelope()),
    at(350, 222, 0.95, rose("#C2185B", "#880E4F", "#F48FB1")),
    at(460, 222, 1.05, chocolateBox()),
    `<g transform="translate(600 150)">${lidBow()}</g>`,
    at(640, 214, 1.0, arrowThroughHeart()),
    at(760, 222, 0.95, rose("#D81B60", "#AD1457", "#F8BBD0")),
    at(850, 216, 0.9, giftBox("#E53970", "#FCE4EC", 46, 34)), at(906, 218, 0.7, giftBox("#F8BBD0", "#C2185B", 38, 28)),
    at(990, 214, 1.1, rose("#EC407A", "#C2185B", "#FCE4EC")), at(1060, 218, 0.85, rose("#D81B60", "#AD1457", "#F8BBD0")), at(1130, 214, 1.0, rose("#C2185B", "#880E4F", "#F48FB1")),
  ].join(""));
}

// ───────────────────────── Día de la Mujer, primavera, Día de la Madre ─────────────────────────

const stemLeaves = (h: number) =>
  `<path d="M0,0 C-2,${-h * 0.4} 2,${-h * 0.7} 0,${-h}" stroke="#3C8D5C" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M0,${-h * 0.3} C-20,${-h * 0.3} -26,${-h * 0.5} -26,${-h * 0.5} C-10,${-h * 0.56} -2,${-h * 0.46} 0,${-h * 0.3} Z" fill="#4DAA6E"/>
  <path d="M0,${-h * 0.42} C18,${-h * 0.42} 24,${-h * 0.6} 24,${-h * 0.6} C8,${-h * 0.64} 2,${-h * 0.56} 0,${-h * 0.42} Z" fill="#3C8D5C"/>`;

const tulip = (c: string, c2: string, h = 78) =>
  `${stemLeaves(h)}<path d="M-15,${-h - 28} C-16,${-h - 6} -8,${-h + 2} 0,${-h + 2} C8,${-h + 2} 16,${-h - 6} 15,${-h - 28} L8,${-h - 16} L0,${-h - 30} L-8,${-h - 16} Z" fill="${c}"/>
  <path d="M0,${-h - 30} L8,${-h - 16} C10,${-h - 4} 4,${-h + 2} 0,${-h + 2} Z" fill="${c2}" opacity=".85"/>`;

const daisy = (petal: string, center: string, h = 64) => {
  let petals = "";
  for (let i = 0; i < 12; i++) petals += `<ellipse cx="0" cy="-14" rx="4.6" ry="11" fill="${petal}" transform="rotate(${i * 30})"/>`;
  return `${stemLeaves(h)}<g transform="translate(0 ${-h})">${petals}<circle r="7.4" fill="${center}"/></g>`;
};

const peony = (c1: string, c2: string, c3: string, h = 70) =>
  `${stemLeaves(h)}<g transform="translate(0 ${-h})"><circle r="20" fill="${c1}"/><circle cx="-8" cy="3" r="13" fill="${c2}"/><circle cx="9" cy="2" r="12" fill="${c2}"/><circle cy="-6" r="11" fill="${c3}"/><circle cx="-3" cy="-1" r="6" fill="${c1}" opacity=".7"/><path d="M-12,-2 C-6,-12 6,-12 12,-2" stroke="#fff" stroke-width="1.6" fill="none" opacity=".5"/></g>`;

const lilac = (c: string, h = 84) => {
  let out = stemLeaves(h);
  const rows = [[0, 0], [-6, 5], [6, 5], [0, 10], [-9, 14], [9, 14], [-3, 18], [3, 18], [0, 24], [-6, 28], [6, 28], [0, 34]];
  rows.forEach(([x, y], i) => (out += dot(x, -h - 6 + y, 5.2, i % 3 === 0 ? c : i % 3 === 1 ? "#fff" : c, i % 3 === 1 ? 0.35 : 0.95)));
  return out;
};

const butterfly = (c1: string, c2: string) =>
  `<path d="M0,0 C-30,-34 -44,-4 -8,6 C-30,8 -22,32 0,8 Z" fill="${c1}"/><path d="M0,0 C30,-34 44,-4 8,6 C30,8 22,32 0,8 Z" fill="${c1}"/>
  ${dot(-22, -8, 5, c2, 0.8)}${dot(22, -8, 5, c2, 0.8)}<rect x="-1.8" y="-10" width="3.6" height="28" rx="1.8" fill="#4A2A5E"/><path d="M0,-10 C-4,-20 -8,-22 -10,-22 M0,-10 C4,-20 8,-22 10,-22" stroke="#4A2A5E" stroke-width="1.6" fill="none"/>`;

const venus = (c: string) =>
  `<circle cy="-62" r="22" fill="none" stroke="${c}" stroke-width="7"/><path d="M0,-40 V0 M-16,-16 H16" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`;

export function diaMujerScene(): string {
  const f1 = ["#7B2CBF", "#C77DDB"], f2 = ["#E91E8C", "#F8A5CF"], f3 = ["#B388EB", "#E3CFFA"];
  return grow(1.12, [
    sparkle(80, 44, 9, "#fff"), sparkle(1120, 40, 9, "#fff"), sparkle(430, 30, 7, "#fff"), sparkle(790, 28, 7, "#fff"),
    at(190, 100, 1.1, butterfly("#B14FD6", "#F8D7F2"), -14), at(1010, 90, 1.0, butterfly("#E85FA6", "#FFE3F1"), 12), at(330, 64, 0.7, butterfly("#C77DDB", "#fff"), 8),
    at(600, 170, 1.5, venus("rgba(123,44,191,.16)")),
    `<path d="M0,240 V210 C220,196 420,224 640,210 C860,198 1020,222 1200,206 V240 Z" fill="#CBA6E8" opacity=".55"/>`,
    at(40, 220, 1.0, lilac("#B14FD6")), at(100, 224, 0.95, tulip(f2[0], f2[1])), at(165, 222, 1.05, daisy("#fff", "#FFC83D")),
    at(238, 224, 1.0, peony("#E85FA6", "#F5A3CB", "#FBD0E4")), at(310, 224, 0.95, tulip(f1[0], f1[1], 86)),
    at(380, 222, 1.0, daisy("#FDE9F4", "#F2A81D", 70)), at(455, 224, 1.05, peony("#B14FD6", "#D9A0EC", "#EBC9F6", 80)),
    // ramo central
    at(540, 226, 1.1, tulip("#E91E8C", "#F8A5CF", 90)), at(600, 226, 1.25, peony("#F06FB0", "#F8A5CF", "#FDD8EA", 96)), at(662, 226, 1.1, tulip("#7B2CBF", "#B388EB", 90)),
    at(740, 224, 1.0, peony("#9C4DCC", "#C99BEA", "#E6CDF7", 74)), at(812, 224, 1.0, daisy("#fff", "#FFC83D", 74)),
    at(880, 222, 1.0, tulip(f3[0], f3[1], 80)), at(950, 224, 1.05, peony("#E85FA6", "#F5A3CB", "#FBD0E4", 70)), at(1022, 222, 1.0, lilac("#9C4DCC", 80)),
    at(1090, 224, 1.0, daisy("#FDE9F4", "#F2A81D")), at(1155, 222, 1.0, tulip("#E91E8C", "#F8A5CF")),
  ].join(""));
}

// ───────────────────────── Pascuas ─────────────────────────

const easterEgg = (base: string, accent: string, pattern: "zig" | "dots" | "bands" | "stars" | "plain", accent2 = "#fff") => {
  const shape = "M0,-46 C17,-46 26,-22 26,-12 C26,-1 15,3 0,3 C-15,3 -26,-1 -26,-12 C-26,-22 -17,-46 0,-46 Z";
  let deco = "";
  if (pattern === "zig") deco = `<path d="M-22,-22 l6,-8 l6,8 l6,-8 l6,8 l6,-8 l6,8 l6,-8" stroke="${accent}" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M-24,-8 l6,-7 l6,7 l6,-7 l6,7 l6,-7 l6,7 l6,-7" stroke="${accent2}" stroke-width="3.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (pattern === "dots") deco = [[-9, -30], [9, -30], [0, -20], [-16, -14], [16, -14], [-6, -6], [8, -5]].map(([x, y]) => dot(x, y, 3.4, accent)).join("") + dot(0, -38, 2.6, accent2);
  if (pattern === "bands") deco = `<rect x="-26" y="-34" width="52" height="7" fill="${accent}" opacity=".95"/><rect x="-26" y="-18" width="52" height="8" fill="${accent2}" opacity=".9"/><rect x="-26" y="-4" width="52" height="4" fill="${accent}" opacity=".95"/>`;
  if (pattern === "stars") deco = star5(-8, -26, 6, accent) + star5(9, -14, 6, accent2) + star5(-12, -8, 4.4, accent2) + star5(10, -33, 4.4, accent2);
  return `<defs><clipPath id="egg-${base.slice(1)}-${pattern}"><path d="${shape}"/></clipPath></defs><path d="${shape}" fill="${base}"/><g clip-path="url(#egg-${base.slice(1)}-${pattern})">${deco}</g>
  <ellipse cx="-10" cy="-30" rx="4" ry="8" fill="#fff" opacity=".35" transform="rotate(20 -10 -30)"/>`;
};

const bunny = () =>
  `<ellipse cx="0" cy="1" rx="46" ry="5" fill="#000" opacity=".1"/>
  <ellipse cx="-14" cy="-120" rx="8" ry="28" fill="#FFFFFF" stroke="#E5E0EC" stroke-width="1.6" transform="rotate(-10 -14 -120)"/><ellipse cx="-14" cy="-120" rx="4" ry="21" fill="#F8B9D2" transform="rotate(-10 -14 -120)"/>
  <ellipse cx="16" cy="-122" rx="8" ry="28" fill="#FFFFFF" stroke="#E5E0EC" stroke-width="1.6" transform="rotate(12 16 -122)"/><ellipse cx="16" cy="-122" rx="4" ry="21" fill="#F8B9D2" transform="rotate(12 16 -122)"/>
  <ellipse cx="0" cy="-36" rx="34" ry="38" fill="#FFFFFF" stroke="#E5E0EC" stroke-width="1.6"/><ellipse cx="0" cy="-30" rx="20" ry="26" fill="#FBF6FF"/>
  <ellipse cx="-24" cy="-4" rx="18" ry="8" fill="#FFFFFF" stroke="#E5E0EC" stroke-width="1.6"/><ellipse cx="24" cy="-4" rx="18" ry="8" fill="#FFFFFF" stroke="#E5E0EC" stroke-width="1.6"/>
  <circle cx="0" cy="-86" r="26" fill="#FFFFFF" stroke="#E5E0EC" stroke-width="1.6"/>
  ${dot(-9, -90, 3.6, "#3A2A4A")}${dot(9, -90, 3.6, "#3A2A4A")}${dot(-8, -91, 1.1, "#fff")}${dot(10, -91, 1.1, "#fff")}
  <path d="M-4,-82 L4,-82 L0,-77 Z" fill="#F29CC3"/><path d="M0,-77 V-72 M0,-72 Q-5,-68 -9,-72 M0,-72 Q5,-68 9,-72" stroke="#7A5A8A" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  ${dot(-17, -78, 4.6, "#F8B9D2", 0.7)}${dot(17, -78, 4.6, "#F8B9D2", 0.7)}
  <path d="M-26,-82 H-40 M-26,-77 L-38,-72 M26,-82 H40 M26,-77 L38,-72" stroke="#B7A8C6" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M-14,-62 L0,-56 L14,-62 L14,-52 L0,-58 L-14,-52 Z" fill="#E86AA6"/>${dot(0, -57, 4.4, "#C2478A")}
  <path d="M-22,-44 C-34,-30 -30,-16 -20,-14" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M-22,-44 C-34,-30 -30,-16 -20,-14" stroke="#E5E0EC" stroke-width="1.4" fill="none" stroke-linecap="round" transform="translate(-5 0)"/>`;

const basket = () =>
  `<ellipse cx="0" cy="2" rx="46" ry="5" fill="#000" opacity=".1"/>
  <path d="M-40,-34 C-52,-92 52,-92 40,-34" stroke="#B07A3C" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M-36,-38 H36 L30,0 H-30 Z" fill="#C9904A"/><path d="M-34,-28 H34 M-32,-18 H32 M-31,-8 H31" stroke="#A9712F" stroke-width="2.4"/><path d="M-20,-38 L-18,0 M-4,-38 V0 M12,-38 L10,0 M26,-38 L22,0" stroke="#A9712F" stroke-width="2"/>
  <path d="M-38,-38 C-30,-52 -20,-48 -14,-42 C-8,-56 4,-54 8,-44 C14,-56 26,-52 38,-38 Z" fill="#7FCB8E"/>
  <g transform="translate(-16 -44) scale(.62)">${easterEgg("#F4B6D2", "#fff", "dots")}</g><g transform="translate(6 -46) scale(.66)">${easterEgg("#9BD3F2", "#fff", "zig", "#F8E08A")}</g><g transform="translate(26 -42) scale(.58)">${easterEgg("#F8E08A", "#E86AA6", "bands")}</g>`;

const chick = () =>
  `<ellipse cx="0" cy="1" rx="20" ry="3.4" fill="#000" opacity=".1"/><circle cx="0" cy="-20" r="20" fill="#FFD84A"/><circle cx="0" cy="-48" r="15" fill="#FFD84A"/>
  <path d="M-16,-22 C-34,-30 -36,-14 -20,-12 Z" fill="#F4BE2A"/>${dot(-5, -52, 2.4, "#3A2A4A")}${dot(6, -52, 2.4, "#3A2A4A")}<path d="M-5,-46 L6,-46 L0.5,-40 Z" fill="#F57C28"/>
  <path d="M-3,-62 Q0,-70 6,-64" stroke="#F4BE2A" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M-6,0 V-4 M6,0 V-4" stroke="#F57C28" stroke-width="3" stroke-linecap="round"/>`;

const grass = (c: string) => {
  let out = "";
  for (let i = 0; i < 160; i++) {
    const x = i * 7.6;
    const h = 14 + ((i * 37) % 17);
    out += `<path d="M${x},240 Q${x + ((i % 3) - 1) * 5},${240 - h * 0.6} ${x + ((i % 5) - 2) * 3},${240 - h}" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  return out;
};

export function pascuasScene(): string {
  return grow(1.08, [
    `<path d="M0,240 V196 C200,176 380,208 600,192 C820,176 1000,206 1200,188 V240 Z" fill="#B8E6BF"/><path d="M0,240 V214 C260,198 460,226 700,212 C900,200 1060,222 1200,210 V240 Z" fill="#8FD0A8"/>`,
    sparkle(90, 40, 8, "#fff"), sparkle(1110, 50, 8, "#fff"), sparkle(430, 34, 6, "#fff"), sparkle(790, 30, 6, "#fff"),
    at(60, 214, 1.0, daisy("#fff", "#FFC83D", 56)), at(120, 220, 0.9, tulip("#F29CC3", "#F8C2DB", 60)),
    at(190, 218, 1.1, easterEgg("#F4B6D2", "#E86AA6", "zig")), at(250, 220, 1.0, easterEgg("#9BD3F2", "#fff", "dots", "#4C9ED9")),
    at(330, 216, 1.15, chick()),
    at(430, 214, 1.15, basket()),
    at(600, 214, 1.08, bunny()),
    at(740, 216, 1.15, easterEgg("#F8E08A", "#E86AA6", "bands", "#fff")), at(804, 216, 1.2, easterEgg("#C7A8F0", "#fff", "stars", "#F8E08A")), at(872, 218, 1.05, easterEgg("#8FD9B6", "#fff", "zig", "#F4B6D2")),
    at(950, 216, 1.1, chick()), at(1030, 220, 0.95, tulip("#F29CC3", "#F8C2DB", 64)), at(1090, 218, 1.0, daisy("#fff", "#FFC83D", 56)), at(1150, 220, 0.9, tulip("#B388EB", "#E3CFFA", 60)),
    grass("#6FBF8A"),
  ].join(""));
}

// ───────────────────────── Cyber Monday ─────────────────────────

export function cyberScene(): string {
  let grid = "";
  for (let i = -14; i <= 14; i++) grid += `<line x1="600" y1="150" x2="${600 + i * 130}" y2="240" stroke="#00E5FF" stroke-width="1.6" opacity=".55"/>`;
  [156, 164, 176, 192, 214, 240].forEach((y) => (grid += `<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="#7C4DFF" stroke-width="1.6" opacity=".7"/>`));
  const neonCart = `<g stroke="#00E5FF" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-50,-92 H-32 L-16,-34 H38 L50,-72 H-26"/><path d="M-20,-66 H44 M-16,-50 H40"/><circle cx="-6" cy="-14" r="8"/><circle cx="28" cy="-14" r="8"/></g>`;
  const neonBolt = (c: string) => `<path d="M12,-70 L-18,-26 H-2 L-12,0 L20,-46 H4 Z" fill="none" stroke="${c}" stroke-width="4.6" stroke-linejoin="round"/>`;
  const neonPercent = (c: string) => `<g stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"><circle cx="-16" cy="-52" r="10"/><circle cx="16" cy="-20" r="10"/><path d="M24,-64 L-24,-8"/></g>`;
  return [
    `<defs><linearGradient id="cy-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB300"/><stop offset=".5" stop-color="#FF2E93"/><stop offset="1" stop-color="#7C4DFF"/></linearGradient></defs>`,
    `<circle cx="600" cy="118" r="78" fill="url(#cy-sun)"/>`,
    [100, 112, 124, 136, 148].map((y, i) => `<rect x="520" y="${y}" width="160" height="${2 + i * 1.6}" fill="#150A3A"/>`).join(""),
    grid,
    sparkle(90, 50, 9, "#fff"), sparkle(1100, 60, 9, "#fff"), sparkle(330, 36, 6, "#5CF0FF"), sparkle(880, 34, 6, "#FF8FB8"),
    at(200, 214, 1.15, neonCart),
    at(330, 214, 1.1, neonPercent("#FF2E93")),
    at(450, 214, 1.1, neonBolt("#FFD60A")),
    at(770, 214, 1.1, neonBolt("#5CF0FF")),
    at(880, 214, 1.1, neonPercent("#00E5FF")),
    at(1000, 214, 1.15, `<g stroke="#FF2E93" stroke-width="5" fill="none" stroke-linejoin="round"><rect x="-34" y="-70" width="68" height="46" rx="5"/><path d="M-12,-24 L-16,-8 H16 L12,-24"/></g><path d="M-14,-58 L-2,-46 L-14,-34" stroke="#00E5FF" stroke-width="4.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M4,-34 H18" stroke="#00E5FF" stroke-width="4.4" stroke-linecap="round"/>`),
  ].join("");
}

// ───────────────────────── Día de la Madre ─────────────────────────

const teaCup = () =>
  `<ellipse cx="0" cy="2" rx="36" ry="5" fill="#000" opacity=".1"/><ellipse cx="0" cy="-2" rx="34" ry="6" fill="#fff" stroke="#EBC9CF" stroke-width="1.6"/>
  <path d="M-24,-40 H24 C24,-12 12,-4 0,-4 C-12,-4 -24,-12 -24,-40 Z" fill="#fff" stroke="#EBC9CF" stroke-width="1.6"/><path d="M24,-34 C42,-36 42,-14 22,-14" stroke="#EBC9CF" stroke-width="5" fill="none"/>
  <ellipse cx="0" cy="-40" rx="24" ry="5" fill="#C98763"/>${heart(0, -22, 7, "#E8788A")}
  <path d="M-6,-52 C-12,-62 4,-66 -2,-78 M8,-52 C2,-62 18,-66 12,-78" stroke="#D9B8BE" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>`;

export function diaMadreScene(): string {
  return grow(1.12, [
    heart(90, 50, 10, "#F28FA0", 0.8), heart(250, 100, 7, "#E8788A", 0.7), heart(450, 40, 9, "#F8C9D0", 0.95), heart(760, 46, 9, "#F28FA0", 0.8), heart(940, 100, 8, "#E8788A", 0.7), heart(1110, 44, 11, "#F8C9D0", 0.95),
    `<path d="M0,240 V210 C220,194 420,224 640,210 C860,196 1020,224 1200,204 V240 Z" fill="#F8B8C0" opacity=".6"/>`,
    at(50, 222, 1, peony("#E8788A", "#F5A3AF", "#FBD0D6")), at(120, 224, 0.95, tulip("#C93A52", "#F28FA0")), at(190, 224, 1.0, daisy("#fff", "#FFC83D")),
    at(290, 214, 1.05, giftBox("#C93A52", "#FBD0D6", 50, 38)), at(360, 218, 0.85, giftBox("#F28FA0", "#fff", 40, 30)),
    at(470, 220, 1.2, peony("#C93A52", "#E8788A", "#F5A3AF", 90)), at(540, 224, 1.1, tulip("#E8788A", "#FBD0D6", 90)),
    at(620, 222, 1.3, peony("#F06FA0", "#F8A5CB", "#FDD8EA", 100)),
    at(700, 224, 1.1, tulip("#C93A52", "#F28FA0", 90)), at(770, 220, 1.2, peony("#E8788A", "#F5A3AF", "#FBD0D6", 90)),
    at(880, 220, 1.05, teaCup()),
    at(970, 224, 1.0, daisy("#fff", "#FFC83D", 70)), at(1040, 222, 1.0, lilac("#C77DDB")), at(1110, 224, 1.0, peony("#E8788A", "#F5A3AF", "#FBD0D6")), at(1170, 224, 0.95, tulip("#C93A52", "#F28FA0")),
  ].join(""));
}

// ───────────────────────── Día del Padre ─────────────────────────

const necktie = () =>
  `<path d="M-14,-96 H14 L10,-80 H-10 Z" fill="#164A70"/><path d="M-10,-80 H10 L26,-14 L0,6 L-26,-14 Z" fill="#1F5F8B"/>
  <path d="M-8,-60 L8,-70 M-12,-44 L12,-56 M-16,-28 L16,-42" stroke="#E0A526" stroke-width="4" stroke-linecap="round"/><path d="M-10,-80 H10 L8,-72 H-8 Z" fill="#164A70"/>`;
const mug = () =>
  `<ellipse cx="0" cy="2" rx="32" ry="4.6" fill="#000" opacity=".1"/><rect x="-24" y="-52" width="48" height="52" rx="7" fill="#1F5F8B"/><path d="M24,-42 C46,-44 46,-12 24,-12" stroke="#1F5F8B" stroke-width="8" fill="none"/>
  <ellipse cx="0" cy="-52" rx="24" ry="5" fill="#5B2E15"/>${star5(0, -26, 11, "#E0A526")}
  <path d="M-8,-64 C-14,-74 2,-78 -4,-90 M8,-64 C2,-74 18,-78 12,-90" stroke="#98B2C2" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".9"/>`;
const watch = () =>
  `<rect x="-14" y="-110" width="28" height="30" rx="4" fill="#2B4659"/><rect x="-14" y="-30" width="28" height="30" rx="4" fill="#2B4659"/>
  <circle cx="0" cy="-55" r="30" fill="#E0A526"/><circle cx="0" cy="-55" r="25" fill="#F7F3E8"/>
  <path d="M0,-55 V-73 M0,-55 L13,-48" stroke="#1F2F3A" stroke-width="3.4" stroke-linecap="round"/>${dot(0, -55, 3, "#1F2F3A")}
  <path d="M0,-79 v4 M0,-31 v4 M-24,-55 h4 M20,-55 h4" stroke="#1F2F3A" stroke-width="2.4" stroke-linecap="round"/>`;
const compass = () =>
  `<circle cx="0" cy="-42" r="38" fill="#E0A526"/><circle cx="0" cy="-42" r="31" fill="#F7F3E8"/><rect x="-5" y="-86" width="10" height="9" rx="2" fill="#B8801A"/>
  <path d="M0,-70 L7,-42 L0,-14 L-7,-42 Z" fill="#C0392B" opacity="0"/><path d="M0,-70 L7,-42 L-7,-42 Z" fill="#C0392B"/><path d="M0,-14 L7,-42 L-7,-42 Z" fill="#1F5F8B"/>${dot(0, -42, 3.4, "#fff")}`;
export function diaPadreScene(): string {
  return grow(1.1, [
    star5(110, 50, 10, "#E0A526"), star5(300, 92, 7, "#2B77AB"), star5(480, 38, 8, "#E0A526"), star5(740, 40, 8, "#2B77AB"), star5(930, 90, 9, "#E0A526"), star5(1110, 48, 10, "#2B77AB"),
    `<path d="M0,240 V212 C220,196 420,224 640,210 C860,198 1020,224 1200,206 V240 Z" fill="#9FC3E0" opacity=".6"/>`,
    at(110, 218, 1.1, giftBox("#1F5F8B", "#E0A526", 54, 42)), at(190, 222, 0.85, giftBox("#E0A526", "#1F5F8B", 42, 32)),
    at(310, 218, 1.1, mug()),
    at(430, 220, 1.2, necktie()),
    at(600, 218, 1.3, compass()),
    at(740, 220, 1.0, watch()),
    at(850, 222, 1.2, necktie()),
    at(960, 218, 1.05, mug()),
    at(1070, 218, 1.1, giftBox("#E0A526", "#1F5F8B", 52, 40)),
  ].join(""));
}

// ───────────────────────── Noche de brujas ─────────────────────────

const pumpkin = (glow = true) =>
  `<ellipse cx="0" cy="2" rx="40" ry="5" fill="#000" opacity=".25"/><rect x="-4" y="-66" width="8" height="14" rx="3" fill="#4A7A2E"/>
  <ellipse cx="-20" cy="-30" rx="22" ry="30" fill="#E86A00"/><ellipse cx="20" cy="-30" rx="22" ry="30" fill="#E86A00"/><ellipse cx="0" cy="-30" rx="22" ry="32" fill="#FF8A1F"/>
  <path d="M-22,-60 C-30,-30 -24,-6 -10,0 M22,-60 C30,-30 24,-6 10,0" stroke="#C85A00" stroke-width="2" fill="none" opacity=".7"/>
  <path d="M-18,-40 L-8,-48 L-2,-38 Z M18,-40 L8,-48 L2,-38 Z" fill="${glow ? "#FFE066" : "#3A1A00"}"/><path d="M-6,-26 L0,-32 L6,-26 Z" fill="${glow ? "#FFE066" : "#3A1A00"}"/>
  <path d="M-22,-18 L-14,-8 L-8,-16 L0,-6 L8,-16 L14,-8 L22,-18 C12,-10 -12,-10 -22,-18 Z" fill="${glow ? "#FFE066" : "#3A1A00"}"/>`;
const ghost = () =>
  `<path d="M-26,0 V-52 C-26,-84 26,-84 26,-52 V0 L16,-10 L8,0 L0,-10 L-8,0 L-16,-10 Z" fill="#F4EEFA"/><ellipse cx="-9" cy="-54" rx="4.2" ry="6.4" fill="#2A1A3A"/><ellipse cx="9" cy="-54" rx="4.2" ry="6.4" fill="#2A1A3A"/><ellipse cx="0" cy="-40" rx="5" ry="6.5" fill="#2A1A3A"/>
  <path d="M-26,-40 C-38,-44 -40,-30 -30,-28" stroke="#F4EEFA" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M26,-40 C38,-44 40,-30 30,-28" stroke="#F4EEFA" stroke-width="7" fill="none" stroke-linecap="round"/>`;
const bat = () => `<path d="M0,-8 C-8,-22 -26,-24 -40,-14 C-32,-14 -28,-8 -24,-2 C-18,-8 -10,-6 -6,2 C-2,-2 2,-2 6,2 C10,-6 18,-8 24,-2 C28,-8 32,-14 40,-14 C26,-24 8,-22 0,-8 Z" fill="#241038"/><circle cx="-3" cy="-12" r="1.8" fill="#FFB347"/><circle cx="3" cy="-12" r="1.8" fill="#FFB347"/>`;
const witchHat = () =>
  `<ellipse cx="0" cy="-8" rx="44" ry="9" fill="#2A1840"/><path d="M-26,-12 C-22,-50 -8,-78 14,-100 C10,-80 20,-62 26,-12 Z" fill="#33204F"/><rect x="-26" y="-26" width="52" height="9" fill="#FF7A00"/><rect x="-6" y="-28" width="12" height="13" rx="2" fill="none" stroke="#FFD27A" stroke-width="2.6"/>`;
const deadTree = () =>
  `<path d="M0,0 C-4,-40 6,-70 0,-110 M0,-60 C-20,-74 -34,-72 -44,-86 M0,-76 C16,-92 26,-92 38,-108 M-24,-72 C-34,-70 -40,-62 -44,-60 M20,-92 C30,-90 36,-84 40,-78 M0,-100 C-8,-112 -12,-118 -20,-122" stroke="#0F0818" stroke-width="7" fill="none" stroke-linecap="round"/>`;
const candy = () => `<path d="M-16,0 H16 L8,-34 H-8 Z" fill="#fff"/><path d="M-12,-14 H12 L8,-34 H-8 Z" fill="#FF8A1F"/><path d="M-16,0 H16 L14,-14 H-14 Z" fill="#FFE066"/>`;

export function halloweenScene(): string {
  return [
    `<circle cx="600" cy="92" r="70" fill="#FFD9A0" opacity=".18"/><circle cx="600" cy="92" r="52" fill="#FFE2B0"/><circle cx="584" cy="80" r="8" fill="#F2CC90" opacity=".7"/><circle cx="616" cy="104" r="11" fill="#F2CC90" opacity=".7"/><circle cx="606" cy="72" r="5" fill="#F2CC90" opacity=".7"/>`,
    at(420, 70, 1.1, bat(), -8), at(520, 40, 0.8, bat(), 6), at(790, 54, 1.0, bat(), 10), at(880, 100, 0.7, bat(), -6), at(700, 30, 0.6, bat(), 4),
    sparkle(90, 40, 8, "#B28DFF"), sparkle(1110, 48, 8, "#B28DFF"), sparkle(330, 34, 6, "#FFD27A"), sparkle(980, 30, 6, "#FFD27A"),
    `<path d="M0,240 V196 C180,180 360,208 560,196 C760,184 980,208 1200,192 V240 Z" fill="#0F0818"/>`,
    at(80, 206, 1.3, deadTree()), at(1130, 206, 1.4, deadTree()),
    at(210, 216, 1.2, pumpkin()), at(300, 218, 0.85, pumpkin()),
    at(410, 214, 1.15, ghost()), at(500, 218, 1.0, witchHat()), at(600, 218, 1.45, pumpkin()),
    at(710, 218, 1.0, candy()), at(780, 214, 1.1, ghost()), at(880, 216, 1.2, pumpkin()), at(960, 220, 0.9, witchHat()), at(1040, 218, 1.0, pumpkin(false)),
  ].join("");
}

// ───────────────────────── Luna llena ─────────────────────────

export function lunaLlenaScene(): string {
  const stars = [[60, 40, 6], [140, 110, 4], [230, 36, 7], [330, 90, 5], [430, 28, 6], [790, 32, 6], [880, 96, 5], [980, 40, 7], [1070, 110, 4], [1150, 36, 6], [520, 150, 4], [700, 150, 4]]
    .map(([x, y, r]) => sparkle(x, y, r, "#F5E7B5")).join("");
  const phase = (cx: number, mode: number) => `<circle cx="${cx}" cy="0" r="16" fill="#F5E7B5"/>${mode === 0 ? "" : `<circle cx="${cx + (mode === 1 ? 9 : mode === 2 ? 0 : -9)}" cy="0" r="${mode === 2 ? 0 : 15}" fill="#0F1630"/>`}`;
  return [
    `<defs><radialGradient id="lu-glow"><stop offset="0" stop-color="#F5E7B5" stop-opacity=".5"/><stop offset="1" stop-color="#F5E7B5" stop-opacity="0"/></radialGradient></defs>`,
    stars,
    `<circle cx="600" cy="98" r="130" fill="url(#lu-glow)"/><circle cx="600" cy="98" r="72" fill="#F8EFC8"/>`,
    `<circle cx="578" cy="78" r="11" fill="#E6D9A8"/><circle cx="624" cy="112" r="15" fill="#E6D9A8"/><circle cx="600" cy="140" r="7" fill="#E6D9A8"/><circle cx="634" cy="70" r="6" fill="#E6D9A8"/><circle cx="566" cy="118" r="5" fill="#E6D9A8"/>`,
    `<path d="M0,240 V188 L120,150 L230,196 L360,140 L470,200 L600,176 L740,206 L860,146 L980,196 L1100,156 L1200,196 V240 Z" fill="#0E1530"/><path d="M0,240 V214 L160,186 L300,220 L460,196 L620,224 L800,198 L960,224 L1100,200 L1200,216 V240 Z" fill="#080D22"/>`,
    `<g transform="translate(180 76)">${[0, 1, 2, 3].map((m, i) => `<g transform="translate(${i * 40} 0)">${phase(0, m)}</g>`).join("")}</g>`,
    `<g transform="translate(900 76)">${[3, 2, 1, 0].map((m, i) => `<g transform="translate(${i * 40} 0)">${phase(0, m)}</g>`).join("")}</g>`,
  ].join("");
}

// ───────────────────────── Primavera ─────────────────────────

const bee = () =>
  `<ellipse cx="-8" cy="-14" rx="10" ry="6" fill="#DDEFFF" opacity=".85" transform="rotate(-25 -8 -14)"/><ellipse cx="6" cy="-14" rx="10" ry="6" fill="#DDEFFF" opacity=".85" transform="rotate(25 6 -14)"/>
  <ellipse cx="0" cy="0" rx="14" ry="10" fill="#FFC83D"/><path d="M-5,-9 V9 M3,-9 V9" stroke="#3A2A1A" stroke-width="4"/><circle cx="-13" cy="-1" r="6" fill="#3A2A1A"/>`;
const sun = (c: string) => {
  let rays = "";
  for (let i = 0; i < 14; i++) rays += `<path d="M0,-52 L5,-66 L-5,-66 Z" fill="${c}" transform="rotate(${i * (360 / 14)})"/>`;
  return `${rays}<circle r="40" fill="${c}"/><circle r="32" fill="#FFE27A" opacity=".5"/>`;
};
export function primaveraScene(): string {
  return grow(1.1, [
    `<g transform="translate(1050 70)">${sun("#FFC83D")}</g>`,
    at(190, 86, 1.1, butterfly("#F28AB2", "#FFE3F1"), -12), at(460, 56, 0.9, butterfly("#7BC8F2", "#fff"), 10), at(800, 100, 1.0, butterfly("#C77DDB", "#F8D7F2"), -8),
    at(330, 120, 1.0, bee(), -10), at(650, 70, 0.9, bee(), 8),
    `<path d="M0,240 V200 C200,180 400,214 620,198 C840,182 1020,212 1200,194 V240 Z" fill="#CDE8A8"/><path d="M0,240 V218 C240,204 480,230 720,214 C940,202 1080,224 1200,212 V240 Z" fill="#A6D58A"/>`,
    at(50, 222, 1, tulip("#F28AB2", "#F9C4DA", 70)), at(115, 224, 0.95, daisy("#fff", "#FFC83D", 64)), at(180, 224, 1.0, tulip("#FFC83D", "#FFE27A", 72)),
    at(260, 224, 1.05, peony("#F28AB2", "#F9C4DA", "#FDE3EF", 66)), at(340, 224, 1.0, daisy("#FDE9F4", "#F2A81D", 70)), at(415, 224, 1.0, tulip("#B388EB", "#E3CFFA", 78)),
    at(500, 224, 1.1, peony("#FFC83D", "#FFE27A", "#FFF3BF", 80)), at(580, 226, 1.15, tulip("#F28AB2", "#F9C4DA", 86)), at(660, 224, 1.1, daisy("#fff", "#FFC83D", 76)),
    at(740, 224, 1.0, tulip("#E85FA6", "#F5A3CB", 72)), at(820, 224, 1.0, peony("#C77DDB", "#E6CDF7", "#F4E8FB", 68)), at(900, 224, 1.0, daisy("#FDE9F4", "#F2A81D", 66)),
    at(975, 224, 1.0, tulip("#FFC83D", "#FFE27A", 74)), at(1050, 224, 1.0, lilac("#B388EB", 74)), at(1125, 224, 1.0, tulip("#F28AB2", "#F9C4DA", 70)),
  ].join(""));
}

// ───────────────────────── Verano ─────────────────────────

const umbrella = () =>
  `<path d="M0,0 V-96" stroke="#6B4226" stroke-width="4" stroke-linecap="round"/>
  <path d="M-62,-84 C-50,-120 50,-120 62,-84 Z" fill="#E8590C"/><path d="M-62,-84 C-54,-114 -30,-120 -18,-118 C-26,-108 -28,-96 -26,-84 Z" fill="#fff"/><path d="M-10,-120 C-14,-108 -14,-96 -10,-84 H10 C14,-96 14,-108 10,-120 Z" fill="#fff"/><path d="M18,-118 C30,-120 54,-114 62,-84 H26 C28,-96 26,-108 18,-118 Z" fill="#fff"/>
  <path d="M-62,-84 C-50,-120 50,-120 62,-84" stroke="#C94A08" stroke-width="2.4" fill="none"/>`;
const icecream = () =>
  `<path d="M-14,-52 L0,0 L14,-52 Z" fill="#E0A55A"/><path d="M-9,-40 L9,-40 M-6,-28 L6,-28 M-12,-48 L-2,-4 M12,-48 L2,-4" stroke="#C48435" stroke-width="1.6"/>
  <circle cx="0" cy="-62" r="17" fill="#F8A5CB"/><circle cx="-2" cy="-84" r="15" fill="#FFE9A3"/>${dot(-6, -66, 2, "#fff", 0.6)}${dot(5, -58, 2, "#C2478A")}${dot(-7, -86, 2, "#C48435")}`;
const shell = () => `<path d="M0,0 C-30,-6 -34,-40 0,-46 C34,-40 30,-6 0,0 Z" fill="#F8C9A0"/><path d="M0,0 V-44 M-12,-4 L-18,-38 M12,-4 L18,-38 M-22,-8 L-28,-30 M22,-8 L28,-30" stroke="#E8A070" stroke-width="2.4" fill="none"/>`;
const sunglasses = () => `<path d="M-40,-40 H40" stroke="#2B1500" stroke-width="5" stroke-linecap="round"/><path d="M-38,-40 H-6 V-20 C-6,-6 -34,-6 -38,-22 Z" fill="#2B1500"/><path d="M38,-40 H6 V-20 C6,-6 34,-6 38,-22 Z" fill="#2B1500"/><path d="M-30,-34 L-22,-36 M14,-34 L22,-36" stroke="#fff" stroke-width="2.6" opacity=".5" stroke-linecap="round"/>`;
const wave = (c: string, y: number) => {
  let d = `M0,240 V${y}`;
  for (let x = 0; x < 1200; x += 100) d += ` q25,-16 50,0 t50,0`;
  return `<path d="${d} V240 Z" fill="${c}"/>`;
};
export function veranoScene(): string {
  return grow(1.08, [
    `<g transform="translate(180 92)">${sun("#F5B700")}</g>`,
    `<path d="M0,240 V206 C300,190 520,214 760,200 C960,190 1100,206 1200,200 V240 Z" fill="#F7D58A"/>`,
    at(70, 212, 1.2, palm("#2E7D4F")), at(1130, 212, 1.3, palm("#2E7D4F")), at(1060, 214, 1.0, palm("#3C9A5F")),
    at(330, 214, 1.15, umbrella()),
    at(460, 220, 1.1, icecream()), at(550, 220, 1.2, sunglasses()), at(650, 220, 1.0, shell()),
    at(760, 214, 1.1, giftBox("#E8590C", "#FFF3D6", 48, 36)), at(840, 220, 0.9, icecream()),
    wave("#4FC3E8", 214), wave("#2AA6D6", 226),
  ].join(""));
}

const SCENES: Record<string, () => string> = {
  navidad: navidadScene,
  "fin-de-ano": finDeAnoScene,
  "black-friday": blackFridayScene,
  reyes: reyesScene,
  "san-valentin": sanValentinScene,
  "dia-mujer": diaMujerScene,
  pascuas: pascuasScene,
  cyber: cyberScene,
  "dia-madre": diaMadreScene,
  "dia-padre": diaPadreScene,
  halloween: halloweenScene,
  "luna-llena": lunaLlenaScene,
  primavera: primaveraScene,
  verano: veranoScene,
};

/** El dibujo completo de una plantilla (SVG de 1200 × 240), o null si no tiene. */
export function getThemeScene(themeId: string): string | null {
  const build = SCENES[themeId];
  if (!build) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 240" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Ilustración de la campaña" width="100%" height="100%">${build()}</svg>`;
}

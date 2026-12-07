/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  // La sección "Artículos" ahora se llama "Blog". Redirección permanente (301): los enlaces
  // viejos, los compartidos en redes y el posicionamiento en Google pasan solos a la dirección nueva.
  async redirects() {
    return [
      { source: "/articulos", destination: "/blog", permanent: true },
      { source: "/articulos/:slug", destination: "/blog/:slug", permanent: true },
      // Dos artículos tenían la dirección mal escrita; al corregirla en el panel, la vieja pasa a la nueva.
      {
        source: "/blog/luna-llena-en-tauro-26-octubre-2026-url-canonica-httpszodiacnoirwebcomarticulosluna-llena-en-tauro-26-octubre-2026",
        destination: "/blog/luna-llena-en-tauro-26-octubre-2026",
        permanent: true,
      },
      {
        source: "/blog/hotoscopo-astrologia-semanal-18-25-octubre-2026-mercurio-retrogrado-sol-escorpio",
        destination: "/blog/horoscopo-astrologia-semanal-18-25-octubre-2026-mercurio-retrogrado-sol-escorpio",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

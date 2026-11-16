import { NextResponse } from "next/server";

// Google AdSense exige un archivo ads.txt en la raíz del dominio con tu Publisher ID.
// El ID está escrito directamente aquí, así no depende de variables de entorno.
export async function GET() {
  const body = "google.com, pub-6856045985080711, DIRECT, f08c47fec0942fa0";

  return new NextResponse(body, { headers: { "Content-Type": "text/plain" } });
}

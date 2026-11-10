// Comprobación de las claves de PayPal real (Live). Solo le pide a PayPal un "permiso de acceso"
// para ver si las claves son válidas. NO crea pagos, NO cobra y NO mueve dinero.

export type PaypalCheckResult = {
  /** "ok": las claves son válidas · "keys": PayPal no las aceptó · "missing": faltan en Vercel · "error": no se pudo consultar */
  status: "ok" | "keys" | "missing" | "error";
  /** Valor de PAYPAL_ENV: "live" (o sin cargar), "sandbox" u otro. */
  env: "live" | "sandbox" | "otro";
};

export async function checkPaypalLiveConnection(): Promise<PaypalCheckResult> {
  const rawEnv = (process.env.PAYPAL_ENV ?? "").trim().toLowerCase();
  const env: PaypalCheckResult["env"] = rawEnv === "" || rawEnv === "live" ? "live" : rawEnv === "sandbox" ? "sandbox" : "otro";

  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) return { status: "missing", env };

  try {
    const basic = Buffer.from(`${id}:${secret}`).toString("base64");
    // Siempre contra el PayPal REAL, sin importar PAYPAL_ENV: lo que se verifica es que las claves reales sirvan.
    const res = await fetch("https://api-m.paypal.com/v1/oauth2/token", {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
      cache: "no-store",
    });
    if (res.ok) return { status: "ok", env };
    if (res.status === 401 || res.status === 400) return { status: "keys", env };
    return { status: "error", env };
  } catch {
    return { status: "error", env };
  }
}

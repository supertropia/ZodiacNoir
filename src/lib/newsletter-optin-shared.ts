// Casilla «Quiero recibir el boletín» (nunca viene marcada). Se recuerda en este navegador hasta que la persona
// ingresa, y entonces el servidor la suma a la lista.
export const NEWSLETTER_OPTIN_KEY = "zn-newsletter-optin";
export const NEWSLETTER_SYNC_SESSION_KEY = "zn-newsletter-sync";

export function readNewsletterOptin(): boolean {
  try {
    return window.localStorage.getItem(NEWSLETTER_OPTIN_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveNewsletterOptin(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(NEWSLETTER_OPTIN_KEY, "1");
    else window.localStorage.removeItem(NEWSLETTER_OPTIN_KEY);
  } catch {
    // Sin almacenamiento: la elección vale solo para esta visita.
  }
}

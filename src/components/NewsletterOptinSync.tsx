"use client";

import { useEffect } from "react";
import { NEWSLETTER_OPTIN_KEY, NEWSLETTER_SYNC_SESSION_KEY } from "@/lib/newsletter-optin-shared";

// Una vez por visita, cuando la persona ya ingresó, avisa al servidor para sumarla al boletín si marcó la casilla.
export function NewsletterOptinSync({ loggedIn }: { loggedIn: boolean }) {
  useEffect(() => {
    if (!loggedIn) return;
    try {
      if (window.sessionStorage.getItem(NEWSLETTER_SYNC_SESSION_KEY)) return;
      window.sessionStorage.setItem(NEWSLETTER_SYNC_SESSION_KEY, "1");
    } catch {
      return;
    }
    let optin = false;
    try {
      optin = window.localStorage.getItem(NEWSLETTER_OPTIN_KEY) === "1";
    } catch {
      optin = false;
    }
    fetch("/api/newsletter/optin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optin }),
    })
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (data?.subscribed) {
          try {
            window.localStorage.removeItem(NEWSLETTER_OPTIN_KEY);
          } catch {
            // Nada que limpiar.
          }
        }
      })
      .catch(() => undefined);
  }, [loggedIn]);
  return null;
}

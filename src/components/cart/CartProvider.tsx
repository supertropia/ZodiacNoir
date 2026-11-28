"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CART_STORAGE_KEY, cleanCartIds, type CartVisibility } from "@/lib/cart-shared";
import { CartLoginPrompt } from "@/components/cart/CartLoginPrompt";

// Carrito de compras del lado del navegador.
//
// - Guarda solo la lista de productos (IDs), en este navegador. Los precios los calcula siempre el servidor.
// - Si la persona inició sesión, la lista también se guarda en su cuenta (sin vencimiento): así la encuentra cuando
//   vuelve, desde cualquier dispositivo. Al ingresar, lo que tenía en este navegador se une con lo guardado en su cuenta.
// - Si no inició sesión, al agregar un producto aparece un recuadro chico (no una pantalla completa) que invita a ingresar.

type CartContextValue = {
  /** Quién ve el carrito: nadie, solo la administración (vista previa) o todo el público. */
  visibility: CartVisibility;
  /** true si el carrito está disponible para esta persona (público o vista previa). */
  enabled: boolean;
  loggedIn: boolean;
  /** Ya se leyó el carrito guardado en este navegador. */
  ready: boolean;
  ids: string[];
  count: number;
  has: (id: string) => boolean;
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  /** Hora actual según el servidor (milisegundos): las cuentas regresivas no dependen del reloj del teléfono. */
  now: () => number;
  promptOpen: boolean;
  closePrompt: () => void;
};

const noop = () => undefined;

const DISABLED: CartContextValue = {
  visibility: "hidden",
  enabled: false,
  loggedIn: false,
  ready: true,
  ids: [],
  count: 0,
  has: () => false,
  add: noop,
  remove: noop,
  clear: noop,
  now: () => Date.now(),
  promptOpen: false,
  closePrompt: noop,
};

const CartContext = createContext<CartContextValue>(DISABLED);

/** Para usarlo en cualquier componente. Fuera del proveedor, el carrito figura como no disponible. */
export function useCart(): CartContextValue {
  return useContext(CartContext);
}

const PROMPT_DISMISSED_KEY = "zn-cart-prompt-closed";

export function CartProvider({
  visibility,
  loggedIn,
  serverNow,
  children,
}: {
  visibility: CartVisibility;
  loggedIn: boolean;
  /** Hora del servidor al armar la página (milisegundos). */
  serverNow: number;
  children: ReactNode;
}) {
  const enabled = visibility !== "hidden";
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const clockOffset = useRef(0);
  const syncedWithServer = useRef(false);

  // Diferencia entre el reloj del servidor y el de este dispositivo.
  useEffect(() => {
    clockOffset.current = serverNow - Date.now();
  }, [serverNow]);
  const now = useCallback(() => Date.now() + clockOffset.current, []);

  // Lee el carrito guardado en este navegador.
  useEffect(() => {
    if (!enabled) return;
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      setIds(cleanCartIds(raw ? JSON.parse(raw) : []));
    } catch {
      setIds([]);
    }
    setReady(true);
  }, [enabled]);

  // Guarda el carrito en este navegador cada vez que cambia.
  useEffect(() => {
    if (!enabled || !ready) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Sin almacenamiento (navegación privada): el carrito dura mientras la página siga abierta.
    }
  }, [ids, enabled, ready]);

  // Si se modifica el carrito en otra pestaña, esta se actualiza.
  useEffect(() => {
    if (!enabled) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== CART_STORAGE_KEY) return;
      try {
        setIds(cleanCartIds(event.newValue ? JSON.parse(event.newValue) : []));
      } catch {
        // Se ignora un valor ilegible.
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [enabled]);

  // Con la sesión iniciada: se une lo de este navegador con lo guardado en la cuenta.
  useEffect(() => {
    if (!enabled || !loggedIn || !ready) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/carrito/guardado", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const saved = cleanCartIds(data?.ids);
        setIds((current) => cleanCartIds([...saved, ...current]));
        syncedWithServer.current = true;
      } catch {
        // Sin conexión: se vuelve a intentar la próxima vez que se abra la página.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, loggedIn, ready]);

  // Con la sesión iniciada: cada cambio se guarda en la cuenta (con una pequeña espera para no enviar de más).
  useEffect(() => {
    if (!enabled || !loggedIn || !ready || !syncedWithServer.current) return;
    const timer = setTimeout(() => {
      fetch("/api/carrito/guardado", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      }).catch(() => undefined);
    }, 400);
    return () => clearTimeout(timer);
  }, [ids, enabled, loggedIn, ready]);

  const add = useCallback(
    (id: string) => {
      if (!enabled) return;
      setIds((current) => cleanCartIds([...current, id]));
      if (!loggedIn) {
        let dismissed = false;
        try {
          dismissed = window.sessionStorage.getItem(PROMPT_DISMISSED_KEY) === "1";
        } catch {
          // Se muestra el recuadro igual.
        }
        if (!dismissed) setPromptOpen(true);
      }
    },
    [enabled, loggedIn]
  );

  const remove = useCallback((id: string) => setIds((current) => current.filter((x) => x !== id)), []);
  const clear = useCallback(() => setIds([]), []);
  const closePrompt = useCallback(() => {
    setPromptOpen(false);
    try {
      window.sessionStorage.setItem(PROMPT_DISMISSED_KEY, "1");
    } catch {
      // Sin almacenamiento: el recuadro puede volver a aparecer.
    }
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      visibility,
      enabled,
      loggedIn,
      ready,
      ids,
      count: ids.length,
      has: (id: string) => ids.includes(id),
      add,
      remove,
      clear,
      now,
      promptOpen: promptOpen && enabled && !loggedIn,
      closePrompt,
    }),
    [visibility, enabled, loggedIn, ready, ids, add, remove, clear, now, promptOpen, closePrompt]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      {enabled && <CartLoginPrompt />}
    </CartContext.Provider>
  );
}

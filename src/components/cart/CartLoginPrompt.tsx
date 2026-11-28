"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signIn } from "next-auth/react";
import { useCart } from "@/components/cart/CartProvider";
import { readRememberChoice, saveRememberChoice } from "@/lib/remember-device";
import { NewsletterOptinCheckbox } from "@/components/NewsletterOptinCheckbox";

// Recuadro chico que aparece sobre la página (no es una pantalla completa y se cierra con un toque) cuando alguien
// agrega un producto al carrito sin haber ingresado. No bloquea nada: puede seguir mirando la web.
export function CartLoginPrompt() {
  const { promptOpen, closePrompt } = useCart();
  const pathname = usePathname() || "/";
  if (!promptOpen) return null;

  const back = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "/";

  return (
    <div
      role="dialog"
      aria-label="Producto agregado al carrito"
      className="fixed inset-x-3 bottom-3 z-[60] rounded-2xl border border-gold/40 bg-noir-bg p-4 shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[24rem]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-lg text-gold-pale">Agregado a tu carrito ✓</p>
        <button
          type="button"
          onClick={closePrompt}
          aria-label="Cerrar"
          className="focus-ring -mr-1 -mt-1 rounded-full px-2 py-1 font-ui text-lg leading-none text-gold-dim hover:text-gold"
        >
          ×
        </button>
      </div>
      <p className="mt-1 font-ui text-sm leading-snug text-gold-pale/85">
        Ingresa para guardar tu carrito: así lo encuentras cuando vuelvas, desde cualquier dispositivo. Para pagar necesitarás tu cuenta.
      </p>
      <NewsletterOptinCheckbox className="mt-3" />
      <div className="mt-3 grid gap-2">
        <button
          type="button"
          onClick={() => {
            saveRememberChoice(readRememberChoice());
            signIn("google", { callbackUrl: back });
          }}
          className="focus-ring rounded-full border border-gold/40 bg-noir-surface px-4 py-2.5 font-ui text-sm text-gold-pale transition hover:border-gold hover:bg-gold/10"
        >
          Continuar con Google
        </button>
        <Link
          href={`/ingresar?volver=${encodeURIComponent(back)}`}
          className="focus-ring rounded-full bg-gold px-4 py-2.5 text-center font-ui text-sm font-medium text-noir-bg transition hover:bg-gold-bright"
        >
          Ingresar o crear cuenta con mi correo
        </Link>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 font-ui text-xs">
        <button type="button" onClick={closePrompt} className="focus-ring text-gold-dim underline hover:text-gold">
          Seguir mirando
        </button>
        <Link href="/carrito" onClick={closePrompt} className="focus-ring text-gold underline hover:text-gold-bright">
          Ir al carrito
        </Link>
      </div>
    </div>
  );
}

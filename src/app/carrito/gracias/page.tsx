import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AutoRefresh } from "@/components/lecturas/AutoRefresh";
import { ClearCartOnPaid } from "@/components/cart/ClearCartOnPaid";

export const metadata: Metadata = {
  title: "Gracias por tu compra",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// A esta página vuelve la persona después de pagar. Solo quien hizo el pedido ve su contenido.
export default async function CartThanksPage({ searchParams }: { searchParams: { pedido?: string } }) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  const id = typeof searchParams.pedido === "string" ? searchParams.pedido : "";
  const order =
    id && /^[A-Za-z0-9_-]{1,64}$/.test(id)
      ? await prisma.cartOrder.findUnique({ where: { id }, include: { items: true } })
      : null;

  if (!order || !email || order.email !== email) {
    return (
      <section className="mx-auto max-w-xl px-5 py-20 text-center">
        <h1 className="font-display text-3xl text-gold-pale">Gracias por tu compra</h1>
        <p className="mt-4 font-body text-lg text-gold-pale/85">
          Si pagaste, los PDF te llegan a tu correo y los encuentras en Mi cuenta.
        </p>
        <Link href="/mi-cuenta" className="mt-6 inline-block font-ui text-sm text-gold underline">
          Ir a Mi cuenta
        </Link>
      </section>
    );
  }

  const paid = order.status === "paid";
  const products = paid
    ? await prisma.product.findMany({
        where: { id: { in: order.items.map((i) => i.productId) } },
        select: { id: true, title: true, fileUrl: true },
      })
    : [];

  return (
    <section className="mx-auto max-w-xl px-5 py-20 text-center">
      <ClearCartOnPaid paid={paid} productIds={order.items.map((i) => i.productId)} />
      {paid ? (
        <>
          <h1 className="font-display text-3xl text-gold-pale">¡Gracias por tu compra!</h1>
          <p className="mt-4 font-body text-lg text-gold-pale/85">
            Te enviamos los enlaces de descarga a <span className="text-gold">{order.email}</span>. También puedes descargarlos acá:
          </p>
          <ul className="mt-6 space-y-3 text-left">
            {order.items.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              return (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-gold/25 bg-noir-surface/50 px-4 py-3">
                  <span className="font-ui text-sm text-gold-pale">{product?.title ?? item.title}</span>
                  {product?.fileUrl ? (
                    <a href={product.fileUrl} className="focus-ring rounded-full bg-gold px-4 py-1.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg hover:bg-gold-bright">
                      Descargar
                    </a>
                  ) : (
                    <Link href="/mi-cuenta" className="font-ui text-xs text-gold underline">
                      Mi cuenta
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <>
          <AutoRefresh />
          <h1 className="font-display text-3xl text-gold-pale">Estamos confirmando tu pago…</h1>
          <p className="mt-4 font-body text-lg text-gold-pale/85">
            Esto puede tardar un minuto. Esta página se actualiza sola; apenas se confirme, te llegan los PDF a tu correo.
          </p>
        </>
      )}
      <Link href="/tienda" className="mt-8 inline-block font-ui text-sm text-gold underline underline-offset-2">
        Volver a la tienda
      </Link>
    </section>
  );
}

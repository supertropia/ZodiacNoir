import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { getCartVisibility } from "@/lib/cart-access";
import { getPaypalVisibility } from "@/lib/paypal-access";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = {
  title: "Tu carrito",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function CartPage({ searchParams }: { searchParams: { pago?: string } }) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email ?? null;
  // Mientras el carrito esté oculto, el público no lo ve (la administración sí, para probarlo).
  if ((await getCartVisibility(email)) === "hidden") notFound();
  const paypal = await getPaypalVisibility();

  return <CartView paypal={paypal} loggedIn={Boolean(email)} email={email} isAdmin={isAdminEmail(email)} notice={searchParams.pago ?? null} />;
}

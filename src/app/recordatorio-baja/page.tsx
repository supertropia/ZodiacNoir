import type { Metadata } from "next";
import { ReminderOptOutForm } from "@/components/cart/ReminderOptOutForm";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "No quiero más recordatorios del carrito",
  robots: { index: false, follow: false },
};

export default function ReminderOptOutPage({ searchParams }: { searchParams?: { token?: string } }) {
  const token = typeof searchParams?.token === "string" ? searchParams.token : "";

  return (
    <main className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="mb-6 font-display text-3xl">No quiero más recordatorios</h1>
      {token ? (
        <ReminderOptOutForm token={token} />
      ) : (
        <p className="font-body text-lg opacity-80">
          Este enlace no es válido. Abre el enlace «No quiero más recordatorios» que aparece al final del correo, o escríbenos a {CONTACT_EMAIL}.
        </p>
      )}
    </main>
  );
}

import Link from "next/link";
import { GiftForm } from "@/components/admin/GiftForm";

export const metadata = { title: "Nuevo regalo · Panel" };

export default function NewGiftPage() {
  return (
    <div>
      <Link href="/admin/regalos" className="font-ui text-sm text-gold hover:underline">← Volver a los regalos</Link>
      <h1 className="mb-8 mt-3 font-display text-3xl text-gold-pale">Nuevo regalo</h1>
      <GiftForm />
    </div>
  );
}

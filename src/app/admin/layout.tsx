import { redirect } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { FloatingTopButton } from "@/components/admin/FloatingTopButton";
import { AdminNav } from "@/components/admin/AdminNav";
import { DailySummaryModal } from "@/components/admin/DailySummaryModal";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/ingresar?callbackUrl=/admin");
  }
  if (!isAdminEmail(session.user?.email)) {
    redirect("/");
  }

  // Lecturas pagadas que todavía no se entregaron (para el aviso en el menú).
  let pendingReadings = 0;
  try {
    pendingReadings = await prisma.readingOrder.count({ where: { status: "paid" } });
  } catch {
    pendingReadings = 0;
  }

  return (
    <div className="min-h-screen">
      <div className="border-b border-gold/15 bg-noir-surface/60">
        <div className="mx-auto max-w-5xl px-5 py-5">
          <Link href="/admin" className="mb-4 inline-block font-display text-lg tracking-widest2 text-gold-pale">
            PANEL <span className="text-gold">ZODIAC NOIR</span>
          </Link>
          <AdminNav pendingReadings={pendingReadings} />
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-5 py-10">{children}</div>
      <FloatingTopButton />
      <DailySummaryModal />
    </div>
  );
}

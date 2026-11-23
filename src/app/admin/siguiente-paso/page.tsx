import { NextStepProductPicker } from "@/components/admin/NextStepProductPicker";
import { getNextStepProductSlug } from "@/lib/next-step-product";
import { prisma, safeQuery } from "@/lib/prisma";

export const metadata = { title: "Bloque «Siguiente paso» · Panel" };
export const dynamic = "force-dynamic";

export default async function AdminSiguientePasoPage() {
  const current = await getNextStepProductSlug();
  const rows = await safeQuery(() =>
    prisma.product.findMany({
      where: { published: true, parentId: null },
      orderBy: { title: "asc" },
      select: { slug: true, title: true },
    })
  );
  const products = (rows ?? []) as { slug: string; title: string }[];

  return (
    <div>
      <h1 className="font-display text-3xl text-gold-pale">Bloque «Siguiente paso»</h1>
      <div className="mb-8 mt-2 max-w-2xl space-y-3 font-body text-lg text-gold-pale/85">
        <p>
          Es el recuadro que aparece a la mitad y al final de cada artículo y de cada página de signo, invitando a comprar un producto y a
          suscribirse al newsletter. Se pone solo; aquí eliges qué producto ofrece.
        </p>
        <p>
          Si un artículo tiene su propio «Producto destacado», ese artículo ofrece su producto. Todos los demás ofrecen el que elijas aquí
          (o la Guía Astrológica 2027 si no eliges ninguno).
        </p>
      </div>
      <NextStepProductPicker products={products} current={current} />
    </div>
  );
}

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseFaq } from "@/lib/seo";
import { isReadingFormType } from "@/lib/lecturas";
import { ReadingServiceForm } from "@/components/admin/ReadingServiceForm";

export const metadata = { title: "Editar servicio · Panel" };
export const dynamic = "force-dynamic";

export default async function EditReadingServicePage({ params }: { params: { id: string } }) {
  const row = await prisma.readingService.findUnique({ where: { id: params.id } });
  if (!row) notFound();
  const orders = await prisma.readingOrder.count({ where: { service: row.slug } });

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl text-gold-pale">Editar servicio: {row.name}</h1>
      <ReadingServiceForm
        initial={{
          id: row.id,
          slug: row.slug,
          name: row.name,
          eyebrow: row.eyebrow,
          priceUsd: String(row.priceUsd),
          summary: row.summary,
          description: row.description,
          includes: row.includes.join("\n"),
          idealFor: row.idealFor,
          cta: row.cta,
          formType: isReadingFormType(row.formType) ? row.formType : "natal",
          coverImage: row.coverImage ?? "",
          coverImageAlt: row.coverImageAlt ?? "",
          sampleImages: row.sampleImages,
          samplePages: row.samplePages,
          faq: parseFaq(row.faq),
          pdfNote: row.pdfNote ?? "",
          chartPdf: row.chartPdf ?? "",
          metaTitle: row.metaTitle ?? "",
          metaDescription: row.metaDescription ?? "",
          focusKeyword: row.focusKeyword ?? "",
          tags: row.tags.join(", "),
          published: row.published,
          hasOrders: orders > 0,
        }}
      />
    </div>
  );
}

import { ReadingServiceForm } from "@/components/admin/ReadingServiceForm";

export const metadata = { title: "Nuevo servicio · Panel" };

export default function NewReadingServicePage() {
  return (
    <div>
      <h1 className="mb-8 font-display text-3xl text-gold-pale">Nuevo servicio de lecturas</h1>
      <ReadingServiceForm />
    </div>
  );
}

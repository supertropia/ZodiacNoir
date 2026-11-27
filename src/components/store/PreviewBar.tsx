import Link from "next/link";

/** Franja que ve solo la administradora cuando mira la tienda en «vista previa». */
export function PreviewBar({ name }: { name: string }) {
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-[#111] px-4 py-2.5 text-center font-ui text-sm text-white shadow-lg"
    >
      <span>
        <b>Vista previa privada:</b> {name}. Solo la ves tú. Así se verá la tienda cuando el evento esté encendido.
      </span>
      <Link href="/admin/calendario" className="focus-ring rounded-full bg-white px-4 py-1 font-medium text-black">
        Volver al calendario
      </Link>
    </div>
  );
}

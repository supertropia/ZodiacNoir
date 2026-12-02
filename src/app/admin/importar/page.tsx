import { ImportWizard } from "@/components/admin/ImportWizard";
import { buildCategoryTree, loadCategoryRows } from "@/lib/store-categories";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  // Categorías de la tienda para elegir en los productos: «Imprimibles», «Imprimibles › Calendarios», etc.
  const options: { id: string; label: string }[] = [];
  try {
    const tree = buildCategoryTree(await loadCategoryRows());
    for (const top of tree) {
      options.push({ id: top.id, label: top.name });
      for (const child of top.children) options.push({ id: child.id, label: `${top.name} › ${child.name}` });
    }
  } catch (error) {
    console.error("No se pudieron cargar las categorías de la tienda:", error);
  }

  return (
    <div>
      <h1 className="font-display text-3xl text-gold-pale">Importar artículos y productos</h1>
      <p className="mt-2 max-w-3xl font-ui text-sm text-gold-dim">
        Sube una carpeta (o un .zip) con el Word de cada artículo o producto, las imágenes, el PDF y el video si lo hay. Todo se crea como{" "}
        <strong>borrador</strong>: no se ve en la web hasta que lo apruebes aquí con el ✓, ya sea para publicarlo ahora o programarlo.
      </p>

      <details className="mt-5 max-w-3xl rounded-xl border border-gold/25 bg-noir-surface/40 p-5 font-ui text-sm text-gold-pale">
        <summary className="cursor-pointer font-medium text-gold">¿Cómo se prepara el Word? (léelo la primera vez)</summary>
        <div className="mt-4 space-y-4 leading-relaxed text-gold-pale/90">
          <div>
            <p className="font-medium text-gold-pale">Si usas el «documento de trabajo» con la ficha SEO</p>
            <p>
              Ese Word se lee tal cual, sin cambiar nada: toma la palabra clave, el título y la descripción SEO, las etiquetas, las preguntas
              frecuentes, la categoría, la fecha, el texto alternativo de la portada, los enlaces internos (con su sección) y la tabla de
              imágenes. El artículo empieza después de la línea «ZODIAC NOIR · …». Las marcas «[TABLA 1 — ver imagen adjunta: …]» se reemplazan por
              la imagen de la tabla, con su texto alternativo, y la carta astral se coloca donde pide la ficha. La portada es la imagen que tenga
              «portada» en el nombre. El resto de esta ayuda es para quien prefiera escribir los datos como líneas «Campo: valor».
            </p>
          </div>

          <div>
            <p className="font-medium text-gold-pale">1. Una carpeta por artículo</p>
            <p>
              Dentro, el Word del artículo y las imágenes. Las imágenes pueden estar sueltas o en una subcarpeta (por ejemplo{" "}
              <code className="rounded bg-black/30 px-1.5 py-0.5">imagenes/tablas</code>). Puedes subir varias carpetas a la vez.
            </p>
          </div>

          <div>
            <p className="font-medium text-gold-pale">2. En el Word: los datos arriba y el texto debajo</p>
            <p>Cada dato va en su propia línea, con el nombre, dos puntos y el valor. Este es un ejemplo completo:</p>
            <pre className="mt-2 overflow-x-auto rounded-lg border border-gold/20 bg-black/30 p-3 text-xs leading-relaxed text-gold-pale">{`Título: Luna nueva en Sagitario: guía completa
Categoría: Efemérides
Copete: Un ciclo de expansión que abre el cierre del año.
Título SEO: Luna nueva en Sagitario 2026 | Qué significa
Descripción SEO: Todo sobre la luna nueva en Sagitario.
Palabra clave: luna nueva en sagitario
Etiquetas: luna nueva, sagitario, efemérides
Fecha de publicación: 15/12/2026 08:00
Portada: portada.png
Contenido:
La luna nueva en Sagitario abre un ciclo de expansión.
Aquí va tabla 1
Los tránsitos de la semana son intensos.
Aquí va carta 1`}</pre>
            <p className="mt-2 text-gold-dim">
              Lo único imprescindible es el título y el texto. Si no escribes «Título:», se usa la primera línea del Word; si no escribes
              «Contenido:», se usa lo que está debajo de los datos; y si no escribes «Portada:», se usa una imagen que se llame «portada». Lo demás
              puedes completarlo o corregirlo en el borrador antes de publicar.
            </p>
          </div>

          <div>
            <p className="font-medium text-gold-pale">3. Cómo poner una imagen o una tabla en su lugar</p>
            <p>
              Escribe en un párrafo solo, por ejemplo, <code className="rounded bg-black/30 px-1.5 py-0.5">Aquí va tabla 1</code>, y pon en las
              carpetas una imagen que se llame <code className="rounded bg-black/30 px-1.5 py-0.5">tabla-1.png</code>. Las mayúsculas, los guiones
              y los ceros no importan: «Tabla 1», «tabla_01» y «tabla-1» son lo mismo. También sirven{" "}
              <code className="rounded bg-black/30 px-1.5 py-0.5">[tabla 1]</code> y <code className="rounded bg-black/30 px-1.5 py-0.5">Insertar tabla 1</code>.
              Si algún nombre no coincide con una imagen, el importador te lo marca antes de crear nada.
            </p>
            <p className="mt-2 text-gold-dim">
              Las tablas escritas dentro de Word no se muestran en la web: conviértelas en imagen, como las demás. Las imágenes que pegaste
              directamente dentro del Word sí se suben solas.
            </p>
          </div>

          <div>
            <p className="font-medium text-gold-pale">4. Opcional: enlaces y más</p>
            <p>
              Un enlace dentro del texto: <code className="rounded bg-black/30 px-1.5 py-0.5">Enlace: frase del texto -&gt; /blog/otro-articulo</code>.
              Una imagen con pie y lugar exacto:{" "}
              <code className="rounded bg-black/30 px-1.5 py-0.5">Imagen: carta-1.png | Carta natal | después de: «abre un ciclo»</code>. Para
              productos se agregan «Tipo: Producto», «Precio», «PDF» y más; para artículos también hay «Signo», «Premium» y «Preguntas frecuentes».
            </p>
          </div>
        </div>
      </details>

      <div className="mt-8">
        <ImportWizard storeCategories={options} />
      </div>
    </div>
  );
}

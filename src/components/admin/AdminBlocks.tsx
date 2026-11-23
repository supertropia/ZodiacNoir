"use client";

import { useEffect, useState, type ReactNode } from "react";

export type AdminBlock = {
  key: string;
  title: string;
  /** Línea chica bajo el título del bloque (por ejemplo «3 publicados»). */
  subtitle?: string;
  count: number;
  children: ReactNode;
};

/**
 * Bloques cuadrados para ordenar listas largas del panel (productos por categoría, artículos por mes).
 * Tocas un bloque y debajo aparece solo su contenido. Recuerda el último bloque que abriste en esta pestaña,
 * así al guardar, publicar o borrar sigues donde estabas.
 */
export function AdminBlocks({
  blocks,
  storageKey,
  noun,
  nounPlural,
}: {
  blocks: AdminBlock[];
  storageKey: string;
  noun: string;
  nounPlural: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  // Recuerda el bloque elegido (si el navegador no deja guardar datos, simplemente arranca en el primero).
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) setSelected(saved);
    } catch {
      // sin almacenamiento
    }
  }, [storageKey]);

  const choose = (key: string) => {
    setSelected(key);
    try {
      sessionStorage.setItem(storageKey, key);
    } catch {
      // sin almacenamiento
    }
  };

  if (blocks.length === 0) return null;
  const active = blocks.find((b) => b.key === selected) ?? blocks[0];

  return (
    <div>
      <div role="tablist" aria-label="Bloques" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {blocks.map((block) => {
          const isActive = block.key === active.key;
          return (
            <button
              key={block.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls="bloque-contenido"
              onClick={() => choose(block.key)}
              className={`focus-ring flex aspect-square flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition ${
                isActive ? "border-gold bg-gold/15" : "border-gold/20 bg-noir-surface/40 hover:border-gold/50"
              }`}
            >
              <span className="font-display text-3xl text-gold">{block.count}</span>
              <span className="mt-1 font-display text-base leading-snug text-gold-pale">{block.title}</span>
              {block.subtitle && <span className="mt-1 font-ui text-[11px] leading-snug text-gold-dim">{block.subtitle}</span>}
            </button>
          );
        })}
      </div>

      <section id="bloque-contenido" role="tabpanel" aria-label={active.title} className="mt-6">
        <h2 className="mb-4 font-display text-2xl text-gold-pale">
          {active.title}{" "}
          <span className="font-ui text-sm text-gold-dim">
            ({active.count} {active.count === 1 ? noun : nounPlural})
          </span>
        </h2>
        <div className="space-y-3">{active.children}</div>
      </section>
    </div>
  );
}

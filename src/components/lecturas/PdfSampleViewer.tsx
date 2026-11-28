"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Visor del informe de ejemplo (PDF) dentro de la misma página: se abre a pantalla completa, con las páginas
 * a todo el ancho, y se desplaza con el dedo o el mouse. Tiene número de página, saltar a una página y zoom.
 * No ofrece descarga ni impresión.
 *
 * Las páginas se dibujan una por una con la biblioteca libre PDF.js, que se carga desde un CDN solo cuando
 * alguien abre el visor (no suma nada al peso normal de la página ni requiere instalar nada).
 */

const PDFJS_VERSION = "4.4.168";
const PDFJS_ROOT = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}`;
const PDFJS_BASE = `${PDFJS_ROOT}/build`;

type PdfViewport = { width: number; height: number };
type PdfRenderTask = { promise: Promise<void>; cancel: () => void };
type PdfPage = {
  getViewport: (options: { scale: number }) => PdfViewport;
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }) => PdfRenderTask;
};
type PdfDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPage>;
  destroy: () => Promise<void>;
};
type PdfLoadingTask = {
  promise: Promise<PdfDocument>;
  onProgress: ((progress: { loaded: number; total?: number }) => void) | null;
  destroy: () => Promise<void>;
};
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (source: {
    url: string;
    standardFontDataUrl: string;
    cMapUrl: string;
    cMapPacked: boolean;
  }) => PdfLoadingTask;
};

let pdfJsPromise: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  if (!pdfJsPromise) {
    const url = `${PDFJS_BASE}/pdf.min.mjs`;
    pdfJsPromise = import(/* webpackIgnore: true */ url).then((mod) => {
      const lib = mod as PdfJs;
      lib.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}/pdf.worker.min.mjs`;
      return lib;
    });
    pdfJsPromise.catch(() => {
      pdfJsPromise = null;
    });
  }
  return pdfJsPromise;
}

/** Una página: ocupa su lugar desde el principio y solo se dibuja mientras está cerca de la pantalla (así no llena la memoria del móvil). */
function PdfPageView({
  doc,
  number,
  ratio,
  width,
  scrollRef,
  onRatio,
}: {
  doc: PdfDocument;
  number: number;
  ratio: number;
  width: number;
  scrollRef: React.RefObject<HTMLDivElement>;
  onRatio: (number: number, ratio: number) => void;
}) {
  const holderRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(number <= 2);
  const [failed, setFailed] = useState(false);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const holder = holderRef.current;
    const root = scrollRef.current;
    if (!holder || !root || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root,
      rootMargin: "150% 0px",
    });
    observer.observe(holder);
    return () => observer.disconnect();
  }, [scrollRef]);

  useEffect(() => {
    if (!near || width <= 0) return;
    let cancelled = false;
    let task: PdfRenderTask | null = null;

    (async () => {
      const page = await doc.getPage(number);
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const base = page.getViewport({ scale: 1 });
      // Si esta página tiene otra proporción que la primera, se acomoda el espacio que ocupa.
      if (Math.abs(base.height / base.width - ratio) > 0.002) onRatio(number, base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Resolución suficiente para leer bien y para ampliar con los dedos, sin pasarse de memoria.
      const targetWidth = Math.min(Math.max(width * dpr, 1000), 2200);
      const viewport = page.getViewport({ scale: targetWidth / base.width });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) return;
      task = page.render({ canvasContext: context, viewport });
      await task.promise;
      if (!cancelled) {
        setFailed(false);
        setDrawn(true);
      }
    })().catch((error: unknown) => {
      // Un dibujo cancelado al salir de la pantalla es normal; cualquier otro error se avisa en la página.
      const name = (error as { name?: string } | null)?.name;
      if (!cancelled && name !== "RenderingCancelledException") setFailed(true);
    });

    return () => {
      cancelled = true;
      task?.cancel();
      setDrawn(false);
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, width, doc, number]);

  return (
    <div
      ref={holderRef}
      data-page={number}
      className="relative shrink-0 overflow-hidden bg-white shadow-[0_2px_14px_rgba(0,0,0,0.5)]"
      style={{ width, height: Math.round(width * ratio) }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label={`Página ${number}`} role="img" />
      {!drawn && !failed && (
        <p className="absolute inset-0 flex items-center justify-center px-6 text-center font-ui text-sm text-[#26183F]/60" role="status">
          Cargando página…
        </p>
      )}
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center px-6 text-center font-ui text-sm text-[#26183F]/80">
          No se pudo mostrar esta página. Vuelve a abrir el visor para reintentar.
        </p>
      )}
    </div>
  );
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;
/** Ancho máximo de una página en «ajustar al ancho», para que en pantallas enormes no se vea gigante. */
const FIT_MAX_WIDTH = 1280;

export function PdfSampleViewer({ title, url, note, onClose }: { title: string; url: string; note?: string; onClose: () => void }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [doc, setDoc] = useState<PdfDocument | null>(null);
  const [ratios, setRatios] = useState<number[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [fitWidth, setFitWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [current, setCurrent] = useState(1);
  const [pageInput, setPageInput] = useState("1");

  // Cierre con Escape, sin desplazamiento de la página de fondo.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Carga del PDF. El archivo se pide por partes: no hace falta bajarlo entero para empezar a leer.
  useEffect(() => {
    let cancelled = false;
    let task: PdfLoadingTask | null = null;

    (async () => {
      try {
        const lib = await loadPdfJs();
        task = lib.getDocument({
          url,
          standardFontDataUrl: `${PDFJS_ROOT}/standard_fonts/`,
          cMapUrl: `${PDFJS_ROOT}/cmaps/`,
          cMapPacked: true,
        });
        task.onProgress = ({ loaded, total }) => {
          if (!cancelled && total) setProgress(Math.min(100, Math.round((loaded / total) * 100)));
        };
        const pdf = await task.promise;
        // Todas las páginas empiezan con la proporción de la primera; si alguna es distinta se corrige al dibujarla.
        const first = await pdf.getPage(1);
        const view = first.getViewport({ scale: 1 });
        if (cancelled) return;
        setRatios(Array.from({ length: pdf.numPages }, () => view.height / view.width));
        setDoc(pdf);
        setStatus("ready");
      } catch (error) {
        console.error("No se pudo abrir el informe de ejemplo:", error);
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      task?.destroy().catch(() => {});
    };
  }, [url]);

  const updateRatio = (page: number, ratio: number) =>
    setRatios((list) => (Math.abs((list[page - 1] ?? 0) - ratio) > 0.002 ? list.map((r, i) => (i === page - 1 ? ratio : r)) : list));

  // Ancho disponible: las páginas ocupan todo el ancho de la pantalla (hasta un máximo en pantallas enormes).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || status !== "ready") return;
    const measure = () => setFitWidth(Math.max(0, Math.min(el.clientWidth, FIT_MAX_WIDTH)));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [status]);

  const total = ratios.length;
  const width = Math.round(fitWidth * zoom);

  const updateCurrent = () => {
    const el = scrollRef.current;
    if (!el) return;
    const limit = el.scrollTop + el.clientHeight * 0.35;
    let found = 1;
    el.querySelectorAll<HTMLElement>("[data-page]").forEach((node) => {
      if (node.offsetTop <= limit) found = Number(node.dataset.page);
    });
    setCurrent(found);
    setPageInput(String(found));
  };

  const goTo = (page: number) => {
    const el = scrollRef.current;
    if (!el || total === 0) return;
    const target = Math.min(Math.max(Math.round(page) || 1, 1), total);
    const node = el.querySelector<HTMLElement>(`[data-page="${target}"]`);
    if (node) el.scrollTo({ top: node.offsetTop - 8, behavior: "smooth" });
  };

  const changeZoom = (delta: number | "reset") =>
    setZoom((z) => (delta === "reset" ? 1 : Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((z + delta) * 100) / 100))));

  // Teclado en computadora: flechas izquierda y derecha pasan de página; + y − hacen zoom.
  useEffect(() => {
    if (status !== "ready") return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.tagName === "INPUT") return;
      if (event.key === "ArrowRight") goTo(current + 1);
      if (event.key === "ArrowLeft") goTo(current - 1);
      if (event.key === "+" || event.key === "=") changeZoom(ZOOM_STEP);
      if (event.key === "-") changeZoom(-ZOOM_STEP);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, current, total]);

  const btn =
    "focus-ring flex h-10 min-w-[36px] items-center justify-center rounded-md px-1.5 font-ui text-lg text-white transition hover:bg-white/15 disabled:opacity-35 sm:min-w-[40px] sm:px-2";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[90] flex flex-col bg-[#3a3a3e] print:hidden"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Barra superior, como la de un visor de PDF */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 bg-[#26183F] px-2 py-1.5 text-white shadow-md sm:px-4">
        <p className="hidden min-w-0 flex-1 truncate font-display text-base sm:block">{title}</p>
        {status === "ready" && total > 0 ? (
          <>
            <div className="flex flex-1 items-center justify-start gap-0.5 sm:flex-none sm:gap-1">
              <button type="button" aria-label="Página anterior" className={btn} disabled={current <= 1} onClick={() => goTo(current - 1)}>
                ‹
              </button>
              <form
                className="flex items-center gap-1 font-ui text-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  goTo(Number(pageInput));
                }}
              >
                <input
                  inputMode="numeric"
                  aria-label="Número de página"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
                  onBlur={() => setPageInput(String(current))}
                  className="h-9 w-11 rounded-md border border-white/30 bg-white/10 text-center text-white focus:border-white focus:outline-none"
                />
                <span className="text-white/80">/ {total}</span>
              </form>
              <button type="button" aria-label="Página siguiente" className={btn} disabled={current >= total} onClick={() => goTo(current + 1)}>
                ›
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Alejar" className={btn} disabled={zoom <= ZOOM_MIN} onClick={() => changeZoom(-ZOOM_STEP)}>
                −
              </button>
              <button type="button" aria-label="Ajustar al ancho" title="Ajustar al ancho" className={`${btn} hidden min-w-[56px] text-xs sm:flex`} onClick={() => changeZoom("reset")}>
                {Math.round(zoom * 100)}%
              </button>
              <button type="button" aria-label="Acercar" className={btn} disabled={zoom >= ZOOM_MAX} onClick={() => changeZoom(ZOOM_STEP)}>
                +
              </button>
            </div>
          </>
        ) : (
          <span className="flex-1" />
        )}
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label="Cerrar"
          className="focus-ring ml-auto flex h-10 items-center gap-2 rounded-md bg-white px-3 font-ui text-xs font-semibold uppercase tracking-wide text-[#26183F] hover:bg-white/90 sm:px-4"
        >
          <span aria-hidden="true">✕</span> <span className="hidden sm:inline">Cerrar</span>
        </button>
      </div>

      {/* Páginas: a todo el ancho, una debajo de otra */}
      <div
        ref={scrollRef}
        onScroll={updateCurrent}
        className="relative min-h-0 flex-1 select-none overflow-auto overscroll-contain"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      >
        {status === "loading" && (
          <p className="py-24 text-center font-ui text-sm text-white/85" role="status">
            Abriendo el documento…{progress !== null && progress < 100 ? ` ${progress}%` : ""}
          </p>
        )}
        {status === "error" && (
          <div className="mx-auto max-w-sm py-20 text-center font-ui text-sm text-white">
            <p>No pudimos abrir el visor en este momento.</p>
            <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-[#f3ddb0] underline">
              Abrir el informe de ejemplo en otra pestaña
            </a>
          </div>
        )}
        {status === "ready" && doc && width > 0 && (
          <div className="flex w-max min-w-full flex-col items-center gap-2 py-2">
            {ratios.map((ratio, i) => (
              <PdfPageView key={i} doc={doc} number={i + 1} ratio={ratio} width={width} scrollRef={scrollRef} onRatio={updateRatio} />
            ))}
            <p
              className="pb-8 pt-3 text-center font-ui text-xs leading-relaxed text-white/80"
              style={{ width: Math.min(Math.max(fitWidth - 32, 200), 480) }}
            >
              {note ?? "Este es un ejemplo con una persona ficticia. Tu lectura se escribe para ti, a partir de tu propia carta."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_RECEPTION_MESSAGE, RECEPTION_MESSAGE_MAX } from "@/lib/reading-terms-shared";
import { READING_DELIVERY_MAX_BUSINESS_DAYS, READING_DELIVERY_MIN_BUSINESS_DAYS } from "@/lib/lecturas";

// Panel: edita el mensaje de recepción que va en el correo de «pago confirmado» de las lecturas.
export function ReadingReceptionMessageForm({ initial, isDefault }: { initial: string; isDefault: boolean }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState<"" | "save" | "test" | "reset">("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const run = async (action: "save" | "test" | "reset") => {
    if (busy) return;
    setBusy(action);
    setError("");
    setDone("");
    try {
      const res = await fetch("/api/admin/lecturas/mensaje", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, message: action === "reset" ? undefined : text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "No se pudo completar la acción.");
      if (action === "save") {
        setDone("Guardado. Se usará en los próximos correos de recepción.");
        router.refresh();
      } else if (action === "test") {
        setDone(`Te enviamos una prueba a ${data?.to ?? "tu correo"}. Si no la ves, revisa spam.`);
      } else {
        setText(DEFAULT_RECEPTION_MESSAGE);
        setDone("Volvió al texto original.");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div>
      <h3 className="font-display text-lg text-gold-pale">Mensaje de recepción</h3>
      <p className="mt-1 max-w-2xl font-ui text-sm leading-relaxed text-gold-pale/80">
        Es el texto que lee la clienta en el correo que le llega al confirmarse su pago: cómo y cuándo recibe la lectura. Va
        después del plazo de entrega y antes de la tabla con sus datos. El correo siempre incluye además el enlace a
        las condiciones, si hay un PDF publicado.
      </p>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        maxLength={RECEPTION_MESSAGE_MAX}
        className="focus-ring mt-4 w-full rounded-xl border border-gold/25 bg-noir-bg/60 p-4 font-body text-base leading-relaxed text-gold-pale"
      />
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 font-ui text-xs text-gold-dim">
        <span>Una línea en blanco separa párrafos.</span>
        <span>
          {text.length}/{RECEPTION_MESSAGE_MAX}
        </span>
      </div>

      <p className="mt-3 max-w-2xl rounded-xl border border-gold/20 bg-noir-bg/40 px-4 py-3 font-ui text-xs leading-relaxed text-gold-pale/85">
        No tienes que escribir las fechas: el correo agrega solo, arriba de tu mensaje, el recuadro «Plazo de entrega: entre el
        ({READING_DELIVERY_MIN_BUSINESS_DAYS}.º día hábil) y el ({READING_DELIVERY_MAX_BUSINESS_DAYS}.º día hábil)», calculado desde el día en que se confirma el pago (de lunes a viernes, sin contar
        feriados).
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => run("save")}
          className="focus-ring rounded-full bg-gold px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-noir-bg transition hover:bg-gold-bright disabled:opacity-50"
        >
          {busy === "save" ? "Guardando…" : "Guardar mensaje"}
        </button>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => run("test")}
          className="focus-ring rounded-full border border-gold/50 px-6 py-2.5 font-ui text-xs font-medium uppercase tracking-wide text-gold transition hover:bg-gold/10 disabled:opacity-50"
        >
          {busy === "test" ? "Enviando…" : "Enviarme una prueba"}
        </button>
        {!isDefault && (
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => run("reset")}
            className="focus-ring font-ui text-xs text-gold-dim underline disabled:opacity-50"
          >
            Volver al texto original
          </button>
        )}
      </div>
      <p className="mt-2 font-ui text-xs text-gold-dim">La prueba usa el texto que ves ahora, aunque no lo hayas guardado.</p>
      {error && (
        <p role="alert" className="mt-3 font-ui text-sm text-wine-bright">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="mt-3 font-ui text-sm text-gold-bright">
          {done}
        </p>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CartEyeControls({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "toggle" | "test">("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const call = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin/carritos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; to?: string };
    if (!res.ok) throw new Error(data.error || "No se pudo completar la acción.");
    return data;
  };

  const toggle = async () => {
    setBusy("toggle");
    setMsg("");
    setError("");
    try {
      await call({ action: "toggle", enabled: !enabled });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error.");
    } finally {
      setBusy("");
    }
  };

  const test = async () => {
    setBusy("test");
    setMsg("");
    setError("");
    try {
      const data = await call({ action: "test" });
      setMsg(`Te mandé los 2 correos de prueba a ${data.to}. Revisa también «Spam».`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="rounded-2xl border border-gold/25 bg-noir-surface/60 p-5">
      <div className="flex flex-wrap items-center gap-4">
        <span className={`rounded-full px-3 py-1 font-ui text-xs font-bold uppercase tracking-wide ${enabled ? "bg-green-500/20 text-green-300" : "bg-wine/30 text-wine-bright"}`}>
          {enabled ? "Encendido" : "Apagado"}
        </span>
        <button
          onClick={toggle}
          disabled={busy !== ""}
          className="focus-ring rounded-full bg-gold px-5 py-2 font-ui text-sm font-medium text-noir-bg transition hover:bg-gold-bright disabled:opacity-60"
        >
          {busy === "toggle" ? "Guardando…" : enabled ? "Apagar los recordatorios" : "Encender los recordatorios"}
        </button>
        <button
          onClick={test}
          disabled={busy !== ""}
          className="focus-ring rounded-full border border-gold/50 px-5 py-2 font-ui text-sm text-gold-pale transition hover:bg-gold/10 disabled:opacity-60"
        >
          {busy === "test" ? "Enviando…" : "Enviarme los 2 correos de prueba"}
        </button>
      </div>
      {msg && <p role="status" className="mt-3 font-ui text-sm text-green-300">{msg}</p>}
      {error && <p role="alert" className="mt-3 font-ui text-sm text-wine-bright">{error}</p>}
    </div>
  );
}

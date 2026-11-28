"use client";

import { useEffect, useState } from "react";
import { readNewsletterOptin, saveNewsletterOptin } from "@/lib/newsletter-optin-shared";

// «Quiero recibir el boletín quincenal». Viene SIN marcar y no es obligatoria para ingresar.
export function NewsletterOptinCheckbox({
  checked,
  onChange,
  className = "",
}: {
  checked?: boolean;
  onChange?: (value: boolean) => void;
  className?: string;
}) {
  const [own, setOwn] = useState(false);
  useEffect(() => {
    if (checked === undefined) setOwn(readNewsletterOptin());
  }, [checked]);
  const value = checked ?? own;

  return (
    <label className={`flex cursor-pointer items-start gap-3 text-left font-ui text-sm text-gold-pale ${className}`}>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => {
          saveNewsletterOptin(e.target.checked);
          setOwn(e.target.checked);
          onChange?.(e.target.checked);
        }}
        className="focus-ring mt-0.5 h-5 w-5 shrink-0 rounded border-gold/50 accent-gold"
      />
      <span>
        Quiero recibir el boletín quincenal de Zodiac Noir (lunaciones, eclipses y novedades).
        <span className="mt-0.5 block text-xs text-gold-dim">Es opcional. Puedes darte de baja cuando quieras.</span>
      </span>
    </label>
  );
}

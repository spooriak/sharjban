"use client";
import * as React from "react";
import { Input } from "@/components/ui/input";
import { CURRENCY_LABEL, amountInWordsToman, groupDigits, parseAmountInput, toRial, fromRial, type CurrencyUnit } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Amount input in the building's display unit. `value` / `onChange` carry a Rial digit string
 * (the API wire format), so callers never deal with unit conversion.
 */
export function MoneyInput({
  value, onChange, unit, id, invalid, placeholder, disabled, className, showWords = true,
}: {
  value: string; onChange: (rial: string) => void; unit: CurrencyUnit; id?: string; invalid?: boolean; placeholder?: string; disabled?: boolean; className?: string; showWords?: boolean;
}) {
  const display = value && /^\d+$/.test(value) ? groupDigits(fromRial(BigInt(value), unit), true) : "";
  const [text, setText] = React.useState(display);
  const [prev, setPrev] = React.useState({ value, unit });
  if (prev.value !== value || prev.unit !== unit) {
    // Keep the visible text in sync when the value changes from outside (render-phase adjustment).
    setPrev({ value, unit });
    const parsed = parseAmountInput(text);
    const current = parsed === null ? "" : toRial(parsed, unit).toString();
    if (current !== value) setText(display);
  }

  const rial = value && /^\d+$/.test(value) ? BigInt(value) : null;
  return (
    <div className={className}>
      <div className="relative">
        <Input
          id={id}
          inputMode="numeric"
          dir="ltr"
          className="pl-14 text-left tabular"
          aria-invalid={invalid || undefined}
          placeholder={placeholder ?? "0"}
          disabled={disabled}
          value={text}
          onChange={(e) => {
            const raw = e.target.value;
            const parsed = parseAmountInput(raw);
            if (raw.trim() === "") {
              setText("");
              onChange("");
              return;
            }
            if (parsed === null) return;
            setText(groupDigits(parsed, true));
            onChange(toRial(parsed, unit).toString());
          }}
        />
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-muted-foreground">{CURRENCY_LABEL[unit]}</span>
      </div>
      {showWords && <p className={cn("mt-1 min-h-4 text-xs text-muted-foreground")}>{rial !== null ? amountInWordsToman(rial) : ""}</p>}
    </div>
  );
}

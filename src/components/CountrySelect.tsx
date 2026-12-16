"use client";

import { COUNTRIES, resolveCountryCode } from "~/lib/countries";
import { cn } from "~/lib/utils";

export function CountrySelect({
  id,
  value,
  onChange,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <select
      id={id}
      aria-label="Țară"
      value={resolveCountryCode(value)}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        "w-full rounded-md border border-primary/40 bg-background px-3 py-2 text-sm text-text outline-none transition-colors focus:border-primary",
        className,
      )}
    >
      <option value="">Selectează țara</option>
      {COUNTRIES.map((country) => (
        <option key={country.code} value={country.code}>
          {country.flag} {country.name}
        </option>
      ))}
    </select>
  );
}

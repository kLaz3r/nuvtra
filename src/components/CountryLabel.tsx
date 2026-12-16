import { findCountry, formatLocation } from "~/lib/countries";
import { cn } from "~/lib/utils";

export function CountryLabel({
  location,
  showName = true,
  className,
}: {
  location: string | null | undefined;
  showName?: boolean;
  className?: string;
}) {
  const label = formatLocation(location, { showName });
  if (!label) return null;
  const country = findCountry(location);
  return (
    <span
      title={country?.name ?? location ?? undefined}
      className={cn("inline-flex items-center gap-1", className)}
    >
      {label}
    </span>
  );
}

/** «شارژبان» mark: brand tile with ascending bars. Colors follow the design tokens. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="var(--primary)" />
      <rect x="11" y="21" width="4.2" height="9" rx="2" fill="#fff" fillOpacity="0.75" />
      <rect x="17.9" y="15" width="4.2" height="15" rx="2" fill="#fff" fillOpacity="0.9" />
      <rect x="24.8" y="10" width="4.2" height="20" rx="2" fill="#fff" />
    </svg>
  );
}

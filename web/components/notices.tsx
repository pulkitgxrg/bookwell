import { Phone } from "lucide-react";

export function DemoLabel() {
  return (
    <span className="shrink-0 rounded-full border border-primary bg-accent px-2.5 py-1 text-xs font-medium text-brand-text">
      Demo: fictional clinic
    </span>
  );
}

export function EmergencyNotice() {
  return (
    <p className="flex items-center gap-2 font-medium">
      <Phone aria-hidden className="size-4 shrink-0 text-brand-text" />
      <span>
        Emergency?{" "}
        <a href="tel:112" className="underline decoration-brand-text underline-offset-4">
          Call 112.
        </a>
      </span>
    </p>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5 text-xl font-medium tracking-tight">
      <svg aria-hidden viewBox="0 0 32 32" className="size-8">
        <rect width="32" height="32" rx="9" className="fill-primary" />
        <path
          d="M9 10.5h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-6.5L12 24.5v-4H9a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z"
          className="fill-foreground"
        />
      </svg>
      Bookwell
    </span>
  );
}

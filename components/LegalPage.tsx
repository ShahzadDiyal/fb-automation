import Link from "next/link";
import { LogoMark } from "@/components/Logo";

/**
 * Shared shell for the public legal pages (/privacy-policy, /data-deletion).
 * These pages are public (no login) so Meta can fetch them for App
 * Live / App Review. Nav renders them without the admin sidebar.
 */
export default function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="bg-gradient-to-b from-[#0b1a33] to-[#0e2142] text-white">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-5 sm:px-6">
          <LogoMark size={42} className="shrink-0 drop-shadow-sm" />
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-tight">
              FB Page Poster
            </span>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              by Royal Furnitures
            </span>
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="rounded-xl bg-white p-6 shadow-card ring-1 ring-slate-200/70 sm:p-9">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
            {title}
          </h1>
          <p className="mt-2 text-sm text-slate-500">Last updated: 10 December 2026</p>
          <p className="mt-5 text-[15px] leading-relaxed text-slate-700">{intro}</p>
          <div className="mt-2">{children}</div>
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 px-1 text-sm text-slate-500">
          <span>FB Page Poster by Royal Furnitures</span>
          <span className="flex gap-4">
            <Link href="/privacy-policy" className="font-medium text-brand-dark hover:underline">
              Privacy Policy
            </Link>
            <Link href="/data-deletion" className="font-medium text-brand-dark hover:underline">
              Data Deletion
            </Link>
          </span>
        </footer>
      </main>
    </div>
  );
}

export function LegalSection({
  heading,
  children,
}: {
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-7">
      <h2 className="text-base font-semibold text-ink">{heading}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-slate-700">
        {children}
      </div>
    </section>
  );
}

export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function ContactBlock() {
  return (
    <p>
      Royal Furnitures
      <br />
      Website:{" "}
      <a
        href="https://royalfurnitures.store"
        className="font-medium text-brand-dark hover:underline"
      >
        royalfurnitures.store
      </a>
      <br />
      Phone / WhatsApp:{" "}
      <a href="tel:+447529661726" className="font-medium text-brand-dark hover:underline">
        +44 7529 661726
      </a>
    </p>
  );
}

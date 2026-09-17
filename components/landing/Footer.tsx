import Link from "next/link";
import { AuraWordmark } from "@/components/brand/AuraMark";
import { LANDING } from "@/lib/landing-copy";

export default function Footer() {
  const f = LANDING.footer;
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-content flex-col gap-8 px-5 py-12 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <AuraWordmark size={12} />
          <p className="mt-3 text-sm text-muted">{f.tagline}</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted" aria-label="Footer">
          {f.links.map((l) =>
            l.href.startsWith("#") ? (
              <a key={l.href} href={l.href} className="hover:text-text">
                {l.label}
              </a>
            ) : (
              <Link key={l.href} href={l.href} className="hover:text-text">
                {l.label}
              </Link>
            ),
          )}
        </nav>
      </div>
      <div className="mx-auto max-w-content px-5 pb-10">
        <p className="max-w-3xl text-xs leading-relaxed text-muted/70">{f.disclaimer}</p>
        <p className="mt-2 text-xs text-muted/60">© {new Date().getFullYear()} Aura</p>
      </div>
    </footer>
  );
}

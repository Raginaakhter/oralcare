import { PageHero } from "@/components/SiteShell";
import type { CmsPage } from "@/lib/api/ops";

type Block = { kind: "h2" | "p" | "li"; text: string };

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/**
 * Turns the page text saved in the dashboard into plain blocks. Simple HTML
 * (<h2>, <p>, <li>, <br>) and plain text ("## Heading", "- item", blank line =
 * new paragraph) both work. Nothing is injected as HTML, so markup can't run scripts.
 */
function toBlocks(body: string): Block[] {
  const text = body
    .replace(/\r/g, "")
    .replace(/<h[1-6][^>]*>/gi, "\n\n## ")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|ul|ol|li)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m);

  const blocks: Block[] = [];
  for (const chunk of text.split(/\n{2,}/)) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (lines.every((l) => /^[-*•]\s+/.test(l))) {
      lines.forEach((l) => blocks.push({ kind: "li", text: l.replace(/^[-*•]\s+/, "") }));
    } else if (lines.length === 1 && /^#{1,6}\s+/.test(lines[0])) {
      blocks.push({ kind: "h2", text: lines[0].replace(/^#{1,6}\s+/, "") });
    } else {
      blocks.push({ kind: "p", text: lines.join("\n") });
    }
  }
  return blocks;
}

/** Storefront rendering of a dashboard-edited information page. */
export function CmsPageBody({ page }: { page: CmsPage }) {
  const blocks = toBlocks(page.body);
  return (
    <>
      <PageHero title={page.title} breadcrumbs={[{ label: "Home", href: "/" }, { label: page.title }]} />
      <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <article className="space-y-4 rounded-3xl bg-white p-6 text-sm leading-relaxed text-slate-700 ring-1 ring-slate-100 sm:p-10">
          {blocks.map((b, i) =>
            b.kind === "h2" ? (
              <h2 key={i} className="pt-4 text-xl font-extrabold text-slate-900 first:pt-0">
                {b.text}
              </h2>
            ) : b.kind === "li" ? (
              <div key={i} className="flex gap-2 pl-1">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                <span className="whitespace-pre-line">{b.text}</span>
              </div>
            ) : (
              <p key={i} className="whitespace-pre-line">
                {b.text}
              </p>
            )
          )}
        </article>
      </main>
    </>
  );
}

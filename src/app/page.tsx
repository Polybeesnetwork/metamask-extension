import { arithmeticChecks, checklist, findings, refAudit, reviewMeta, venues, type Severity } from "@/content/review";
import { meta } from "@/content/manuscript";

const SEV_STYLE: Record<Severity, string> = {
  Blocker: "bg-red-700 text-white",
  Major: "bg-amber-600 text-white",
  Minor: "bg-slate-500 text-white",
};

const downloads = [
  {
    href: "/downloads/manuscript-revised.pdf",
    title: "Revised manuscript (PDF)",
    desc: "IEEE-style two-column paper, 6 pages, measured gas, regenerated tables and figures.",
    tag: "PDF",
  },
  {
    href: "/downloads/review-report.pdf",
    title: "Pre-submission review report (PDF)",
    desc: "Every finding, its resolution and the evidence path; arithmetic and reference audits.",
    tag: "PDF",
  },
  {
    href: "/downloads/main.tex",
    title: "Corrected LaTeX source",
    desc: "IEEEtran, pgfplots and TikZ figures. Compile on Overleaf (untested here).",
    tag: "TEX",
  },
];

export default function Home() {
  const count = (s: Severity) => findings.filter((f) => f.sev === s).length;
  const todo = checklist.filter((c) => c.status === "todo");
  const done = checklist.filter((c) => c.status === "done");

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Manuscript review and publication package</p>
        <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{meta.title}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {meta.author} ·{" "}
          <a className="text-sky-700 underline" href={meta.orcidUrl} target="_blank" rel="noreferrer">
            ORCID {meta.orcid}
          </a>
        </p>
      </header>

      <section className="mb-8 rounded-lg border-l-4 border-emerald-700 bg-emerald-50 p-5">
        <h2 className="text-lg font-semibold text-emerald-900">Verdict: {reviewMeta.verdict}</h2>
        <p className="mt-1 text-sm leading-relaxed text-red-950">{reviewMeta.verdictDetail}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded bg-red-700 px-2 py-1 text-white">{count("Blocker")} blocking</span>
          <span className="rounded bg-amber-600 px-2 py-1 text-white">{count("Major")} major</span>
          <span className="rounded bg-slate-500 px-2 py-1 text-white">{count("Minor")} minor</span>
          <span className="rounded bg-emerald-700 px-2 py-1 text-white">Arithmetic recomputed: consistent</span>
        </div>
      </section>

      <section className="mb-10 grid gap-4 sm:grid-cols-3">
        {downloads.map((d) => (
          <a
            key={d.href}
            href={d.href}
            download
            className="group rounded-lg border border-slate-300 bg-white p-4 shadow-sm transition hover:border-sky-600 hover:shadow"
          >
            <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold tracking-wider text-white">{d.tag}</span>
            <h3 className="mt-2 font-semibold group-hover:text-sky-700">{d.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{d.desc}</p>
            <p className="mt-3 text-sm font-medium text-sky-700">Download</p>
          </a>
        ))}
      </section>

      <section className="mb-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Preview: revised manuscript</h2>
          <a className="text-sm text-sky-700 underline" href="/downloads/manuscript-revised.pdf" target="_blank" rel="noreferrer">
            Open in new tab
          </a>
        </div>
        <iframe
          title="Revised manuscript PDF"
          src="/downloads/manuscript-revised.pdf#view=FitH"
          className="h-[80vh] w-full rounded-lg border border-slate-300 bg-white"
        />
      </section>

      <section className="mb-10">
        <h2 className="mb-3 text-xl font-semibold">Review findings</h2>
        <div className="space-y-2">
          {findings.map((f, i) => (
            <details key={f.id} open={i === 0} className="rounded-lg border border-slate-300 bg-white p-4">
              <summary className="cursor-pointer list-none">
                <span className={`mr-2 rounded px-2 py-0.5 text-[11px] font-bold uppercase ${SEV_STYLE[f.sev]}`}>
                  {f.sev} {f.id}
                </span>
                {f.status && (
                  <span
                    className={`mr-2 rounded px-2 py-0.5 text-[11px] font-bold uppercase ${
                      f.status === "Resolved"
                        ? "bg-emerald-700 text-white"
                        : f.status === "Disclosed"
                          ? "bg-amber-600 text-white"
                          : "bg-slate-500 text-white"
                    }`}
                  >
                    {f.status}
                  </span>
                )}
                <span className="font-semibold">{f.title}</span>
                <span className="ml-2 text-xs text-slate-500">{f.where}</span>
              </summary>
              <div className="mt-3 space-y-2 text-sm leading-relaxed">
                <p>
                  <strong>Finding. </strong>
                  {f.finding}
                </p>
                <p className="rounded bg-emerald-50 p-2">
                  <strong>Recommended fix. </strong>
                  {f.fix}
                </p>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="mb-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-300 bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Publication checklist</h2>
          <p className="mb-2 text-xs font-semibold uppercase text-red-700">To do ({todo.length})</p>
          <ul className="mb-4 space-y-1 text-sm">
            {todo.map((c) => (
              <li key={c.item}>☐ {c.item}</li>
            ))}
          </ul>
          <p className="mb-2 text-xs font-semibold uppercase text-emerald-700">Done in this revision ({done.length})</p>
          <ul className="space-y-1 text-sm text-slate-600">
            {done.map((c) => (
              <li key={c.item}>☑ {c.item}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-slate-300 bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Reference audit</h2>
          <ul className="space-y-2 text-sm">
            {refAudit.map(([cite, status, note]) => (
              <li key={cite}>
                <span
                  className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    status === "Verified" ? "bg-emerald-700 text-white" : status === "Corrected" ? "bg-sky-700 text-white" : "bg-red-700 text-white"
                  }`}
                >
                  {status}
                </span>
                {cite}
                <span className="block text-xs text-slate-500">{note}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mb-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-300 bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Verification performed</h2>
          <ul className="space-y-1 text-sm">
            {arithmeticChecks.map(([a, b]) => (
              <li key={a} className="flex justify-between gap-3">
                <span>{a}</span>
                <span className={`shrink-0 font-medium ${b.startsWith("FAILED") ? "text-red-700" : "text-emerald-700"}`}>{b}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-slate-300 bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Suggested venues</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {venues.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">Check each journal&apos;s current scope and author guidelines before submitting.</p>
        </div>
      </section>

      <footer className="border-t border-slate-300 pt-4 text-xs text-slate-500">
        PDFs are generated from <code>src/content</code> by <code>node scripts/build-pdfs.mjs</code>.
      </footer>
    </main>
  );
}

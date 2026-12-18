"use client";
import { useState, useEffect, useRef } from "react";
import {
  Heart,
  Upload,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Download,
  X,
  CheckCircle,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import { labels, weights } from "../lib/scoring.mjs";
type Report = {
  rating: number;
  suitable: boolean;
  verdict: string;
  factors: Record<string, number>;
  notes: string[];
  width: number;
  height: number;
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  summary: string;
};
type Photo = { file: File; url: string };
type Result = { index: number; report?: Report; error?: string };

function pdfText(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[×]/g, "x")
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/([\\()])/g, "\\$1");
}

function wrapPdfText(text: string, maxChars = 88) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxChars) line = next;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function createPdf(lines: string[]) {
  const pages: string[][] = [];
  let page: string[] = [];
  for (const line of lines) {
    if (page.length >= 43) {
      pages.push(page);
      page = [];
    }
    page.push(line);
  }
  if (page.length) pages.push(page);

  const objects: string[] = [""];
  const pageIds: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageIds.push(4 + i * 2);
  }

  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";

  for (let i = 0; i < pages.length; i++) {
    const pageId = 4 + i * 2;
    const contentId = pageId + 1;
    const text = pages[i]
      .map((line, index) => {
        const y = 792 - index * 18;
        const size = index === 0 ? 18 : 11;
        return `BT /F1 ${size} Tf 72 ${y} Td (${pdfText(line)}) Tj ET`;
      })
      .join("\n");
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${text.length} >>\nstream\n${text}\nendstream`;
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

export default function Home() {
  const [mode, setMode] = useState(1),
    [photos, setPhotos] = useState<Photo[]>([]),
    [results, setResults] = useState<Result[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);
  function reset(next: number) {
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]);
    setResults([]);
    setError("");
    setMode(next);
  }
  function add(files: File[]) {
    setError("");
    if (
      files.some(
        (f) =>
          !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
          f.size > 8 * 1024 * 1024 ||
          !f.size,
      )
    ) {
      setError("Choose JPG, PNG or WebP photos up to 8 MB each.");
      return;
    }
    if (files.length + photos.length > mode) {
      setError(`Choose exactly ${mode} photo${mode === 1 ? "" : "s"}.`);
      return;
    }
    const next = files.map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { file, url };
    });
    setPhotos([...photos, ...next]);
    setResults([]);
  }
  async function run() {
    setBusy(true);
    setError("");
    setResults([]);
    try {
      const output = await Promise.all(
        photos.map(async (p, index): Promise<Result> => {
          try {
            const body = new FormData();
            body.append("photo", p.file);
            const res = await fetch("/api/analyze", { method: "POST", body });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Analysis failed");
            return { index, report: data };
          } catch (e) {
            return {
              index,
              error: e instanceof Error ? e.message : "Analysis failed",
            };
          }
        }),
      );
      setResults(
        output.sort(
          (a, b) => (b.report?.rating ?? -1) - (a.report?.rating ?? -1),
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  function download() {
    const reportLines = ["DatePe photo quality report", ""];
    results.forEach((r, i) => {
      if (!r.report) {
        reportLines.push(`Photo ${r.index + 1}: ${r.error || "Analysis failed"}`);
        reportLines.push("");
        return;
      }
      reportLines.push(`Photo ${r.index + 1}${mode === 3 ? ` | Rank ${i + 1}` : ""}`);
      reportLines.push(r.report.verdict);
      reportLines.push(`Rating: ${r.report.rating}/10`);
      reportLines.push(`Dimensions: ${r.report.width} x ${r.report.height} pixels`);
      reportLines.push("");
      reportLines.push(...wrapPdfText(r.report.summary));
      reportLines.push("");
      reportLines.push("Factors");
      Object.entries(r.report.factors).forEach(([key, value]) => {
        reportLines.push(`${labels[key as keyof typeof labels]}: ${value}/10`);
      });
      reportLines.push("");
      reportLines.push("Strengths");
      r.report.strengths.forEach((item) => reportLines.push(...wrapPdfText(`- ${item}`)));
      reportLines.push("");
      reportLines.push("Weaknesses");
      r.report.weaknesses.forEach((item) => reportLines.push(...wrapPdfText(`- ${item}`)));
      reportLines.push("");
      reportLines.push("Improvements");
      r.report.improvements.forEach((item) => reportLines.push(...wrapPdfText(`- ${item}`)));
      reportLines.push("");
      reportLines.push("Rule checks");
      r.report.notes.forEach((item) => reportLines.push(...wrapPdfText(`- ${item}`)));
      reportLines.push("", "");
    });

    const url = URL.createObjectURL(createPdf(reportLines));
    const a = document.createElement("a");
    a.href = url;
    a.download = "datepe-analysis.pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <header>
        <div className="brand">
          <Heart fill="currentColor" size={26} /> datepe<span>.</span>
        </div>
        <span className="headerTag">
          <ShieldCheck size={16} /> Photo quality, not appearance
        </span>
      </header>
      <main>
        <section className="hero">
          <div className="eyebrow">
            <Sparkles size={15} /> YOUR PROFILE, YOUR BEST LIGHT
          </div>
          <h1>
            Make your first
            <br /> impression <em>count.</em>
          </h1>
          <p>
            Get thoughtful, AI-assisted feedback on your profile photos.
            <br className="desktop" /> A better photo starts with the little
            details.
          </p>
        </section>
        <section className="panel">
          <div className="tabs">
            <button
              disabled={busy}
              className={mode === 1 ? "active" : ""}
              onClick={() => reset(1)}
            >
              Single photo
            </button>
            <button
              disabled={busy}
              className={mode === 3 ? "active" : ""}
              onClick={() => reset(3)}
            >
              Compare 3 photos
            </button>
          </div>
          <div className="sectionTitle">
            <h2>
              {mode === 1 ? "Upload your photo" : "Find your strongest photo"}
            </h2>
            <p>
              {mode === 1
                ? "Choose one photo you would use on your profile."
                : "Choose three photos of yourself. Each is scored independently."}
            </p>
          </div>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={mode === 3}
            hidden
            onChange={(e) => {
              add(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
          {photos.length < mode && (
            <button
              disabled={busy}
              className={`drop ${drag ? "drag" : ""}`}
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                if (!busy) add(Array.from(e.dataTransfer.files));
              }}
            >
              <span className="uploadIcon">
                <ImagePlus size={28} />
              </span>
              <strong>Drop your photo{mode === 3 ? "s" : ""} here</strong>
              <span>
                or <b>browse files</b>
              </span>
              <small>JPG, PNG, WEBP · up to 8 MB each</small>
            </button>
          )}
          <div className="previews">
            {photos.map((p, i) => (
              <div className="preview" key={p.url}>
                <img src={p.url} alt={`Selected photo ${i + 1}`} />
                <span>Photo {i + 1}</span>
                <button
                  aria-label={`Remove photo ${i + 1}`}
                  disabled={busy}
                  onClick={() => {
                    URL.revokeObjectURL(p.url);
                    setPhotos(photos.filter((_, j) => j !== i));
                    setResults([]);
                  }}
                >
                  <X size={17} />
                </button>
              </div>
            ))}
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button
            className="primary"
            disabled={busy || photos.length !== mode}
            onClick={run}
          >
            {busy ? (
              <>
                <LoaderCircle className="spin" size={20} /> Analyzing your
                photos…
              </>
            ) : (
              <>
                <Sparkles size={19} />{" "}
                {mode === 1 ? "Analyze my photo" : "Compare my photos"}{" "}
                <ArrowRight size={19} />
              </>
            )}
          </button>
         
        </section>
        <div aria-live="polite">
          {results.length > 0 && (
            <section className="results">
              <div className="resultHeading">
                <div>
                  <div className="eyebrow">YOUR PHOTO INSIGHTS</div>
                  <h2>{mode === 3 ? "Photo comparison" : "Your analysis"}</h2>
                </div>
                <button className="secondary" onClick={download}>
                  <Download size={16} /> Report
                </button>
              </div>
              {mode === 3 && results.some((r) => r.error) && (
                <p className="error">
                  Ranking is incomplete because one or more analyses failed.
                </p>
              )}
              {results.map((r, i) => (
                <motion.article
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="panel report"
                  key={r.index}
                >
                  {r.report ? (
                    <>
                      <div className="reportTop">
                        <img
                          src={photos[r.index].url}
                          alt={`Analyzed photo ${r.index + 1}`}
                        />
                        <div className="reportInfo">
                          <span className="eyebrow">
                            {mode === 3
                              ? `#${i + 1} · PHOTO ${r.index + 1}`
                              : "PHOTO QUALITY SCORE"}
                          </span>
                          <div className="score">
                            {r.report.rating.toFixed(1)}
                            <small>/10</small>
                          </div>
                          <span
                            className={`verdict ${r.report.suitable ? "good" : "bad"}`}
                          >
                            {r.report.suitable ? (
                              <CheckCircle size={16} />
                            ) : (
                              <AlertCircle size={16} />
                            )}{" "}
                            {r.report.verdict}
                          </span>
                          <p>{r.report.summary}</p>
                          <small>
                            {r.report.width} × {r.report.height} pixels
                          </small>
                        </div>
                      </div>
                      <h3>Quality breakdown</h3>
                      <div className="factors">
                        {Object.entries(r.report.factors).map(([k, v]) => (
                          <div key={k}>
                            <div className="factorLabel">
                              <span>
                                {labels[k as keyof typeof labels]}{" "}
                                <small>
                                  ({weights[k as keyof typeof weights]}%)
                                </small>
                              </span>
                              <b>{v}/10</b>
                            </div>
                            <div className="track">
                              <div style={{ width: `${v * 10}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      {[
                        ["What works well", r.report.strengths],
                        ["What holds it back", r.report.weaknesses],
                        ["How to improve", r.report.improvements],
                        ["Rule checks", r.report.notes],
                      ].map(
                        ([title, items]) =>
                          (items as string[]).length > 0 && (
                            <div className="insight" key={title as string}>
                              <h3>{title as string}</h3>
                              <ul>
                                {(items as string[]).map((s, j) => (
                                  <li key={j}>{s}</li>
                                ))}
                              </ul>
                            </div>
                          ),
                      )}
                    </>
                  ) : (
                    <p role="alert" className="error">
                      Photo {r.index + 1}: {r.error}
                    </p>
                  )}
                </motion.article>
              ))}
            </section>
          )}
        </div>
        <section className="footerNote">
          <Heart size={18} /> A photo score is not a score of you. Results are
          estimates of presentation, not predictions of matches.
        </section>
      </main>
      <footer>DatePe · Profile Photo Analyzer</footer>
    </>
  );
}

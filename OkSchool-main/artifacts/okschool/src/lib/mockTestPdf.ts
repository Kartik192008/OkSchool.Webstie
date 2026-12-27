import { jsPDF } from "jspdf";

export interface PdfQuestion {
  question?: string;
  questionImage?: string | null;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctAnswer?: string;
  solution?: string | null;
}

export interface MockTestPdfInput {
  title: string;
  section?: string | null;
  duration?: number | null;
  timeTaken: number;
  date?: string;
  totalScore: number;
  maxScore: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  correctMarks: number;
  incorrectMarks: number;
  unattemptedMarks: number;
  questions: PdfQuestion[];
  answers: Record<number, string | null> | Array<string | null>;
}

type Rgb = [number, number, number];

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;

const INK: Rgb = [38, 38, 38];
const MUTED: Rgb = [107, 114, 128];
const GREEN: Rgb = [21, 128, 61];
const RED: Rgb = [185, 28, 28];
const GRAY: Rgb = [55, 65, 81];

const LH = 14;

function formatTime(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hours, minutes, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

function answerFor(answers: MockTestPdfInput["answers"], index: number): string | null {
  if (Array.isArray(answers)) return answers[index] ?? null;
  return answers[index] ?? null;
}

async function loadImage(url?: string | null): Promise<{ data: string; format: string; w: number; h: number } | null> {
  if (!url) return null;
  try {
    let dataUrl: string;
    if (url.startsWith("data:")) {
      dataUrl = url;
    } else {
      const res = await fetch(url, { mode: "cors" });
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) return null;
      dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("Failed to read image"));
        reader.readAsDataURL(blob);
      });
    }

    const natural = await new Promise<{ w: number; h: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = dataUrl;
    });
    if (!natural.w || !natural.h) return null;

    let data = dataUrl;
    let format: "PNG" | "JPEG" = dataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
    if (!/^data:image\/(png|jpe?g)/i.test(dataUrl)) {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to load image"));
        img.src = dataUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = natural.w;
      canvas.height = natural.h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0);
      data = canvas.toDataURL("image/jpeg", 0.9);
      format = "JPEG";
    }
    return { data, format, w: natural.w, h: natural.h };
  } catch {
    return null;
  }
}

function toAscii(value: any): string {
  if (value == null) return "";
  let s = String(value);
  const map: [RegExp, string][] = [
    [/ε/g, "e"], [/∈/g, "in"], [/∉/g, "not in"],
    [/₀/g, "_0"], [/₁/g, "_1"], [/₂/g, "_2"], [/₃/g, "_3"], [/₄/g, "_4"], [/₅/g, "_5"], [/₆/g, "_6"], [/₇/g, "_7"], [/₈/g, "_8"], [/₉/g, "_9"],
    [/⁰/g, "^0"], [/¹/g, "^1"], [/²/g, "^2"], [/³/g, "^3"], [/⁴/g, "^4"], [/⁵/g, "^5"], [/⁶/g, "^6"], [/⁷/g, "^7"], [/⁸/g, "^8"], [/⁹/g, "^9"],
    [/×/g, "x"], [/√/g, "sqrt"], [/±/g, "+/-"], [/→/g, "->"], [/←/g, "<-"], [/⇒/g, "=>"],
    [/Δ/g, "d"], [/μ/g, "u"], [/π/g, "pi"], [/θ/g, "theta"], [/α/g, "alpha"], [/β/g, "beta"], [/γ/g, "gamma"], [/λ/g, "lambda"], [/σ/g, "sigma"], [/φ/g, "phi"], [/ω/g, "omega"],
    [/≤/g, "<="], [/≥/g, ">="], [/≠/g, "!="], [/≈/g, "~"], [/∞/g, "inf"], [/°/g, "deg"],
    [/✓/g, "OK"], [/✗/g, "X"], [/•/g, "-"],
  ];
  for (const [re, rep] of map) s = s.replace(re, rep);
  // strip remaining non-latin1
  s = s.replace(/[^\u0000-\u00FF]/g, "");
  return s;
}

function slugify(value: string) {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "mock-test";
}

export async function downloadMockTestPdf(input: MockTestPdfInput): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  let y = MARGIN;

  const ensureSpace = (h: number) => {
    if (y + h > PAGE_H - MARGIN - 20) {
      doc.addPage();
      y = MARGIN;
    }
  };

  // Try loading logo
  const logoImg = await loadImage("/logo.png").catch(() => null);

  // ── Header ────────────────────────────────────────────────────────────
  if (logoImg) {
    try {
      doc.addImage(logoImg.data, logoImg.format, MARGIN, y - 2, 28, 28);
    } catch {}
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("OkSchool - Test Report", logoImg ? MARGIN + 36 : MARGIN, y + 16);
  y += 32;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  const titleLines: string[] = doc.splitTextToSize(toAscii(input.title), CONTENT_W);
  for (const line of titleLines) {
    ensureSpace(18);
    doc.text(line, MARGIN, y);
    y += 18;
  }
  y += 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  const meta = [
    input.section ? `Section: ${input.section}` : null,
    `Date: ${input.date ?? new Date().toLocaleDateString()}`,
    `Duration: ${input.duration ?? "-"} mins`,
    `Time Taken: ${formatTime(input.timeTaken)}`,
  ].filter(Boolean) as string[];
  doc.text(meta.join("  |  "), MARGIN, y);
  y += 22;

  // ── Result summary boxes ──────────────────────────────────────────────
  ensureSpace(60);
  const gap = 8;
  const boxW = (CONTENT_W - gap * 3) / 4;
  const boxH = 46;
  const boxes: Array<{ label: string; value: string; fill: Rgb; border: Rgb; text: Rgb }> = [
    { label: "Total Score", value: `${input.totalScore} / ${input.maxScore}`, fill: [240, 253, 244], border: [187, 247, 208], text: GREEN },
    { label: "Correct", value: String(input.correct), fill: [239, 246, 255], border: [219, 234, 254], text: [29, 78, 216] },
    { label: "Incorrect", value: String(input.incorrect), fill: [254, 242, 242], border: [254, 202, 202], text: RED },
    { label: "Unattempted", value: String(input.unattempted), fill: [249, 250, 251], border: [229, 231, 235], text: GRAY },
  ];
  boxes.forEach((box, i) => {
    const x = MARGIN + i * (boxW + gap);
    doc.setFillColor(box.fill[0], box.fill[1], box.fill[2]);
    doc.setDrawColor(box.border[0], box.border[1], box.border[2]);
    doc.roundedRect(x, y, boxW, boxH, 4, 4, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(box.text[0], box.text[1], box.text[2]);
    doc.text(box.value, x + boxW / 2, y + 20, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(box.label, x + boxW / 2, y + 34, { align: "center" });
  });
  y += boxH + 16;

  // ── Questions, options, images and solutions ─────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Questions & Solutions", MARGIN, y);
  y += 18;

  for (let i = 0; i < input.questions.length; i++) {
    const q = input.questions[i];
    const selected = answerFor(input.answers, i);
    const correct = String(q.correctAnswer ?? "").trim();
    const isCorrect = String(selected ?? "").trim() === correct;

    ensureSpace(100);

    // Question heading + status
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(`Question ${i + 1}`, MARGIN, y);

    let statusText = "Not attempted";
    let statusColor: Rgb = GRAY;
    if (selected && String(selected).trim() !== "") {
      if (isCorrect) {
        statusText = "Correct";
        statusColor = GREEN;
      } else {
        statusText = `Incorrect (chose ${toAscii(selected)})`;
        statusColor = RED;
      }
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.text(statusText, PAGE_W - MARGIN, y, { align: "right" });
    y += 14;

    // Question text (explicitly set font before splitTextToSize so wrap is correct)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    const questionLines: string[] = doc.splitTextToSize(toAscii(q.question || `Question ${i + 1}`), CONTENT_W);
    for (const line of questionLines) {
      ensureSpace(LH);
      doc.text(line, MARGIN, y);
      y += LH;
    }
    y += 4;

    // Question image
    if (q.questionImage) {
      const img = await loadImage(q.questionImage);
      if (img) {
        const maxW = 340;
        const scale = Math.min(1, maxW / img.w);
        const w = img.w * scale;
        const h = img.h * scale;
        ensureSpace(h + 12);
        const x = (PAGE_W - w) / 2;
        doc.addImage(img.data, img.format, x, y, w, h);
        y += h + 10;
      }
    }

    // Options
    const options = [
      { id: "A", text: q.optionA ?? "" },
      { id: "B", text: q.optionB ?? "" },
      { id: "C", text: q.optionC ?? "" },
      { id: "D", text: q.optionD ?? "" },
    ];
    const hasOpts = options.some((o) => (o.text ?? "").trim() !== "");

    if (hasOpts) {
      for (const opt of options) {
        if (!opt.text) continue;
        const isCorrectOption = opt.id === correct;
        const isSelected = opt.id === selected;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        const optLines: string[] = doc.splitTextToSize(toAscii(opt.text), CONTENT_W - 140);
        const h = optLines.length * 13;
        ensureSpace(h + 4);

        doc.setFont("helvetica", "bold");
        doc.setTextColor(INK[0], INK[1], INK[2]);
        doc.text(`${opt.id}.`, MARGIN, y);

        doc.setFont("helvetica", "normal");
        for (const line of optLines) {
          doc.text(line, MARGIN + 16, y);
          y += 13;
        }

        // Numeric questions have no A-D options; this block only runs for MCQs.
        if (isCorrectOption) {
          doc.setTextColor(GREEN[0], GREEN[1], GREEN[2]);
          doc.setFont("helvetica", "bold");
          doc.text(isSelected ? "OK your answer" : "OK correct answer", PAGE_W - MARGIN - 6, y - 13, { align: "right" });
        } else if (isSelected) {
          doc.setTextColor(RED[0], RED[1], RED[2]);
          doc.setFont("helvetica", "bold");
          doc.text("X your answer", PAGE_W - MARGIN - 6, y - 13, { align: "right" });
        }
        y += 2;
      }
    }
    y += 4;

    // Solution box
    if (q.solution) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      const solLines: string[] = doc.splitTextToSize(q.solution, CONTENT_W - 24);
      const boxH = 26 + solLines.length * 13;
      ensureSpace(boxH + 6);
      doc.setFillColor(239, 246, 255);
      doc.setDrawColor(219, 234, 254);
      doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 3, 3, "FD");
      doc.setFont("helvetica", "bold");
      doc.setTextColor(29, 78, 216);
      doc.text("SOLUTION:", MARGIN + 10, y + 14);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(30, 64, 175);
      solLines.forEach((line: string, idx: number) => {
        doc.text(line, MARGIN + 10, y + 28 + idx * 13);
      });
      y += boxH + 8;
    }

    // Divider between questions
    if (i < input.questions.length - 1) {
      ensureSpace(20);
      doc.setDrawColor(229, 231, 235);
      doc.line(MARGIN, y, PAGE_W - MARGIN, y);
      y += 14;
    }
  }

  // ── Footers ────────────────────────────────────────────────────────────
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text("Generated by OkSchool — www.okschool.com", MARGIN, PAGE_H - 20);
    doc.text(`${p} / ${pageCount}`, PAGE_W - MARGIN, PAGE_H - 20, { align: "right" });
  }

  doc.save(`${slugify(input.title)}-result.pdf`);
}

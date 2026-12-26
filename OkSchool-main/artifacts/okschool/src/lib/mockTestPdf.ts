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
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

const INK: Rgb = [38, 38, 38];
const MUTED: Rgb = [107, 114, 128];
const GREEN: Rgb = [21, 128, 61];
const RED: Rgb = [185, 28, 28];
const GRAY: Rgb = [55, 65, 81];

const LH = 15;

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
      // jsPDF only embeds PNG/JPEG — convert anything else (webp, gif, ...) via canvas.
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
    if (y + h > PAGE_H - MARGIN - 14) {
      doc.addPage();
      y = MARGIN;
    }
  };

  // ── Header ────────────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("OkSchool - Mock Test Report", MARGIN, y);
  y += 24;

  doc.setFontSize(14);
  const titleLines: string[] = doc.splitTextToSize(input.title, CONTENT_W);
  titleLines.forEach((line: string) => {
    doc.text(line, MARGIN, y);
    y += 18;
  });
  y += 2;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  const meta = [
    input.section ? `Section: ${input.section}` : null,
    `Date: ${input.date ?? new Date().toLocaleDateString()}`,
    `Duration: ${input.duration ?? "-"} minutes`,
    `Time Taken: ${formatTime(input.timeTaken)}`,
  ].filter(Boolean) as string[];
  for (const line of meta) {
    doc.text(line, MARGIN, y);
    y += 14;
  }
  y += 8;

  // ── Result summary boxes ──────────────────────────────────────────────
  ensureSpace(80);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Result Summary", MARGIN, y);
  y += 14;

  const gap = 8;
  const boxW = (CONTENT_W - gap * 3) / 4;
  const boxH = 54;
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
    doc.roundedRect(x, y, boxW, boxH, 5, 5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(box.text[0], box.text[1], box.text[2]);
    doc.text(box.value, x + boxW / 2, y + 26, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(box.label, x + boxW / 2, y + 42, { align: "center" });
  });
  y += boxH + 10;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(
    `Scoring: +${input.correctMarks} correct / ${input.incorrectMarks >= 0 ? "+" : ""}${input.incorrectMarks} incorrect / ${input.unattemptedMarks} unattempted`,
    MARGIN,
    y
  );
  y += 24;

  // ── Answer key ────────────────────────────────────────────────────────
  ensureSpace(60);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Answer Key", MARGIN, y);
  y += 18;

  const colW = CONTENT_W / 4;
  input.questions.forEach((q, i) => {
    if (i % 4 === 0) y += 18;
    const x = MARGIN + (i % 4) * colW;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(`Q${i + 1}`, x, y);
    doc.setTextColor(GREEN[0], GREEN[1], GREEN[2]);
    doc.text(String(q.correctAnswer ?? "-"), x + 22, y);
  });
  if (input.questions.length % 4 !== 0) y += 18;
  y += 10;

  // ── Questions, options, images and solutions ─────────────────────────
  doc.setFontSize(14);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Questions & Solutions", MARGIN, y);
  y += 18;

  for (let i = 0; i < input.questions.length; i++) {
    const q = input.questions[i];
    const selected = answerFor(input.answers, i);
    const correct = String(q.correctAnswer ?? "").toUpperCase();
    const isCorrect = selected === correct;

    ensureSpace(90);
    // Question heading + status
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(`Question ${i + 1}`, MARGIN, y);

    let statusText = "Not attempted";
    let statusColor: Rgb = GRAY;
    if (selected) {
      if (isCorrect) {
        statusText = "Correct";
        statusColor = GREEN;
      } else {
        statusText = `Incorrect - you chose ${selected}`;
        statusColor = RED;
      }
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.text(statusText, PAGE_W - MARGIN, y, { align: "right" });
    y += 16;

    // Question text
    const questionLines = doc.splitTextToSize(q.question || `Question ${i + 1}`, CONTENT_W);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(INK[0], INK[1], INK[2]);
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
        const maxW = 380;
        const scale = Math.min(1, maxW / img.w);
        const w = img.w * scale;
        const h = img.h * scale;
        ensureSpace(h + 16);
        const x = (PAGE_W - w) / 2;
        doc.addImage(img.data, img.format, x, y, w, h);
        y += h + 12;
      }
    }

    // Options
    const options = [
      { id: "A", text: q.optionA ?? "" },
      { id: "B", text: q.optionB ?? "" },
      { id: "C", text: q.optionC ?? "" },
      { id: "D", text: q.optionD ?? "" },
    ];
    for (const opt of options) {
      const isCorrectOption = opt.id === correct;
      const isSelected = opt.id === selected;
      const lines = doc.splitTextToSize(opt.text, CONTENT_W - 140);
      const h = lines.length * LH;
      ensureSpace(h + 6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      doc.text(`${opt.id}.`, MARGIN, y);

      doc.setFont("helvetica", "normal");
      for (const line of lines) {
        doc.text(line, MARGIN + 16, y);
        y += LH;
      }

      if (isCorrectOption) {
        doc.setTextColor(GREEN[0], GREEN[1], GREEN[2]);
        doc.setFont("helvetica", "bold");
        doc.text(isSelected ? "- your answer" : "- correct answer", PAGE_W - MARGIN, y - LH + 4, { align: "right" });
      } else if (isSelected) {
        doc.setTextColor(RED[0], RED[1], RED[2]);
        doc.setFont("helvetica", "bold");
        doc.text("- your answer", PAGE_W - MARGIN, y - LH + 4, { align: "right" });
      }
      y += 4;
    }

    // Solution box
    if (q.solution) {
      const solLines: string[] = doc.splitTextToSize(q.solution, CONTENT_W - 28);
      const boxH = 34 + solLines.length * 14;
      ensureSpace(boxH + 8);
      doc.setFillColor(239, 246, 255);
      doc.setDrawColor(219, 234, 254);
      doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 4, 4, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(29, 78, 216);
      doc.text("SOLUTION", MARGIN + 12, y + 16);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(30, 64, 175);
      solLines.forEach((line: string, idx: number) => {
        doc.text(line, MARGIN + 12, y + 32 + idx * 14);
      });
      y += boxH + 10;
    }

    // Divider between questions
    if (i < input.questions.length - 1) {
      ensureSpace(30);
      doc.setDrawColor(229, 231, 235);
      doc.line(MARGIN, y, PAGE_W - MARGIN, y);
      y += 18;
    }
  }

  // ── Footers ────────────────────────────────────────────────────────────
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text("Generated by OkSchool", MARGIN, PAGE_H - 20);
    doc.text(`${p} / ${pageCount}`, PAGE_W - MARGIN, PAGE_H - 20, { align: "right" });
  }

  doc.save(`${slugify(input.title)}-result.pdf`);
}

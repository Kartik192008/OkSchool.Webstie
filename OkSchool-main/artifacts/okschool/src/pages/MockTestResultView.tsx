"use client"

import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { CheckCircle, XCircle, Clock, ArrowLeft, Printer, FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { supabase } from "@/lib/supabase";
import { API_BASE } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { downloadMockTestPdf } from "@/lib/mockTestPdf";
import { ZoomableImage } from "@/components/ZoomableImage";
import { answerMatches, isNumericQuestion } from "@/lib/mockTestHelpers";
import { useSEO } from "@/lib/seo";

export function MockTestResultView() {
  const { id } = useParams<{ id: string }>();
  const resultId = Number(id ?? "0");
  const [data, setData] = useState<{ result: any; test: any } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let mounted = true;
    const fetchResult = async () => {
      try {
        const { data: session } = await supabase.auth.getSession();
        const token = session?.session?.access_token;
        const res = await fetch(`${API_BASE}/api/mock-test/results/${resultId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) {
          if (res.status === 404) throw new Error("Result not found");
          if (res.status === 403) throw new Error("Forbidden");
          throw new Error("Failed to fetch result");
        }
        const json = await res.json();
        if (mounted) setData(json);
      } catch (err: any) {
        if (mounted) setError(err.message || "Failed to load result");
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    fetchResult();
    return () => { mounted = false; };
  }, [resultId]);

  // Personal, login-gated page - keep it out of search engines.
  useSEO({
    title: "My Test Results",
    description: "Your personal mock test results on OkSchool.",
    path: undefined,
    noindex: true,
  });

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-10">
        <div className="animate-pulse space-y-4 mx-auto">
          <div className="h-8 bg-muted rounded w-1/3" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-10 text-center">
        <div className="bg-card border border-card-border rounded-xl p-8 max-w-md mx-auto">
          <p className="text-muted-foreground">{error}</p>
          <Link href="/generate-mock">
            <Button className="mt-4">Back to Library</Button>
          </Link>
        </div>
      </div>
    );
  }

  const { result, test } = data!;
  const { correct, incorrect, unattempted, totalScore, maxScore, correctMarks, incorrectMarks, unattemptedMarks } = (() => {
    let c = 0, i = 0, u = 0;
    const questions = test?.questions ?? [];
    questions.forEach((question: any, index: number) => {
      const state = (result.answers || {})[index];
      if (state == null || String(state).trim() === "") { u++; }
      else if (answerMatches(question, state, question.correctAnswer)) { c++; }
      else { i++; }
    });
    const cm = test?.correctMarks ?? 4;
    const im = test?.incorrectMarks ?? -1;
    const um = test?.unattemptedMarks ?? 0;
    const total = (c * cm) + (i * im) + (u * um);
    return { correct: c, incorrect: i, unattempted: u, totalScore: total, maxScore: questions.length * cm, correctMarks: cm, incorrectMarks: im, unattemptedMarks: um };
  })();

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadMockTestPdf({
        title: test.title,
        section: test.section,
        duration: test.duration,
        timeTaken: result.timeTaken,
        date: new Date(result.createdAt).toLocaleDateString(),
        totalScore,
        maxScore,
        correct,
        incorrect,
        unattempted,
        correctMarks,
        incorrectMarks,
        unattemptedMarks,
        questions: test.questions,
        answers: result.answers || {},
      });
    } catch (err: any) {
      toast({ title: "Could not generate PDF", description: err?.message || "Please try again.", variant: "destructive" });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Link href="/generate-mock">
            <Button variant="outline" size="sm" asChild>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back to Library
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="print:hidden gap-1"
          >
            {downloadingPdf ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <FileDown className="h-4 w-4 mr-1" />}
            {downloadingPdf ? "Preparing PDF..." : "Download PDF"}
          </Button>
        </div>
        <h1 className="font-serif text-3xl font-bold">Test Results</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="print:hidden"
        >
          <Printer className="h-4 w-4 mr-1" /> Print / Save as PDF
        </Button>
      </div>

      {/* Score Summary */}
      <div className="bg-card border border-card-border rounded-xl p-8 mb-6">
        <div className="grid md:grid-cols-4 gap-4 mb-6">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <div className="text-3xl font-bold text-green-700">{totalScore}</div>
            <div className="text-sm text-green-600">Total Score</div>
            <div className="text-xs text-green-500 mt-1">/ {maxScore}</div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
            <div className="text-3xl font-bold text-blue-700">{correct}</div>
            <div className="text-sm text-blue-600">Correct</div>
          </div>
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
            <div className="text-3xl font-bold text-red-700">{incorrect}</div>
            <div className="text-sm text-red-600">Incorrect</div>
            <div className="text-xs text-red-500 mt-1">({incorrectMarks >= 0 ? "+" : ""}{incorrectMarks} each)</div>
          </div>
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
            <div className="text-3xl font-bold text-gray-700">{unattempted}</div>
            <div className="text-sm text-gray-600">Unattempted</div>
          </div>
        </div>

        <div className="flex items-center gap-6 text-sm text-muted-foreground bg-muted/50 rounded-lg p-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span>Time Taken: {formatTime(result.timeTaken)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span>Duration: {test?.duration ?? "—"} minutes</span>
          </div>
          <div className="flex items-center gap-2">
            <span>Date: {new Date(result.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      {/* Question Breakdown */}
      <div className="bg-card border border-card-border rounded-xl p-6">
        <h2 className="font-semibold text-lg mb-4">Question Breakdown</h2>

        <div className="space-y-4">
          {(test?.questions ?? []).map((question: any, index: number) => {
            const selectedOption = (result.answers || {})[index] ?? null;
            const isNumeric = isNumericQuestion(question);
            const isCorrect = answerMatches(question, selectedOption, question.correctAnswer);
            const isAttempted = selectedOption != null && String(selectedOption).trim() !== "";

            return (
              <div
                key={index}
                className={`border rounded-lg p-4 ${isCorrect ? "border-green-200 bg-green-50/30" : isAttempted ? "border-red-200 bg-red-50/30" : "border-border"}`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Q{index + 1}</Badge>
                    {isCorrect ? (
                      <Badge className="bg-green-100 text-green-700">Correct</Badge>
                    ) : isAttempted ? (
                      <Badge className="bg-red-100 text-red-700">Incorrect</Badge>
                    ) : (
                      <Badge variant="secondary">Not Attempted</Badge>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    +{correctMarks} / {incorrectMarks} / {unattemptedMarks}
                  </div>
                </div>

                <p className="font-medium mb-3">{question.question}</p>

                {question.questionImage && (
                  <div className="mb-3 flex justify-center">
                    <ZoomableImage
                      src={question.questionImage}
                      alt="Question"
                      className="max-w-full h-auto rounded-lg"
                      lazy
                    />
                  </div>
                )}

                {isNumeric ? (
                  <div className="space-y-2 mb-3">
                    <div
                      className={`flex items-center justify-between gap-3 p-2 rounded ${
                        isCorrect && isAttempted
                          ? "bg-green-100 border border-green-300"
                          : isAttempted
                          ? "bg-red-100 border border-red-300"
                          : "bg-muted/30"
                      }`}
                    >
                      <span className="text-sm">
                        <span className="font-medium">Your answer:</span>{" "}
                        {selectedOption != null && String(selectedOption).trim() !== ""
                          ? selectedOption
                          : "—"}
                      </span>
                      {isAttempted && (isCorrect ? (
                        <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-3 p-2 rounded bg-green-50 border border-green-200">
                      <span className="text-sm">
                        <span className="font-medium">Correct answer:</span>{" "}
                        {question.correctAnswer ?? "—"}
                      </span>
                      <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
                    </div>
                  </div>
                ) : (
                <div className="space-y-2 mb-3">
                  {["A", "B", "C", "D"].map((option) => {
                    const isSelected = selectedOption === option;
                    const isCorrectOption = question.correctAnswer === option;

                    return (
                      <div
                        key={option}
                        className={`flex items-center gap-3 p-2 rounded ${
                          isCorrectOption
                            ? "bg-green-100 border border-green-300"
                            : isSelected && !isCorrect
                            ? "bg-red-100 border border-red-300"
                            : "bg-muted/30"
                        }`}
                      >
                        <span className="font-medium text-sm w-6">{option}.</span>
                        <span className="flex-1 text-sm">{question[`option${option}`] as string}</span>
                        {isCorrectOption && <CheckCircle className="h-4 w-4 text-green-600" />}
                        {isSelected && !isCorrect && <XCircle className="h-4 w-4 text-red-600" />}
                      </div>
                    );
                  })}
                </div>
                )}

                {question.solution && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-sm font-medium text-blue-800 mb-1">Solution:</p>
                    <p className="text-sm text-blue-700">{question.solution}</p>
                  </div>
                )}
              </div>
            );
          })}
</div>
    </div>

    <div className="print-only mt-8 page-break-before">
      <h2 className="font-serif text-2xl font-bold text-center mb-6 border-t pt-6">Answer Key</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
        {(test?.questions ?? []).map((question: any, index: number) => (
          <div key={index} className="p-3 border rounded-lg bg-white">
            <div className="font-semibold text-gray-800 mb-1">Q{index + 1}</div>
            <div className="text-green-700 font-medium">
              Answer: {question.correctAnswer}
            </div>
            {question.solution && (
              <div className="mt-2 text-xs text-gray-600">
                {question.solution}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  </div>
  );
}

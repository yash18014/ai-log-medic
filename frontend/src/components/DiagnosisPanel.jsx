import React, { useState } from 'react';
import {
  Bot,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  Database,
  Wrench,
  Lightbulb,
  Clock,
} from 'lucide-react';

export default function DiagnosisPanel({
  diagnosis,
  isDiagnosing,
  onAutoHeal,
  systemHealthy,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyCommand = () => {
    if (!diagnosis?.terminal_command) return;
    navigator.clipboard.writeText(diagnosis.terminal_command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col bg-[#0c1220] border border-slate-800/90 rounded-xl overflow-hidden shadow-xl h-[650px]">
      <div className="flex items-center justify-between px-4 py-3 bg-[#11192c] border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-indigo-400" />
          <span className="font-semibold text-sm text-slate-100">
            AI Incident Medic (Hybrid RAG)
          </span>
        </div>

        {diagnosis && !isDiagnosing && (
          <span className="flex items-center gap-1 text-[11px] font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
            <Clock className="w-3 h-3 text-indigo-400" />
            {diagnosis.latency_ms} ms
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {isDiagnosing ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-12 h-12 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
            <div>
              <p className="text-sm font-semibold text-indigo-300">
                Running Log Denoising + Hybrid RRF Search...
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Fusing Multi-Vector Embeddings & Okapi BM25 scores before Gemini reasoning
              </p>
            </div>
          </div>
        ) : !diagnosis ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            </div>
            <h3 className="text-base font-semibold text-slate-200">
              All Systems Operating Normally
            </h3>
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              Click any <span className="text-rose-400 font-medium">Simulate Crash</span> button
              or paste a custom stack trace to test Hybrid RAG retrieval and confidence guardrails.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {diagnosis.severity}
                </span>
                <span className="text-xs font-mono text-slate-400 bg-slate-900 px-2.5 py-1 rounded border border-slate-800">
                  Service: <strong className="text-slate-200">{diagnosis.affected_service}</strong>
                </span>
              </div>

              <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                {diagnosis.confidence_percent}% AI Confidence
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-white leading-snug">
                {diagnosis.incident_title}
              </h3>
              <p className="text-[11px] text-slate-400 font-mono mt-1">
                Engine: {diagnosis.model_used} • {diagnosis.rag_method}
              </p>
            </div>

            {/* RAG Vector Grounding / Guardrail Card */}
            <div
              className={`p-3 rounded-lg border space-y-1 ${
                diagnosis.guardrail_triggered
                  ? 'bg-amber-950/30 border-amber-500/40'
                  : 'bg-indigo-950/30 border-indigo-500/30'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span
                  className={`font-semibold flex items-center gap-1.5 ${
                    diagnosis.guardrail_triggered ? 'text-amber-300' : 'text-indigo-300'
                  }`}
                >
                  {diagnosis.guardrail_triggered ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <Database className="w-3.5 h-3.5" />
                  )}
                  {diagnosis.matched_runbook_id}
                </span>
                <span
                  className={`font-mono font-semibold ${
                    diagnosis.guardrail_triggered ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {diagnosis.rag_similarity_percent}% RRF Score
                </span>
              </div>
              <p className="text-xs text-slate-300">{diagnosis.matched_runbook_title}</p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Root Cause Analysis
              </h4>
              <p className="text-xs text-slate-200 leading-relaxed">{diagnosis.root_cause}</p>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-amber-400" />
                {diagnosis.guardrail_triggered
                  ? 'Safe Read-Only Diagnostic Steps'
                  : 'Recommended Remediation Steps'}
              </h4>
              <ol className="space-y-1.5">
                {diagnosis.fix_steps?.map((step, i) => (
                  <li
                    key={i}
                    className="text-xs text-slate-300 flex items-start gap-2 bg-slate-900/50 p-2 rounded border border-slate-800/70"
                  >
                    <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {diagnosis.guardrail_triggered
                    ? 'Safe Diagnostic Command'
                    : 'Verified Terminal Command'}
                </span>
                <button
                  onClick={handleCopyCommand}
                  className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy Command
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-[#060911] border border-slate-800 font-mono text-xs text-emerald-300 overflow-x-auto">
                $ {diagnosis.terminal_command}
              </pre>
            </div>

            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-200/90 leading-relaxed">
                <strong>Prevention:</strong> {diagnosis.prevention_tip}
              </p>
            </div>

            <button
              onClick={onAutoHeal}
              disabled={systemHealthy}
              className="w-full py-2.5 px-4 rounded-lg font-semibold text-xs bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {systemHealthy
                ? 'Incident Resolved — System Healthy'
                : 'Simulate Auto-Heal & Restore Healthy State'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

import { GoogleGenAI } from '@google/genai';

const RAG_CONFIDENCE_THRESHOLD = 0.35;

function getGenAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

function buildFallbackDiagnosis(rawLog, topMatch, latencyMs) {
  const rb = topMatch?.runbook;
  const rawSim = topMatch?.similarity || 0.25;
  const isGrounded = rawSim >= RAG_CONFIDENCE_THRESHOLD;
  const simPct = Math.round(rawSim * 100);

  if (!isGrounded) {
    return {
      incident_title: 'Unmatched Runtime Exception (Guardrail Triggered)',
      severity: 'HIGH',
      affected_service: 'unknown-service',
      root_cause: `No high-confidence runbook matched this stack trace (RAG similarity ${simPct}% < 35% threshold). Guardrail blocked automated restart commands to prevent unsafe changes.`,
      matched_runbook_id: 'GUARDRAIL-UNMATCHED',
      matched_runbook_title: 'No Verified Runbook Match (Safe Read-Only Mode)',
      rag_similarity_percent: simPct,
      rag_method: topMatch?.method || 'Hybrid RRF Guardrail',
      guardrail_triggered: true,
      confidence_percent: Math.max(45, simPct),
      fix_steps: [
        'Run read-only process and port diagnostics to isolate the failing service.',
        'Inspect the full application stack trace and recent deployment commits.',
        'Once resolved, index this incident as a new runbook in the RAG Knowledge Base tab.',
      ],
      terminal_command: 'ps aux --sort=-%mem | head -n 10 && ss -tulpn',
      prevention_tip:
        'Add this error signature to the RAG Knowledge Base so future occurrences get instant automated remediation.',
      model_used: 'guardrail-safe-fallback',
      latency_ms: latencyMs,
    };
  }

  return {
    incident_title: rb ? rb.title : 'Unhandled Runtime Service Exception',
    severity: rb?.severity || 'CRITICAL',
    affected_service: rb?.service || 'application-runtime',
    root_cause: rb
      ? `${rb.root_cause} (Grounded via Hybrid RAG knowledge base—add GEMINI_API_KEY in backend/.env for live Gemini reasoning).`
      : `An unexpected runtime failure was detected: ${rawLog.slice(0, 140)}`,
    matched_runbook_id: rb?.id || 'RB-CUSTOM',
    matched_runbook_title: rb?.title || 'General Runtime Recovery',
    rag_similarity_percent: simPct,
    rag_method: topMatch?.method || 'Hybrid RRF',
    guardrail_triggered: false,
    confidence_percent: Math.min(97, Math.max(74, simPct + 8)),
    fix_steps: [
      'Inspect active service logs and verify recent configuration or deployment changes.',
      `Execute the verified runbook remediation command for ${rb?.service || 'the affected service'}.`,
      'Confirm HTTP 200 health checks and monitor error rate stabilization for 5 minutes.',
    ],
    terminal_command:
      rb?.fix_commands || 'systemctl status app-service && tail -n 50 /var/log/syslog',
    prevention_tip:
      'Configure automated health-check alerts and pre-deployment validation checks in CI/CD.',
    model_used: 'local-rag-fallback',
    latency_ms: latencyMs,
  };
}

export async function diagnoseIncident(rawLog, matchedRunbooks, modelMode = 'flash') {
  const start = performance.now();
  const topMatch = matchedRunbooks[0];
  const topSimilarity = topMatch?.similarity || 0;
  const isGrounded = topSimilarity >= RAG_CONFIDENCE_THRESHOLD;
  const selectedModel = modelMode === 'pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash';
  const ai = getGenAIClient();

  if (!ai) {
    const latencyMs = Math.max(12, Math.round(performance.now() - start));
    return buildFallbackDiagnosis(rawLog, topMatch, latencyMs);
  }

  const runbookContext = matchedRunbooks
    .map(
      (m, idx) =>
        `Candidate Runbook #${idx + 1} (Hybrid RRF Score: ${(m.similarity * 100).toFixed(1)}%):
- ID: ${m.runbook.id}
- Title: ${m.runbook.title}
- Service: ${m.runbook.service}
- Known Symptoms: ${m.runbook.symptoms}
- Verified Root Cause: ${m.runbook.root_cause}
- Verified Fix Commands: ${m.runbook.fix_commands}`
    )
    .join('\n\n');

  const guardrailInstruction = isGrounded
    ? `Ground your fix strictly in the retrieved runbooks above.`
    : `CRITICAL GUARDRAIL: Top RAG similarity is ${(topSimilarity * 100).toFixed(1)}% (below the 35% grounding threshold). Do NOT suggest destructive commands (such as rm, kill -9, FLUSHDB, or force restarts). Set "matched_runbook_id" to "GUARDRAIL-UNMATCHED" and provide ONLY safe, read-only diagnostic commands (e.g., tail, journalctl, ss, ps, df) plus clear reasoning for the stack trace.`;

  const prompt = `You are an expert Site Reliability Engineer (SRE) & AI Incident Responder.
Analyze the incoming production error log using the retrieved internal Hybrid RAG runbooks below.

${guardrailInstruction}

INCOMING ERROR LOG:
---
${rawLog}
---

RETRIEVED RAG RUNBOOKS:
${runbookContext}

Return ONLY a valid JSON object matching this exact schema (no markdown fences, no extra commentary):
{
  "incident_title": "Concise technical incident headline",
  "severity": "CRITICAL" | "HIGH" | "MEDIUM",
  "affected_service": "Service or component name",
  "root_cause": "Clear, specific 2-sentence root-cause explanation grounded in the log and runbook",
  "matched_runbook_id": "Best matching runbook ID (e.g. RB-001 or GUARDRAIL-UNMATCHED)",
  "confidence_percent": 94,
  "fix_steps": [
    "Step 1 action",
    "Step 2 action",
    "Step 3 verification"
  ],
  "terminal_command": "Exact safe shell command to resolve or inspect the issue",
  "prevention_tip": "One actionable long-term engineering prevention measure"
}`;

  try {
    const response = await ai.models.generateContent({
      model: selectedModel,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const rawText = (response.text || '')
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = JSON.parse(rawText);
    const latencyMs = Math.round(performance.now() - start);

    return {
      incident_title: parsed.incident_title || topMatch?.runbook?.title || 'Production Incident',
      severity: ['CRITICAL', 'HIGH', 'MEDIUM'].includes(parsed.severity)
        ? parsed.severity
        : 'CRITICAL',
      affected_service: parsed.affected_service || topMatch?.runbook?.service || 'core-service',
      root_cause: parsed.root_cause || topMatch?.runbook?.root_cause,
      matched_runbook_id: isGrounded
        ? parsed.matched_runbook_id || topMatch?.runbook?.id || 'RB-001'
        : 'GUARDRAIL-UNMATCHED',
      matched_runbook_title: isGrounded
        ? topMatch?.runbook?.title || 'Matched Runbook'
        : 'Unmatched Error — Safe Read-Only Guardrail',
      rag_similarity_percent: Math.round(topSimilarity * 100),
      rag_method: topMatch?.method || 'Hybrid RRF (Multi-Vector + Okapi BM25)',
      guardrail_triggered: !isGrounded,
      confidence_percent: Number(parsed.confidence_percent) || (isGrounded ? 92 : 65),
      fix_steps:
        Array.isArray(parsed.fix_steps) && parsed.fix_steps.length > 0
          ? parsed.fix_steps
          : ['Inspect logs', 'Run diagnostic command', 'Verify service health'],
      terminal_command: parsed.terminal_command || topMatch?.runbook?.fix_commands,
      prevention_tip:
        parsed.prevention_tip || 'Enable automated monitoring alerts and threshold checks.',
      model_used: selectedModel,
      latency_ms: latencyMs,
    };
  } catch (error) {
    console.error('[AI Service] Gemini call failed, using fallback:', error.message);
    const latencyMs = Math.round(performance.now() - start);
    return buildFallbackDiagnosis(rawLog, topMatch, latencyMs);
  }
}

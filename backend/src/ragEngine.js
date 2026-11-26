import fs from 'fs/promises';
import { GoogleGenAI } from '@google/genai';

const RUNBOOKS_PATH = new URL('../data/runbooks.json', import.meta.url);

let runbooksCache = [];
let hybridIndex = []; // { id, symptomEmbedding, causeEmbedding, tokens, runbook }
let idfMap = new Map();
let avgDocLength = 0;

function getGenAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') return null;
  return new GoogleGenAI({ apiKey });
}

// 1. Pre-Retrieval Log Denoising (strips timestamps, IPs, hex addresses, line numbers)
export function normalizeLogQuery(rawText) {
  return rawText
    .replace(/\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/g, ' ')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, ' ')
    .replace(/0x[0-9a-fA-F]+/g, ' ')
    .replace(/:\d+:\d+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_/-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

// Build Okapi BM25 Corpus Statistics
function buildBm25Stats(docs) {
  idfMap = new Map();
  const N = docs.length;
  if (N === 0) return;

  let totalLen = 0;
  const docFreq = new Map();

  for (const doc of docs) {
    totalLen += doc.tokens.length;
    const uniqueTerms = new Set(doc.tokens);
    for (const term of uniqueTerms) {
      docFreq.set(term, (docFreq.get(term) || 0) + 1);
    }
  }

  avgDocLength = totalLen / N;

  for (const [term, df] of docFreq.entries()) {
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    idfMap.set(term, idf);
  }
}

function computeBm25Score(queryTokens, docTokens, k1 = 1.5, b = 0.75) {
  if (!docTokens.length || !queryTokens.length) return 0;

  const termCounts = new Map();
  for (const t of docTokens) {
    termCounts.set(t, (termCounts.get(t) || 0) + 1);
  }

  let score = 0;
  const docLen = docTokens.length;

  for (const qTerm of queryTokens) {
    const idf = idfMap.get(qTerm);
    if (!idf) continue;
    const tf = termCounts.get(qTerm) || 0;
    if (tf === 0) continue;

    const numerator = tf * (k1 + 1);
    const denominator = tf + k1 * (1 - b + b * (docLen / (avgDocLength || 1)));
    score += idf * (numerator / denominator);
  }

  return score;
}

function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function generateEmbedding(text) {
  const ai = getGenAIClient();
  if (!ai) return null;

  for (const modelName of ['text-embedding-004', 'gemini-embedding-001']) {
    try {
      const response = await ai.models.embedContent({
        model: modelName,
        contents: text,
      });
      const values = response.embeddings?.[0]?.values || response.embedding?.values || null;
      if (values) return values;
    } catch {
      // Try next supported embedding model
    }
  }

  return null;
}

// 2. Multi-Vector Indexing (Separate Symptom & Root-Cause Embeddings + BM25 Tokens)
async function indexSingleRunbook(rb) {
  const symptomText = `${rb.title} | Service: ${rb.service} | Symptoms: ${rb.symptoms}`;
  const causeText = `Root Cause: ${rb.root_cause} | Remediation: ${rb.fix_commands}`;

  const [symptomEmbedding, causeEmbedding] = await Promise.all([
    generateEmbedding(symptomText),
    generateEmbedding(causeText),
  ]);

  const tokens = tokenize(`${symptomText} ${causeText}`);

  return {
    id: rb.id,
    symptomEmbedding,
    causeEmbedding,
    tokens,
    runbook: rb,
  };
}

export async function initializeRagEngine() {
  const raw = await fs.readFile(RUNBOOKS_PATH, 'utf-8');
  runbooksCache = JSON.parse(raw);
  hybridIndex = [];

  for (const rb of runbooksCache) {
    const entry = await indexSingleRunbook(rb);
    hybridIndex.push(entry);
  }

  buildBm25Stats(hybridIndex);

  const vectorCount = hybridIndex.filter((item) => item.symptomEmbedding !== null).length;
  console.log(
    `[Hybrid RAG] Indexed ${hybridIndex.length} runbooks (${vectorCount} multi-vector + Okapi BM25 corpus ready).`
  );
}

// 3. Hybrid Search with Reciprocal Rank Fusion (RRF)
export async function searchRunbooks(rawQueryLog, topK = 2) {
  if (hybridIndex.length === 0) {
    await initializeRagEngine();
  }

  const cleanQuery = normalizeLogQuery(rawQueryLog);
  const queryTokens = tokenize(cleanQuery);
  const queryEmbedding = await generateEmbedding(cleanQuery);

  const candidates = hybridIndex.map((entry) => {
    let denseScore = 0;
    if (queryEmbedding && entry.symptomEmbedding) {
      const symSim = cosineSimilarity(queryEmbedding, entry.symptomEmbedding);
      const causeSim = entry.causeEmbedding
        ? cosineSimilarity(queryEmbedding, entry.causeEmbedding)
        : symSim;
      denseScore = 0.75 * symSim + 0.25 * causeSim;
    }

    const bm25Score = computeBm25Score(queryTokens, entry.tokens);
    return { entry, denseScore, bm25Score };
  });

  const byDense = [...candidates].sort((a, b) => b.denseScore - a.denseScore);
  const byBm25 = [...candidates].sort((a, b) => b.bm25Score - a.bm25Score);

  const denseRankMap = new Map(byDense.map((c, idx) => [c.entry.id, idx + 1]));
  const bm25RankMap = new Map(byBm25.map((c, idx) => [c.entry.id, idx + 1]));
  const maxBm25 = Math.max(...candidates.map((c) => c.bm25Score), 1);

  const RRF_K = 60;
  const maxRrf = 2 / (RRF_K + 1);

  const fused = candidates.map((c) => {
    const rDense = denseRankMap.get(c.entry.id);
    const rBm25 = bm25RankMap.get(c.entry.id);

    const hasVectors = Boolean(queryEmbedding && c.entry.symptomEmbedding);
    const rrfScore = hasVectors
      ? 1 / (RRF_K + rDense) + 1 / (RRF_K + rBm25)
      : 1 / (RRF_K + rBm25);

    const normalizedRrf = hasVectors ? rrfScore / maxRrf : rrfScore / (1 / (RRF_K + 1));
    const normalizedBm25 = c.bm25Score > 0 ? Math.min(1, c.bm25Score / maxBm25) : 0;

    let combinedConfidence = 0;
    if (hasVectors) {
      combinedConfidence =
        c.bm25Score === 0 && c.denseScore < 0.45
          ? c.denseScore * 0.65
          : 0.55 * c.denseScore + 0.25 * normalizedBm25 + 0.2 * normalizedRrf;
    } else {
      combinedConfidence =
        c.bm25Score === 0 ? 0.14 : 0.65 * normalizedBm25 + 0.35 * normalizedRrf;
    }

    return {
      runbook: c.entry.runbook,
      similarity: Number(Math.max(0.08, Math.min(0.98, combinedConfidence)).toFixed(4)),
      denseScore: Number(c.denseScore.toFixed(4)),
      bm25Score: Number(c.bm25Score.toFixed(4)),
      method: hasVectors
        ? 'Hybrid RRF (Multi-Vector + Okapi BM25)'
        : 'Sparse Okapi BM25 + RRF',
    };
  });

  fused.sort((a, b) => b.similarity - a.similarity);
  return fused.slice(0, topK);
}

export async function getAllRunbooks() {
  if (runbooksCache.length === 0) {
    await initializeRagEngine();
  }
  return runbooksCache;
}

export async function addRunbook({ title, service, severity, symptoms, root_cause, fix_commands }) {
  if (runbooksCache.length === 0) {
    await initializeRagEngine();
  }

  const nextNum = runbooksCache.length + 1;
  const newRunbook = {
    id: `RB-${String(nextNum).padStart(3, '0')}`,
    title: title.trim(),
    service: service.trim() || 'core-service',
    severity: severity || 'HIGH',
    symptoms: symptoms.trim(),
    root_cause: root_cause.trim(),
    fix_commands: fix_commands.trim(),
  };

  runbooksCache.push(newRunbook);
  await fs.writeFile(RUNBOOKS_PATH, JSON.stringify(runbooksCache, null, 2), 'utf-8');

  const entry = await indexSingleRunbook(newRunbook);
  hybridIndex.push(entry);
  buildBm25Stats(hybridIndex);

  return newRunbook;
}

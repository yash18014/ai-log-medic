import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import fs from 'fs/promises';

import {
  initializeRagEngine,
  searchRunbooks,
  getAllRunbooks,
  addRunbook,
} from './src/ragEngine.js';
import { diagnoseIncident } from './src/aiService.js';
import {
  INCIDENT_SCENARIOS,
  createLogEntry,
  getRandomTelemetryLog,
} from './src/logSimulator.js';

dotenv.config();

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;
const INCIDENTS_PATH = new URL('./data/incidents.json', import.meta.url);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'DELETE'],
  },
});

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '1mb' }));

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);

let isStreaming = true;
let currentModelMode = 'flash'; // 'flash' | 'pro'

async function readIncidents() {
  try {
    const raw = await fs.readFile(INCIDENTS_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function saveIncident(record) {
  const list = await readIncidents();
  list.unshift(record);
  const trimmed = list.slice(0, 50);
  await fs.writeFile(INCIDENTS_PATH, JSON.stringify(trimmed, null, 2), 'utf-8');
  return record;
}

async function triggerAiPipeline(logEntry, modelMode = currentModelMode) {
  io.emit('diagnosis_started', {
    logId: logEntry.id,
    service: logEntry.service,
    modelMode,
  });

  const matches = await searchRunbooks(logEntry.message, 2);
  const diagnosis = await diagnoseIncident(logEntry.message, matches, modelMode);

  const incidentRecord = {
    id: `INC-${Date.now().toString().slice(-6)}`,
    timestamp: new Date().toISOString(),
    raw_log: logEntry.message,
    ...diagnosis,
  };

  await saveIncident(incidentRecord);
  io.emit('ai_diagnosis', incidentRecord);
  return incidentRecord;
}

setInterval(() => {
  if (!isStreaming) return;
  const log = getRandomTelemetryLog();
  io.emit('log_event', log);
}, 1800);

io.on('connection', (socket) => {
  socket.emit('stream_status', { isStreaming, modelMode: currentModelMode });

  socket.on('toggle_stream', (nextState) => {
    isStreaming = typeof nextState === 'boolean' ? nextState : !isStreaming;
    io.emit('stream_status', { isStreaming, modelMode: currentModelMode });
  });

  socket.on('set_model_mode', (mode) => {
    if (mode === 'flash' || mode === 'pro') {
      currentModelMode = mode;
      io.emit('stream_status', { isStreaming, modelMode: currentModelMode });
    }
  });
});

app.get('/api/health', (req, res) => {
  const hasKey =
    Boolean(process.env.GEMINI_API_KEY) &&
    process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here';
  res.json({
    status: 'ok',
    ragArchitecture: 'Hybrid RRF (Multi-Vector + Okapi BM25)',
    geminiConfigured: hasKey,
    modelMode: currentModelMode,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.get('/api/stats', async (req, res) => {
  const incidents = await readIncidents();
  const runbooks = await getAllRunbooks();
  const avgLatency =
    incidents.length > 0
      ? Math.round(
          incidents.reduce((acc, item) => acc + (item.latency_ms || 0), 0) / incidents.length
        )
      : 0;
  const criticalCount = incidents.filter((i) => i.severity === 'CRITICAL').length;
  const hasKey =
    Boolean(process.env.GEMINI_API_KEY) &&
    process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here';

  res.json({
    totalIncidents: incidents.length,
    avgLatencyMs: avgLatency,
    criticalCount,
    indexedRunbooks: runbooks.length,
    geminiConfigured: hasKey,
  });
});

app.get('/api/runbooks', async (req, res) => {
  const runbooks = await getAllRunbooks();
  res.json(runbooks);
});

app.post('/api/runbooks', async (req, res) => {
  const { title, service, severity, symptoms, root_cause, fix_commands } = req.body;
  if (!title || !symptoms || !root_cause || !fix_commands) {
    return res.status(400).json({ error: 'All runbook fields are required.' });
  }
  const created = await addRunbook({
    title,
    service,
    severity,
    symptoms,
    root_cause,
    fix_commands,
  });
  res.status(201).json(created);
});

app.get('/api/incidents', async (req, res) => {
  const incidents = await readIncidents();
  res.json(incidents);
});

app.delete('/api/incidents', async (req, res) => {
  await fs.writeFile(INCIDENTS_PATH, '[]', 'utf-8');
  res.json({ cleared: true });
});

app.post('/api/simulate', async (req, res) => {
  try {
    const { scenario, customLog, service, modelMode } = req.body;
    const activeMode = modelMode || currentModelMode;

    let logEntry;
    if (customLog && customLog.trim()) {
      logEntry = createLogEntry({
        level: 'CRITICAL',
        service: service?.trim() || 'custom-service',
        message: customLog.trim(),
      });
    } else {
      const selected =
        INCIDENT_SCENARIOS[scenario] ||
        INCIDENT_SCENARIOS.ssl_expiry;
      logEntry = createLogEntry(selected);
    }

    io.emit('log_event', logEntry);
    const diagnosis = await triggerAiPipeline(logEntry, activeMode);
    res.json({ log: logEntry, diagnosis });
  } catch (err) {
    console.error('[Simulate Error]', err);
    res.status(500).json({ error: 'Failed to analyze simulated incident.' });
  }
});

app.post('/api/logs/ingest', async (req, res) => {
  const providedKey = req.headers['x-api-key'];
  const expectedKey = process.env.INGEST_API_KEY || 'medic-secret-123';

  if (providedKey !== expectedKey) {
    return res.status(401).json({ error: 'Unauthorized: invalid x-api-key header' });
  }

  const { level = 'INFO', service = 'external-app', message } = req.body;
  if (!message) {
    return res.status(400).json({ error: 'Field "message" is required.' });
  }

  const logEntry = createLogEntry({
    level: level.toUpperCase(),
    service,
    message,
  });

  io.emit('log_event', logEntry);

  if (['ERROR', 'CRITICAL', 'FATAL'].includes(logEntry.level)) {
    const diagnosis = await triggerAiPipeline(logEntry, currentModelMode);
    return res.status(201).json({ ingested: true, diagnosed: true, diagnosis });
  }

  return res.status(201).json({ ingested: true, diagnosed: false });
});

await initializeRagEngine();

server.listen(PORT, () => {
  console.log(`AI Log Medic v2.0 Backend running on http://localhost:${PORT}`);
});

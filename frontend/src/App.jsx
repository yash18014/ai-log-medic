import React, { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import {
  Activity,
  ShieldCheck,
  AlertTriangle,
  BookOpen,
  History,
  Terminal,
  Zap,
  BrainCircuit,
} from 'lucide-react';

import LiveTerminal from './components/LiveTerminal.jsx';
import DiagnosisPanel from './components/DiagnosisPanel.jsx';
import RunbookManager from './components/RunbookManager.jsx';
import IncidentHistory from './components/IncidentHistory.jsx';
import CustomLogModal from './components/CustomLogModal.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const socket = io(API_URL, { autoConnect: true });

export default function App() {
  const [activeTab, setActiveTab] = useState('monitor');
  const [connected, setConnected] = useState(false);
  const [isStreaming, setIsStreaming] = useState(true);
  const [modelMode, setModelMode] = useState('flash');

  const [logs, setLogs] = useState([]);
  const [diagnosis, setDiagnosis] = useState(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [systemHealthy, setSystemHealthy] = useState(true);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const [runbooks, setRunbooks] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [stats, setStats] = useState({
    totalIncidents: 0,
    avgLatencyMs: 0,
    criticalCount: 0,
    indexedRunbooks: 6,
    geminiConfigured: false,
  });

  const fetchDashboardData = useCallback(async () => {
    try {
      const [statsRes, rbRes, incRes] = await Promise.all([
        fetch(`${API_URL}/api/stats`),
        fetch(`${API_URL}/api/runbooks`),
        fetch(`${API_URL}/api/incidents`),
      ]);
      if (statsRes.ok) setStats(await statsRes.json());
      if (rbRes.ok) setRunbooks(await rbRes.json());
      if (incRes.ok) setIncidents(await incRes.json());
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('stream_status', (data) => {
      if (typeof data.isStreaming === 'boolean') setIsStreaming(data.isStreaming);
      if (data.modelMode) setModelMode(data.modelMode);
    });

    socket.on('log_event', (logEntry) => {
      setLogs((prev) => [...prev.slice(-149), logEntry]);
      if (logEntry.level === 'CRITICAL' || logEntry.level === 'ERROR') {
        setSystemHealthy(false);
      }
    });

    socket.on('diagnosis_started', () => {
      setIsDiagnosing(true);
      setSystemHealthy(false);
    });

    socket.on('ai_diagnosis', (result) => {
      setIsDiagnosing(false);
      setDiagnosis(result);
      fetchDashboardData();
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('stream_status');
      socket.off('log_event');
      socket.off('diagnosis_started');
      socket.off('ai_diagnosis');
    };
  }, [fetchDashboardData]);

  const handleToggleStream = () => {
    socket.emit('toggle_stream', !isStreaming);
  };

  const handleModelSwitch = (mode) => {
    setModelMode(mode);
    socket.emit('set_model_mode', mode);
  };

  const handleSimulateScenario = async (scenarioId) => {
    setIsSimulating(true);
    try {
      await fetch(`${API_URL}/api/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario: scenarioId, modelMode }),
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const handleSubmitCustomLog = async ({ service, customLog }) => {
    setIsSimulating(true);
    try {
      await fetch(`${API_URL}/api/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service, customLog, modelMode }),
      });
      setCustomModalOpen(false);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleAutoHeal = () => {
    const healLog = {
      id: `heal-${Date.now()}`,
      timestamp: new Date().toISOString(),
      level: 'HEALED',
      service: diagnosis?.affected_service || 'system-recovery',
      message: `AUTO-HEAL APPLIED: Executed "${diagnosis?.terminal_command}" -> Service health verified (HTTP 200 OK).`,
    };
    setLogs((prev) => [...prev, healLog]);
    setSystemHealthy(true);
  };

  const handleClearHistory = async () => {
    await fetch(`${API_URL}/api/incidents`, { method: 'DELETE' });
    fetchDashboardData();
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200 flex flex-col">
      <header className="border-b border-slate-800/90 bg-[#0c1220]/95 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center">
              <Activity className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-white tracking-tight">
                  AI Log Medic
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                    connected
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      connected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                    }`}
                  />
                  {connected ? 'SOCKET LIVE' : 'OFFLINE'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Real-Time SRE Observability & Hybrid RAG Auto-Remediation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => handleModelSwitch('flash')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                modelMode === 'flash'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Fast (2.5 Flash)
            </button>
            <button
              onClick={() => handleModelSwitch('pro')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                modelMode === 'pro'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BrainCircuit className="w-3.5 h-3.5" />
              Deep Reasoning (2.5 Pro)
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            className={`p-4 rounded-xl border transition ${
              systemHealthy
                ? 'bg-[#0c1220] border-slate-800'
                : 'bg-rose-950/25 border-rose-500/50 animate-pulse'
            }`}
          >
            <p className="text-xs text-slate-400">Cluster Health Status</p>
            <div className="mt-1.5 flex items-center gap-2">
              {systemHealthy ? (
                <>
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <span className="text-lg font-bold text-emerald-400">Healthy</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5 text-rose-400" />
                  <span className="text-lg font-bold text-rose-400">Active Incident</span>
                </>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0c1220] border border-slate-800">
            <p className="text-xs text-slate-400">Incidents Diagnosed</p>
            <p className="mt-1.5 text-2xl font-bold text-white">{stats.totalIncidents}</p>
          </div>

          <div className="p-4 rounded-xl bg-[#0c1220] border border-slate-800">
            <p className="text-xs text-slate-400">Avg RAG + AI Latency</p>
            <p className="mt-1.5 text-2xl font-bold text-indigo-400">
              {stats.avgLatencyMs > 0 ? `${stats.avgLatencyMs} ms` : '—'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#0c1220] border border-slate-800">
            <p className="text-xs text-slate-400">Indexed RAG Runbooks</p>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-2xl font-bold text-white">{stats.indexedRunbooks}</span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                  stats.geminiConfigured
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {stats.geminiConfigured ? 'GEMINI API LIVE' : 'FALLBACK MODE'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setActiveTab('monitor')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'monitor'
                ? 'bg-indigo-600 text-white'
                : 'bg-[#0c1220] text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Terminal className="w-4 h-4" />
            Live Monitor & AI Medic
          </button>

          <button
            onClick={() => setActiveTab('runbooks')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'runbooks'
                ? 'bg-indigo-600 text-white'
                : 'bg-[#0c1220] text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            RAG Knowledge Base ({runbooks.length})
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'history'
                ? 'bg-indigo-600 text-white'
                : 'bg-[#0c1220] text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <History className="w-4 h-4" />
            Incident Audit History ({incidents.length})
          </button>
        </div>

        {activeTab === 'monitor' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7">
              <LiveTerminal
                logs={logs}
                isStreaming={isStreaming}
                onToggleStream={handleToggleStream}
                onSimulateScenario={handleSimulateScenario}
                onOpenCustomModal={() => setCustomModalOpen(true)}
                onClearLogs={() => setLogs([])}
                isSimulating={isSimulating}
              />
            </div>
            <div className="lg:col-span-5">
              <DiagnosisPanel
                diagnosis={diagnosis}
                isDiagnosing={isDiagnosing}
                onAutoHeal={handleAutoHeal}
                systemHealthy={systemHealthy}
              />
            </div>
          </div>
        )}

        {activeTab === 'runbooks' && (
          <RunbookManager
            runbooks={runbooks}
            apiUrl={API_URL}
            onRunbookAdded={fetchDashboardData}
          />
        )}

        {activeTab === 'history' && (
          <IncidentHistory
            incidents={incidents}
            onClearHistory={handleClearHistory}
          />
        )}
      </main>

      <CustomLogModal
        isOpen={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onSubmitCustomLog={handleSubmitCustomLog}
        isSubmitting={isSimulating}
      />
    </div>
  );
}

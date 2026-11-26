import React, { useEffect, useRef, useState } from 'react';
import {
  Terminal,
  Play,
  Pause,
  Trash2,
  Flame,
  FileCode2,
  Search,
} from 'lucide-react';

const SCENARIO_BUTTONS = [
  { id: 'ssl_expiry', label: 'SSL Expiry' },
  { id: 'db_pool', label: 'DB Pool Crash' },
  { id: 'node_oom', label: 'Node OOM' },
  { id: 'nginx_502', label: '502 Gateway' },
];

export default function LiveTerminal({
  logs,
  isStreaming,
  onToggleStream,
  onSimulateScenario,
  onOpenCustomModal,
  onClearLogs,
  isSimulating,
}) {
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const filteredLogs = logs.filter((log) => {
    const matchesLevel = levelFilter === 'ALL' || log.level === levelFilter;
    const matchesSearch =
      !searchQuery.trim() ||
      log.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.service.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesLevel && matchesSearch;
  });

  const getLevelBadge = (level) => {
    switch (level) {
      case 'CRITICAL':
      case 'ERROR':
        return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
      case 'WARN':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'HEALED':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      default:
        return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    }
  };

  return (
    <div className="flex flex-col bg-[#0c1220] border border-slate-800/90 rounded-xl overflow-hidden shadow-xl h-[650px]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#11192c] border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-400" />
          <span className="font-semibold text-sm text-slate-100">
            Live Production Telemetry Stream
          </span>
          <span className="text-xs text-slate-400 font-mono">
            ({filteredLogs.length} events)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleStream}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              isStreaming
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
            }`}
          >
            {isStreaming ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause Stream
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Resume Stream
              </>
            )}
          </button>

          <button
            onClick={onClearLogs}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 transition cursor-pointer"
            title="Clear terminal logs"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#0e1526] border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-rose-400 flex items-center gap-1 mr-1">
            <Flame className="w-3.5 h-3.5" /> Simulate Crash:
          </span>
          {SCENARIO_BUTTONS.map((btn) => (
            <button
              key={btn.id}
              disabled={isSimulating}
              onClick={() => onSimulateScenario(btn.id)}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-rose-500/10 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 disabled:opacity-50 transition cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <button
          onClick={onOpenCustomModal}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/35 hover:bg-indigo-500/25 transition cursor-pointer"
        >
          <FileCode2 className="w-3.5 h-3.5" /> Paste Stack Trace
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#0a0f1c] border-b border-slate-800/70">
        <div className="flex items-center gap-1">
          {['ALL', 'INFO', 'WARN', 'CRITICAL'].map((lvl) => (
            <button
              key={lvl}
              onClick={() => setLevelFilter(lvl)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium transition cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>

        <div className="relative w-52">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter logs or service..."
            className="w-full pl-8 pr-2.5 py-1 text-xs bg-slate-900 border border-slate-800 rounded-md text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-2 bg-[#070b14]">
        {filteredLogs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-500">
            Waiting for telemetry events...
          </div>
        ) : (
          filteredLogs.map((log) => {
            const isCrit = log.level === 'CRITICAL' || log.level === 'ERROR';
            const isHealed = log.level === 'HEALED';
            return (
              <div
                key={log.id}
                className={`p-2 rounded-md border leading-relaxed ${
                  isCrit
                    ? 'bg-rose-950/35 border-rose-500/40 text-rose-200'
                    : isHealed
                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                    : 'border-transparent hover:bg-slate-900/60 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-slate-500 text-[11px]">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border ${getLevelBadge(
                      log.level
                    )}`}
                  >
                    {log.level}
                  </span>
                  <span className="text-indigo-400 text-[11px]">[{log.service}]</span>
                </div>
                <pre className="whitespace-pre-wrap break-words font-mono text-xs">
                  {log.message}
                </pre>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

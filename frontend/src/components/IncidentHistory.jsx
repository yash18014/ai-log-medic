import React, { useState } from 'react';
import { History, Trash2, ChevronDown, ChevronUp } from 'lucide-react';

export default function IncidentHistory({ incidents, onClearHistory }) {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <div className="bg-[#0c1220] border border-slate-800 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-bold text-white">
            Resolved Incident Audit Log ({incidents.length})
          </h2>
        </div>

        {incidents.length > 0 && (
          <button
            onClick={onClearHistory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-rose-500/10 text-rose-300 border border-rose-500/30 hover:bg-rose-500/20 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear History
          </button>
        )}
      </div>

      {incidents.length === 0 ? (
        <div className="p-12 text-center text-xs text-slate-400">
          No incidents recorded yet. Simulate an outage on the Live Monitor tab to populate audit history.
        </div>
      ) : (
        <div className="divide-y divide-slate-800/80">
          {incidents.map((inc) => {
            const isOpen = expandedId === inc.id;
            return (
              <div key={inc.id} className="p-4 hover:bg-slate-900/40 transition">
                <div
                  onClick={() => setExpandedId(isOpen ? null : inc.id)}
                  className="flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-indigo-400 font-bold">
                      {inc.id}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                      {inc.severity}
                    </span>
                    <span className="text-sm font-medium text-slate-100">
                      {inc.incident_title}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-400 font-mono">
                    <span>RRF: {inc.rag_similarity_percent}%</span>
                    <span>{inc.latency_ms}ms</span>
                    <span>{new Date(inc.timestamp).toLocaleString()}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-300" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-300" />
                    )}
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-3 pt-3 border-t border-slate-800/70 space-y-2 text-xs">
                    <p className="text-slate-300">
                      <strong className="text-slate-400">Root Cause:</strong> {inc.root_cause}
                    </p>
                    <pre className="p-2.5 rounded bg-[#060911] border border-slate-800 font-mono text-emerald-300 overflow-x-auto">
                      $ {inc.terminal_command}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

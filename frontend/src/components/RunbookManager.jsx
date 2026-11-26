import React, { useState } from 'react';
import { BookOpen, PlusCircle, Terminal, Server } from 'lucide-react';

export default function RunbookManager({ runbooks, apiUrl, onRunbookAdded }) {
  const [form, setForm] = useState({
    title: '',
    service: '',
    severity: 'HIGH',
    symptoms: '',
    root_cause: '',
    fix_commands: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.symptoms || !form.root_cause || !form.fix_commands) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${apiUrl}/api/runbooks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setForm({
          title: '',
          service: '',
          severity: 'HIGH',
          symptoms: '',
          root_cause: '',
          fix_commands: '',
        });
        onRunbookAdded();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="bg-[#0c1220] border border-slate-800 rounded-xl p-5 h-fit">
        <h2 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
          <PlusCircle className="w-4 h-4 text-indigo-400" />
          Index New Hybrid RAG Runbook
        </h2>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Runbook Title *</label>
            <input
              type="text"
              required
              placeholder="e.g., Kafka Consumer Lag Spike"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-slate-400 mb-1">Service Name</label>
              <input
                type="text"
                placeholder="e.g., kafka-broker"
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Error Symptoms / Log Signatures *</label>
            <textarea
              rows={2}
              required
              placeholder="Exact error codes, stack trace keywords..."
              value={form.symptoms}
              onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Root Cause *</label>
            <textarea
              rows={2}
              required
              placeholder="Why does this failure happen?"
              value={form.root_cause}
              onChange={(e) => setForm({ ...form, root_cause: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Verified Fix Commands *</label>
            <input
              type="text"
              required
              placeholder="sudo systemctl restart kafka"
              value={form.fix_commands}
              onChange={(e) => setForm({ ...form, fix_commands: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 font-mono text-emerald-300 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition cursor-pointer"
          >
            {submitting ? 'Indexing Multi-Vector + BM25...' : 'Add & Index Into Hybrid RAG'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-2 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" />
            Indexed Engineering Runbooks ({runbooks.length})
          </h2>
          <span className="text-xs text-slate-400">
            Multi-Vector + <code className="text-indigo-300">Okapi BM25</code>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {runbooks.map((rb) => (
            <div
              key={rb.id}
              className="p-4 rounded-xl bg-[#0c1220] border border-slate-800 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-indigo-400">{rb.id}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 flex items-center gap-1">
                    <Server className="w-3 h-3" /> {rb.service}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-white">{rb.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-2">{rb.root_cause}</p>
              </div>

              <div className="p-2 rounded bg-[#070b14] border border-slate-800/80 font-mono text-[11px] text-emerald-300 flex items-center gap-1.5 overflow-x-auto">
                <Terminal className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                <code className="whitespace-nowrap">{rb.fix_commands}</code>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

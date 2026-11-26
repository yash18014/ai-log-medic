import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';

const SAMPLE_CUSTOM_TRACE = `TypeError: Cannot read properties of undefined (reading 'toUpperCase')
    at handleUpchange (TextForm.js:7:24)
    at HTMLUnknownElement.callCallback (react-dom.development.js:4164:14)`;

export default function CustomLogModal({ isOpen, onClose, onSubmitCustomLog, isSubmitting }) {
  const [service, setService] = useState('react-frontend');
  const [customLog, setCustomLog] = useState(SAMPLE_CUSTOM_TRACE);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!customLog.trim()) return;
    onSubmitCustomLog({ service, customLog });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#0e1526] border border-slate-700 rounded-2xl w-full max-w-xl p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            Analyze Any Custom Stack Trace or Error Log
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Service / Application Name</label>
            <input
              type="text"
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Paste Raw Error Log / Stack Trace</label>
            <textarea
              rows={6}
              required
              value={customLog}
              onChange={(e) => setCustomLog(e.target.value)}
              placeholder="Paste Node.js, Linux, Docker, Nginx, or React error logs here..."
              className="w-full p-3 rounded-lg bg-[#070b14] border border-slate-700 font-mono text-xs text-rose-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-slate-300 bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Analyzing...' : 'Inject & Diagnose with AI'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

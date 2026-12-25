import { useState } from "react";
import {
  ShieldAlert,
  Upload,
  Hash,
  Activity,
  GitBranch,
  FileJson,
  Download,
  ArrowRight,
  LogOut,
  UserCheck,
  FolderOpen,
} from "lucide-react";

const SAMPLE_ANOMALIES = [
  {
    time: "20:15:36 UTC",
    user: "alice-dev",
    ip: "185.220.101.42",
    event: "AssumeRole",
    tactic: "Privilege Escalation",
    score: 0.91,
  },
  {
    time: "20:15:54 UTC",
    user: "alice-dev",
    ip: "185.220.101.42",
    event: "AttachRolePolicy",
    tactic: "Privilege Escalation",
    score: 0.96,
  },
  {
    time: "20:16:12 UTC",
    user: "alice-dev",
    ip: "185.220.101.42",
    event: "StopLogging",
    tactic: "Defense Evasion",
    score: 0.99,
  },
  {
    time: "20:16:48 UTC",
    user: "alice-dev",
    ip: "185.220.101.42",
    event: "GetObject (payroll_2026.csv)",
    tactic: "Exfiltration",
    score: 0.89,
  },
];

export default function App() {
  const [activeCase, setActiveCase] = useState(null);
  const [caseId, setCaseId] = useState("INC-2026-001");
  const [analystName, setAnalystName] = useState("Vyshnavi");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleLaunch = async (useDemo = false) => {
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("case_id", caseId);
      formData.append("analyst_name", analystName);
      formData.append("demo", useDemo ? "true" : "false");
      if (!useDemo && file) {
        formData.append("file", file);
      }

      const res = await fetch("http://localhost:8000/api/cases/init", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      setActiveCase(data);
    } catch (err) {
      alert("Could not reach FastAPI backend at http://localhost:8000. Make sure uvicorn is running.");
    } finally {
      setLoading(false);
    }
  };

  // --- 1. CASE INTAKE GATE (LANDING SCREEN) ---
  if (!activeCase) {
    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-200 flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-2xl bg-slate-900/80 border border-slate-800 p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
              <ShieldAlert className="w-7 h-7 text-cyan-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">CloudTrail Forensics</h1>
              <p className="text-xs text-slate-400">Evidence Intake & Chain-of-Custody Gate</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Case ID</label>
              <input
                type="text"
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070a12] border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Analyst Name</label>
              <input
                type="text"
                value={analystName}
                onChange={(e) => setAnalystName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070a12] border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                AWS CloudTrail Evidence (.json)
              </label>
              <label className="flex items-center justify-center gap-2 w-full px-4 py-4 rounded-lg border border-dashed border-slate-700 bg-[#070a12] hover:border-cyan-500/60 cursor-pointer transition text-xs text-slate-400">
                <Upload className="w-4 h-4 text-cyan-400" />
                <span>{file ? file.name : "Click to select CloudTrail JSON file (optional)"}</span>
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files[0] || null)}
                />
              </label>
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => handleLaunch(false)}
              disabled={loading || !file}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-sm font-medium transition"
            >
              Initialize Case <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleLaunch(true)}
              disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium transition"
            >
              <FolderOpen className="w-4 h-4 text-emerald-400" />
              Load Demo Case
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- 2. MAIN FORENSIC WORKBENCH ---
  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-200 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
            <ShieldAlert className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              {activeCase.case_id} — CloudTrail Forensics
            </h1>
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
              Analyst: {activeCase.analyst_name} • File: {activeCase.filename}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-400">
            <Hash className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              SHA-256:{" "}
              <span className="text-emerald-400 font-mono">
                {activeCase.sha256_hash.slice(0, 16)}...
              </span>
            </span>
          </div>
          <button
            onClick={() => setActiveCase(null)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Close Case
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Events", value: activeCase.total_events || 129, icon: FileJson, color: "text-cyan-400" },
          { label: "Anomalies Flagged", value: activeCase.anomalies_found || 9, icon: Activity, color: "text-rose-400" },
          { label: "High-Risk Principals", value: "1", icon: ShieldAlert, color: "text-amber-400" },
          { label: "MITRE Tactics", value: "4", icon: GitBranch, color: "text-emerald-400" },
        ].map((card) => (
          <div
            key={card.label}
            className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between"
          >
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wider">{card.label}</p>
              <p className="text-2xl font-bold text-white mt-1">{card.value}</p>
            </div>
            <card.icon className={`w-7 h-7 ${card.color} opacity-80`} />
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 p-5 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-cyan-400" />
              Reconstructed Attack Provenance Graph (DAG)
            </h2>
            <span className="text-xs text-slate-400">Preview Mode</span>
          </div>

          <div className="flex-1 min-h-[280px] rounded-lg border border-dashed border-slate-700 bg-[#070a12] flex flex-col items-center justify-center text-center p-6">
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono mb-4">
              <span className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200">
                alice-dev
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-300">
                AssumeRole
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300">
                StopLogging
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/50 text-rose-200">
                S3 Exfiltration
              </span>
            </div>
            <p className="text-xs text-slate-500 max-w-md">
              Case saved in SQLite (<code className="text-cyan-400">cloudtrail.db</code>) with SHA-256 verification.
            </p>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">High-Risk Events</h2>
            <button className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300">
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>

          <div className="space-y-3 overflow-y-auto">
            {SAMPLE_ANOMALIES.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-[#070a12] border border-slate-800 hover:border-slate-700 transition"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-white font-mono">{item.event}</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30">
                    {item.score.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{item.user} • {item.ip}</span>
                  <span className="text-amber-300">{item.tactic}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
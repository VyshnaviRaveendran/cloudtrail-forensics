import { ShieldAlert, Upload, Hash, Activity, GitBranch, FileJson, Download } from "lucide-react";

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
  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-200 p-6">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
            <ShieldAlert className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">CloudTrail Forensics</h1>
            <p className="text-xs text-slate-400">Automated Cloud Breach Reconstruction Workbench</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-400">
            <Hash className="w-3.5 h-3.5 text-emerald-400" />
            <span>SHA-256: <span className="text-emerald-400 font-mono">pending upload</span></span>
          </div>
          <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium transition">
            <Upload className="w-4 h-4" />
            Upload CloudTrail JSON
          </button>
        </div>
      </header>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Events", value: "129", icon: FileJson, color: "text-cyan-400" },
          { label: "Anomalies Flagged", value: "9", icon: Activity, color: "text-rose-400" },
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

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attack Graph Panel */}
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
              We will wire this panel to your FastAPI <code className="text-cyan-400">/analyze</code> endpoint next so uploaded logs render an interactive attack graph.
            </p>
          </div>
        </section>

        {/* Flagged Timeline / Anomaly Table */}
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
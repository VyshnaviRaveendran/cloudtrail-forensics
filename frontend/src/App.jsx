import { useEffect, useMemo, useState } from "react";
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
  Clock,
  AlertCircle,
  CheckCircle2,
  Database,
  RefreshCw,
} from "lucide-react";

const API_BASE = "http://localhost:8000";
const REQUEST_TIMEOUT_MS = 10000;

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  let timedOut = false;
  const externalSignal = options.signal;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timerId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      const timeoutError = new Error(`Request timed out after ${timeoutMs / 1000}s.`);
      timeoutError.name = "TimeoutError";
      throw timeoutError;
    }
    throw err;
  } finally {
    clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

function getTacticPillStyle(tactic) {
  switch (tactic) {
    case "Privilege Escalation":
      return "bg-amber-500/10 border-amber-500/40 text-amber-300";
    case "Defense Evasion":
      return "bg-rose-500/10 border-rose-500/40 text-rose-300";
    case "Exfiltration":
      return "bg-rose-500/20 border-rose-500/50 text-rose-200";
    case "Persistence":
      return "bg-cyan-500/10 border-cyan-500/40 text-cyan-300";
    case "Impact":
      return "bg-orange-500/15 border-orange-500/40 text-orange-300";
    default:
      return "bg-slate-800 border-slate-700 text-slate-200";
  }
}

function getTacticTextColor(tactic) {
  switch (tactic) {
    case "Privilege Escalation":
      return "text-amber-300";
    case "Defense Evasion":
      return "text-rose-300";
    case "Exfiltration":
      return "text-rose-200";
    case "Persistence":
      return "text-cyan-300";
    case "Impact":
      return "text-orange-300";
    default:
      return "text-slate-300";
  }
}

function formatTimestamp(isoString) {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function App() {
  const [activeCase, setActiveCase] = useState(null);
  const [caseId, setCaseId] = useState("INC-2026-001");
  const [analystName, setAnalystName] = useState("Vyshnavi");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [recentCases, setRecentCases] = useState([]);
  const [casesLoading, setCasesLoading] = useState(false);
  const [casesError, setCasesError] = useState("");

  const loadRecentCases = async () => {
    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/cases`);
      if (!res.ok) {
        throw new Error(`Failed to load cases (HTTP ${res.status})`);
      }
      const data = await res.json();
      setRecentCases(Array.isArray(data) ? data : []);
      setCasesError("");
    } catch (err) {
      if (err?.name === "TimeoutError") {
        setCasesError("Timed out loading recent cases (backend took longer than 10s).");
      } else if (err?.name !== "AbortError") {
        setCasesError("Unable to load recent cases from backend at http://localhost:8000.");
      }
    } finally {
      setCasesLoading(false);
    }
  };

  const fetchRecentCases = () => {
    setCasesLoading(true);
    setCasesError("");
    loadRecentCases();
  };

  useEffect(() => {
    if (activeCase) return undefined;
    const controller = new AbortController();
    fetchWithTimeout(`${API_BASE}/api/cases`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load cases (HTTP ${res.status})`);
        }
        return res.json();
      })
      .then((data) => {
        setRecentCases(Array.isArray(data) ? data : []);
        setCasesError("");
      })
      .catch((err) => {
        if (err?.name === "TimeoutError") {
          setCasesError("Timed out loading recent cases (backend took longer than 10s).");
        } else if (err?.name !== "AbortError") {
          setCasesError("Unable to load recent cases from backend at http://localhost:8000.");
        }
      })
      .finally(() => {
        setCasesLoading(false);
      });
    return () => controller.abort();
  }, [activeCase]);

  const handleLaunch = async (useDemo = false) => {
    setLoading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("case_id", caseId);
      formData.append("analyst_name", analystName);
      formData.append("demo", useDemo ? "true" : "false");
      if (!useDemo && file) {
        formData.append("file", file);
      }

      const res = await fetchWithTimeout(`${API_BASE}/api/cases/init`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const message = data?.detail || `Request failed with status ${res.status}.`;
        setError(message);
        return;
      }

      setActiveCase(data);
    } catch (err) {
      if (err?.name === "TimeoutError") {
        setError(
          "Request timed out after 10 seconds. Check that the FastAPI backend and MySQL database are running and responsive."
        );
      } else {
        setError(
          "Could not reach FastAPI backend at http://localhost:8000. Make sure uvicorn is running."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!activeCase) return;
    const blob = new Blob([JSON.stringify(activeCase, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeCase.case_id}_triage.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const events = useMemo(
    () => (Array.isArray(activeCase?.events) ? activeCase.events : []),
    [activeCase]
  );

  const dagChain = useMemo(() => {
    const principals = [];
    const seenPrincipals = new Set();
    for (const item of events) {
      const principal = item.user || "unknown";
      if (!seenPrincipals.has(principal)) {
        seenPrincipals.add(principal);
        principals.push(principal);
      }
    }
    return { principals, steps: events };
  }, [events]);

  // --- 1. CASE INTAKE GATE (LANDING SCREEN) ---
  if (!activeCase) {
    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-200 flex items-center justify-center p-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <div className="lg:col-span-3 rounded-2xl bg-slate-900/80 border border-slate-800 p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                <ShieldAlert className="w-7 h-7 text-cyan-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  CloudTrail Forensics
                </h1>
                <p className="text-xs text-slate-400">
                  Evidence Intake & Chain-of-Custody Gate
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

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
                  <span className="truncate">
                    {file ? file.name : "Click to select CloudTrail JSON file (optional)"}
                  </span>
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => {
                      setFile(e.target.files?.[0] || null);
                      setError("");
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => handleLaunch(false)}
                disabled={loading || !file}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-sm font-medium transition cursor-pointer disabled:cursor-not-allowed"
              >
                {loading ? "Analyzing..." : "Initialize Case"}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleLaunch(true)}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium transition cursor-pointer disabled:opacity-40"
              >
                <FolderOpen className="w-4 h-4 text-emerald-400" />
                Load Demo Case
              </button>
            </div>
          </div>

          <aside className="lg:col-span-2 rounded-2xl bg-slate-900/80 border border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">Recent Cases</h2>
              </div>
              <button
                onClick={fetchRecentCases}
                disabled={casesLoading}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-cyan-400 transition cursor-pointer disabled:opacity-40"
                title="Refresh recent cases"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${casesLoading ? "animate-spin" : ""}`} />
              </button>
            </div>

            {casesError ? (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3">
                {casesError}
              </p>
            ) : casesLoading && recentCases.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">Loading cases from MySQL...</p>
            ) : recentCases.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No cases recorded in <code className="text-cyan-400">cloudtrail_db</code> yet.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {recentCases.map((item) => (
                  <div
                    key={item.id ?? item.case_id}
                    className="p-3 rounded-lg bg-[#070a12] border border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold font-mono text-cyan-400 truncate">
                        {item.case_id}
                      </span>
                      <span className="text-[10px] text-slate-500 flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3" />
                        {formatTimestamp(item.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 truncate">{item.filename}</p>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5">
                      <span>{item.analyst_name}</span>
                      <span className="font-mono">
                        {item.total_events} evt •{" "}
                        <span
                          className={
                            item.anomalies_found > 0 ? "text-rose-400" : "text-emerald-400"
                          }
                        >
                          {item.anomalies_found} flagged
                        </span>
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-slate-500 mt-1 truncate">
                      SHA-256: {item.sha256_hash?.slice(0, 16)}...
                    </p>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-slate-500 mt-4 pt-3 border-t border-slate-800">
              Source: MySQL (<code className="text-cyan-400">cloudtrail_db</code>)
            </p>
          </aside>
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
              <span className="text-emerald-400 font-mono" title={activeCase.sha256_hash}>
                {activeCase.sha256_hash.slice(0, 16)}...
              </span>
            </span>
          </div>
          <button
            onClick={() => setActiveCase(null)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Close Case
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          {
            label: "Total Events",
            value: activeCase.total_events,
            icon: FileJson,
            color: "text-cyan-400",
          },
          {
            label: "Anomalies Flagged",
            value: activeCase.anomalies_found,
            icon: Activity,
            color: "text-rose-400",
          },
          {
            label: "High-Risk Principals",
            value: activeCase.high_risk_principals,
            icon: ShieldAlert,
            color: "text-amber-400",
          },
          {
            label: "MITRE Tactics",
            value: activeCase.tactics_count,
            icon: GitBranch,
            color: "text-emerald-400",
          },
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
            {dagChain.steps.length === 0 ? (
              <div className="flex flex-col items-center gap-2 mb-4">
                <CheckCircle2 className="w-8 h-8 text-emerald-400/80" />
                <p className="text-sm text-slate-300 font-medium">
                  No high-risk attack chain detected
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  All {activeCase.total_events} parsed event(s) were outside the flagged MITRE
                  ATT&amp;CK triage rules.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono mb-4">
                {dagChain.principals.map((principal) => (
                  <span
                    key={`principal-${principal}`}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200"
                  >
                    {principal}
                  </span>
                ))}
                {dagChain.steps.map((step, idx) => (
                  <span key={`${step.time}-${step.event}-${idx}`} className="contents">
                    <span className="text-slate-500">→</span>
                    <span
                      className={`px-3 py-1.5 rounded-lg border ${getTacticPillStyle(step.tactic)}`}
                      title={`${step.tactic} (${step.score.toFixed(2)}) • ${step.time}`}
                    >
                      {step.event_name || step.event}
                    </span>
                  </span>
                ))}
              </div>
            )}
            <p className="text-xs text-slate-500 max-w-md">
              Case saved in MySQL (<code className="text-cyan-400">cloudtrail_db</code>) with
              SHA-256 verification.
            </p>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">High-Risk Events</h2>
            <button
              onClick={handleExport}
              className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[360px] pr-1">
            {events.length === 0 ? (
              <div className="p-6 rounded-lg bg-[#070a12] border border-slate-800 text-center">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
                <p className="text-xs text-slate-300 font-medium">0 anomalies found</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  No high-risk CloudTrail actions matched triage rules in this upload.
                </p>
              </div>
            ) : (
              events.map((item, idx) => (
                <div
                  key={`${item.time}-${item.event}-${idx}`}
                  className="p-3 rounded-lg bg-[#070a12] border border-slate-800 hover:border-slate-700 transition"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-white font-mono truncate">
                      {item.event}
                    </span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 shrink-0">
                      {Number(item.score).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="truncate">
                      {item.user} • {item.ip}
                    </span>
                    <span className={`shrink-0 ${getTacticTextColor(item.tactic)}`}>
                      {item.tactic}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-slate-500 mt-1">{item.time}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

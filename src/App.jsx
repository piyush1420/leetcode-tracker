import { useState, useEffect } from "react";
import { QUESTIONS } from "./data/questions";
import "./styles.css";

const PATTERNS = [...new Set(QUESTIONS.map((q) => q.p))].sort();
const ALL_TAGS = [...new Set(QUESTIONS.flatMap((q) => q.t))].sort();
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const CONFIDENCE = ["Not Attempted", "Struggled", "Solved with Help", "Solved Independently", "Can Teach It"];
const CONF_COLORS = { "Not Attempted": "#6b7280", Struggled: "#ef4444", "Solved with Help": "#f59e0b", "Solved Independently": "#22c55e", "Can Teach It": "#3b82f6" };
const DIFF_COLORS = { Easy: "#22c55e", Medium: "#f59e0b", Hard: "#ef4444" };
const STORAGE_KEY = "leetcode-tracker-data";

function getDefaultData() {
  const init = {};
  QUESTIONS.forEach((q) => {
    init[q.id] = { solved: false, confidence: "Not Attempted", notes: "", revisions: 0, lastDate: "" };
  });
  return init;
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const defaults = getDefaultData();
      const merged = { ...defaults };
      for (const id in saved) {
        if (merged[id]) merged[id] = { ...merged[id], ...saved[id] };
      }
      return merged;
    }
  } catch (e) {
    console.error("Failed to load data:", e);
  }
  return getDefaultData();
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to save data:", e);
  }
}

export default function App() {
  const [data, setData] = useState(loadData);
  const [filter, setFilter] = useState({ diff: "All", tag: "All", pattern: "All", status: "All", search: "", sql: "all" });
  const [sortBy, setSortBy] = useState("id");
  const [sortDir, setSortDir] = useState("asc");
  const [expanded, setExpanded] = useState(null);
  const [saveStatus, setSaveStatus] = useState("idle");
  const [showTags, setShowTags] = useState(null);
  const [showPattern, setShowPattern] = useState(null);

  // Auto-save on data change
  useEffect(() => {
    const timer = setTimeout(() => {
      saveData(data);
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    }, 300);
    return () => clearTimeout(timer);
  }, [data]);

  const toggle = (id) => {
    setData((p) => ({
      ...p,
      [id]: { ...p[id], solved: !p[id].solved, lastDate: !p[id].solved ? new Date().toLocaleDateString("en-US") : p[id].lastDate },
    }));
  };

  const updateField = (id, field, val) => {
    setData((p) => ({ ...p, [id]: { ...p[id], [field]: val } }));
  };

  const handleReset = () => {
    if (confirm("Reset all progress? This cannot be undone.")) {
      const fresh = getDefaultData();
      setData(fresh);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leetcode-progress-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        const defaults = getDefaultData();
        const merged = { ...defaults };
        for (const id in imported) {
          if (merged[id]) merged[id] = { ...merged[id], ...imported[id] };
        }
        setData(merged);
        alert("Progress imported successfully!");
      } catch (err) {
        alert("Invalid file format.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const filtered = QUESTIONS.filter((q) => {
    if (filter.diff !== "All" && q.d !== filter.diff) return false;
    if (filter.tag !== "All" && !q.t.includes(filter.tag)) return false;
    if (filter.pattern !== "All" && q.p !== filter.pattern) return false;
    if (filter.status === "Solved" && !data[q.id].solved) return false;
    if (filter.status === "Unsolved" && data[q.id].solved) return false;
    if (filter.sql === "coding" && q.sql) return false;
    if (filter.sql === "sql" && !q.sql) return false;
    if (filter.search && !q.n.toLowerCase().includes(filter.search.toLowerCase()) && !q.t.some((t) => t.toLowerCase().includes(filter.search.toLowerCase()))) return false;
    return true;
  }).sort((a, b) => {
    let v = 0;
    if (sortBy === "id") v = a.id - b.id;
    else if (sortBy === "name") v = a.n.localeCompare(b.n);
    else if (sortBy === "diff") v = ({ Easy: 0, Medium: 1, Hard: 2 })[a.d] - ({ Easy: 0, Medium: 1, Hard: 2 })[b.d];
    else if (sortBy === "confidence") v = CONFIDENCE.indexOf(data[a.id].confidence) - CONFIDENCE.indexOf(data[b.id].confidence);
    else if (sortBy === "pattern") v = a.p.localeCompare(b.p);
    return sortDir === "asc" ? v : -v;
  });

  const stats = { total: QUESTIONS.length, solved: QUESTIONS.filter((q) => data[q.id].solved).length };
  const byDiff = (d) => ({ total: QUESTIONS.filter((q) => q.d === d).length, solved: QUESTIONS.filter((q) => q.d === d && data[q.id].solved).length });
  const confStats = CONFIDENCE.map((c) => ({ label: c, count: QUESTIONS.filter((q) => data[q.id].confidence === c).length }));

  const handleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortBy(col); setSortDir("asc"); }
  };

  return (
    <div className="app">
      <div className="container">
        {/* Header */}
        <div className="header">
          <div>
            <h1>Amazon LeetCode Tracker</h1>
            <p className="subtitle">
              {stats.solved}/{stats.total} solved ({(stats.solved / stats.total * 100).toFixed(1)}%)
              {saveStatus === "saved" && <span className="save-indicator"> ✓ Saved</span>}
            </p>
          </div>
          <div className="header-actions">
            <button onClick={handleExport} className="btn btn-secondary">Export</button>
            <label className="btn btn-secondary">
              Import
              <input type="file" accept=".json" onChange={handleImport} hidden />
            </label>
            <button onClick={handleReset} className="btn btn-danger">Reset</button>
          </div>
        </div>

        {/* Stats */}
        <div className="stats-row">
          {DIFFICULTIES.map((d) => {
            const s = byDiff(d);
            return (
              <div key={d} className="stat-card" style={{ borderLeftColor: DIFF_COLORS[d] }}>
                <div className="stat-label">{d}</div>
                <div className="stat-value">{s.solved}<span className="stat-total">/{s.total}</span></div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ background: DIFF_COLORS[d], width: `${s.total ? (s.solved / s.total) * 100 : 0}%` }} />
                </div>
              </div>
            );
          })}
          <div className="stat-card confidence-card">
            <div className="stat-label">Confidence Breakdown</div>
            <div className="confidence-list">
              {confStats.map((c) => (
                <span key={c.label} className="confidence-item" style={{ color: CONF_COLORS[c.label] }}>
                  <span className="confidence-dot" style={{ background: CONF_COLORS[c.label] }} />
                  {c.label}: {c.count}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="filters">
          <input placeholder="Search name or tag..." value={filter.search} onChange={(e) => setFilter((p) => ({ ...p, search: e.target.value }))} className="filter-input" />
          {[
            { key: "diff", opts: ["All", ...DIFFICULTIES] },
            { key: "status", opts: ["All", "Solved", "Unsolved"] },
            { key: "sql", opts: [["all", "All"], ["coding", "Coding"], ["sql", "SQL"]] },
          ].map((f) => (
            <select key={f.key} value={filter[f.key]} onChange={(e) => setFilter((p) => ({ ...p, [f.key]: e.target.value }))} className="filter-select">
              {f.opts.map((o) => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>)}
            </select>
          ))}
          <select value={filter.tag} onChange={(e) => setFilter((p) => ({ ...p, tag: e.target.value }))} className="filter-select">
            <option value="All">All Tags</option>
            {ALL_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={filter.pattern} onChange={(e) => setFilter((p) => ({ ...p, pattern: e.target.value }))} className="filter-select filter-pattern">
            <option value="All">All Patterns</option>
            {PATTERNS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <span className="filter-count">{filtered.length} questions</span>
        </div>

        {/* Table */}
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                {[
                  { label: "#", col: "id", w: "50px" },
                  { label: "Question", col: "name" },
                  { label: "Diff", col: "diff", w: "70px" },
                  { label: "Pattern", col: "pattern", w: "180px" },
                  { label: "Solved", w: "60px" },
                  { label: "Confidence", col: "confidence", w: "160px" },
                  { label: "Rev", w: "50px" },
                ].map((h, i) => (
                  <th key={i} onClick={h.col ? () => handleSort(h.col) : undefined} style={{ width: h.w }} className={h.col ? "sortable" : ""}>
                    {h.label}
                    {h.col && <span className={`sort-icon ${sortBy === h.col ? "active" : ""}`}>{sortBy === h.col ? (sortDir === "asc" ? "▲" : "▼") : "▲"}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((q) => {
                const d = data[q.id];
                const isExp = expanded === q.id;
                return (
                  <tr key={q.id} className={isExp ? "expanded" : ""} onClick={() => setExpanded(isExp ? null : q.id)}>
                    <td className="col-id">{q.id}</td>
                    <td className="col-name">
                      <div className="name-row">
                        <a href={`https://leetcode.com/problems/${q.n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")}/`}
                          target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                          {q.n}
                        </a>
                        {q.sql && <span className="sql-badge">SQL</span>}
                        <button className="hint-btn" title="Show tags" onClick={(e) => { e.stopPropagation(); setShowTags((p) => p === q.id ? null : q.id); }}>
                          {showTags === q.id ? "▾ Tags" : "▸ Tags"}
                        </button>
                      </div>
                      {showTags === q.id && (
                        <div className="tags">
                          {q.t.filter((t) => t !== "SQL").map((t) => <span key={t} className="tag">{t}</span>)}
                        </div>
                      )}
                      {isExp && (
                        <div className="notes-section" onClick={(e) => e.stopPropagation()}>
                          <textarea placeholder="Notes / approach / edge cases..." value={d.notes} onChange={(e) => updateField(q.id, "notes", e.target.value)} />
                          {d.lastDate && <div className="last-date">Last solved: {d.lastDate}</div>}
                        </div>
                      )}
                    </td>
                    <td><span className="diff-badge" style={{ color: DIFF_COLORS[q.d] }}>{q.d}</span></td>
                    <td className="col-pattern" onClick={(e) => { e.stopPropagation(); setShowPattern((p) => p === q.id ? null : q.id); }}>
                      {showPattern === q.id ? <span>{q.p}</span> : <button className="reveal-btn">Reveal</button>}
                    </td>
                    <td className="col-center" onClick={(e) => { e.stopPropagation(); toggle(q.id); }}>
                      <div className={`checkbox ${d.solved ? "checked" : ""}`}>
                        {d.solved && <span>✓</span>}
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <select value={d.confidence} onChange={(e) => updateField(q.id, "confidence", e.target.value)}
                        className="confidence-select" style={{ color: CONF_COLORS[d.confidence], borderColor: `${CONF_COLORS[d.confidence]}44` }}>
                        {CONFIDENCE.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </td>
                    <td className="col-center" onClick={(e) => e.stopPropagation()}>
                      <div className="revision-controls">
                        <button onClick={() => updateField(q.id, "revisions", Math.max(0, d.revisions - 1))}>−</button>
                        <span>{d.revisions}</span>
                        <button onClick={() => updateField(q.id, "revisions", d.revisions + 1)}>+</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="footer">Click any row to expand notes. Progress saves to your browser automatically.</p>
      </div>
    </div>
  );
}
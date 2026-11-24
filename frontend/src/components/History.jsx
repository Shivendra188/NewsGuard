
import { useEffect, useState, useCallback } from "react";
import {
  History as HistoryIcon,
  Trash2,
  ExternalLink,
  ArrowLeft,
  RefreshCw,
  FileText,
  ShieldCheck,
  ShieldAlert,
  CircleHelp,
  Search,
  Calendar,
  AlertCircle,
  X,
} from "lucide-react";

const API = "http://127.0.0.1:8000";

const formatDate = (date) => {
  if (!date) return "Date unavailable";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "Date unavailable";

  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getPredictionLabel = (prediction) => {
  if (!prediction) return "Unknown";

  return String(prediction).replaceAll("_", " ");
};

export default function History() {
  const [records, setRecords] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const loadHistory = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await fetch(`${API}/api/history/`);

      if (!response.ok) {
        throw new Error(`Failed to load history (${response.status})`);
      }

      const data = await response.json();
      setRecords(Array.isArray(data.history) ? data.history : []);
    } catch (err) {
      console.error("History loading error:", err);
      setError(
        "Unable to load history. Make sure your FastAPI backend is running."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const openDetails = async (record) => {
    try {
      setError("");

      const response = await fetch(`${API}/api/history/${record.id}`);

      if (!response.ok) {
        throw new Error("Unable to load fact-check details.");
      }

      const data = await response.json();

      setSelected({
        ...record,
        ...data,
        result: data.result || {},
      });
    } catch (err) {
      console.error("Detail loading error:", err);
      setError(err.message || "Unable to load details.");
    }
  };

  const deleteRecord = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this history record?"
    );

    if (!confirmed) return;

    try {
      setDeleting(true);
      setError("");

      const response = await fetch(`${API}/api/history/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete history record.");
      }

      setRecords((previous) =>
        previous.filter((record) => record.id !== id)
      );

      if (selected?.id === id) {
        setSelected(null);
      }
    } catch (err) {
      console.error("Delete error:", err);
      setError(err.message || "Unable to delete record.");
    } finally {
      setDeleting(false);
    }
  };

  const filteredRecords = records.filter((record) => {
    const query = search.toLowerCase();

    return (
      (record.article_title || "").toLowerCase().includes(query) ||
      (record.prediction || "").toLowerCase().includes(query) ||
      (record.article_url || "").toLowerCase().includes(query)
    );
  });

  const result = selected?.result || {};
  const factCheck = result.fact_check || {};
  const claimResults = factCheck.results || [];
  const article = result.article || {};

  const getVerdict = (item) => {
    const verdict = String(
      item.overall_assessment || item.verdict || "uncertain"
    )
      .toLowerCase()
      .replaceAll("-", "_")
      .replaceAll(" ", "_");

    if (verdict === "supported") return "Supported";
    if (verdict === "contradicted") return "Contradicted";
    if (verdict === "conflicting_evidence") return "Conflicting evidence";

    return "Uncertain";
  };

  const getVerdictStyle = (verdict) => {
    if (verdict === "Supported") {
      return "border-white/20 bg-white/10 text-white";
    }

    if (verdict === "Contradicted") {
      return "border-white/30 bg-white/5 text-white";
    }

    return "border-white/10 bg-[#202020] text-gray-400";
  };

  const getEvidence = (item) => {
    return (
      item.evidence ||
      item.evidence_items ||
      item.sources ||
      item.relevant_evidence ||
      []
    );
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#080808] text-white">
        <div className="flex items-center gap-3 text-gray-400">
          <RefreshCw size={20} className="animate-spin" />
          Loading history...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#F5F5F5] p-4 md:p-8">
      <div className="max-w-6xl mx-auto">

        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              {selected ? (
                <button
                  onClick={() => setSelected(null)}
                  className="p-2 rounded-lg border border-[#303030] hover:bg-[#202020]"
                  title="Back to history"
                >
                  <ArrowLeft size={19} />
                </button>
              ) : (
                <div className="p-2 rounded-lg bg-[#202020]">
                  <HistoryIcon size={22} />
                </div>
              )}

              <h1 className="text-2xl md:text-3xl font-semibold">
                {selected ? "Fact Check Details" : "Analysis History"}
              </h1>
            </div>

            <p className="text-sm text-gray-400">
              {selected
                ? "Review the saved article analysis and claim-level evidence."
                : "View and manage your previous NewsGuard analyses."}
            </p>
          </div>

          {!selected && (
            <button
              onClick={() => loadHistory(true)}
              disabled={refreshing}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white text-black font-medium hover:bg-gray-200 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
          )}
        </div>

        {/* ERROR */}
        {error && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-[#444] bg-[#151515] p-4 text-sm text-gray-300">
            <div className="flex items-center gap-2">
              <AlertCircle size={18} />
              {error}
            </div>
            <button onClick={() => setError("")} aria-label="Dismiss error">
              <X size={17} />
            </button>
          </div>
        )}

        {/* HISTORY LIST */}
        {!selected && (
          <>
            {/* SUMMARY */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <SummaryCard
                icon={<FileText size={20} />}
                label="Total Analyses"
                value={records.length}
              />

              <SummaryCard
                icon={<ShieldCheck size={20} />}
                label="Total Claims"
                value={records.reduce(
                  (sum, record) => sum + (Number(record.total_claims) || 0),
                  0
                )}
              />

              <SummaryCard
                icon={<CircleHelp size={20} />}
                label="Total Evidence"
                value={records.reduce(
                  (sum, record) =>
                    sum + (Number(record.total_evidence) || 0),
                  0
                )}
              />
            </div>

            {/* SEARCH */}
            <div className="relative mb-6">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search articles, predictions or URLs..."
                className="w-full rounded-xl border border-[#303030] bg-[#151515] py-3 pl-11 pr-4 text-sm text-white placeholder:text-gray-500 outline-none focus:border-gray-500"
              />
            </div>

            {/* RECORDS */}
            {filteredRecords.length === 0 ? (
              <div className="rounded-2xl border border-[#303030] bg-[#151515] p-10 text-center">
                <HistoryIcon
                  size={38}
                  className="mx-auto mb-4 text-gray-500"
                />

                <h2 className="text-lg font-semibold mb-2">
                  {records.length === 0
                    ? "No analysis history yet"
                    : "No matching records"}
                </h2>

                <p className="text-sm text-gray-400">
                  {records.length === 0
                    ? "Your completed fact-check analyses will appear here."
                    : "Try searching with a different keyword."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredRecords.map((record) => (
                  <div
                    key={record.id}
                    className="rounded-xl border border-[#303030] bg-[#151515] p-5 hover:border-[#555] transition"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <FileText
                            size={17}
                            className="text-gray-400 shrink-0"
                          />

                          <h3 className="font-semibold text-base truncate">
                            {record.article_title || "Untitled article"}
                          </h3>
                        </div>

                        {record.article_url && (
                          <a
                            href={record.article_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-gray-500 hover:text-white break-all inline-flex items-center gap-1"
                          >
                            {record.article_url}
                            <ExternalLink size={12} />
                          </a>
                        )}

                        <div className="flex flex-wrap gap-x-4 gap-y-2 mt-4 text-xs text-gray-400">
                          <span className="flex items-center gap-1">
                            <Calendar size={13} />
                            {formatDate(record.created_at)}
                          </span>

                          <span>
                            {record.total_claims ?? 0} claims
                          </span>

                          <span>
                            {record.total_evidence ?? 0} evidence items
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-4 text-xs">
                          <span className="text-white">
                            {record.supported_count ?? 0} supported
                          </span>

                          <span className="text-gray-600">·</span>

                          <span className="text-white">
                            {record.contradicted_count ?? 0} contradicted
                          </span>

                          <span className="text-gray-600">·</span>

                          <span className="text-gray-400">
                            {record.uncertain_count ?? 0} uncertain/conflicting
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-lg border border-[#404040] bg-[#202020] px-3 py-2 text-xs text-gray-300 capitalize">
                          {getPredictionLabel(record.prediction)}
                        </span>

                        <button
                          onClick={() => openDetails(record)}
                          className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-gray-200"
                        >
                          View
                        </button>

                        <button
                          onClick={() => deleteRecord(record.id)}
                          disabled={deleting}
                          className="rounded-lg border border-[#303030] p-2.5 text-gray-400 hover:bg-[#252525] hover:text-white disabled:opacity-50"
                          title="Delete record"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* DETAIL VIEW */}
        {selected && (
          <div className="space-y-6">

            {/* ARTICLE CARD */}
            <section className="rounded-2xl border border-[#303030] bg-[#151515] p-5 md:p-6">
              <div className="flex items-center gap-2 mb-4 text-gray-400">
                <FileText size={18} />
                <h2 className="text-sm font-semibold uppercase tracking-wider">
                  Article Information
                </h2>
              </div>

              <h3 className="text-xl font-semibold mb-3">
                {article.title ||
                  selected.article_title ||
                  "Untitled article"}
              </h3>

              {(article.url || selected.article_url) && (
                <a
                  href={article.url || selected.article_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-gray-400 hover:text-white break-all inline-flex items-center gap-2"
                >
                  {article.url || selected.article_url}
                  <ExternalLink size={14} />
                </a>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                <DetailStat
                  label="Total Claims"
                  value={claimResults.length || selected.total_claims || 0}
                />
                <DetailStat
                  label="Supported"
                  value={selected.supported_count ?? 0}
                />
                <DetailStat
                  label="Contradicted"
                  value={selected.contradicted_count ?? 0}
                />
                <DetailStat
                  label="Uncertain"
                  value={selected.uncertain_count ?? 0}
                />
              </div>
            </section>

            {/* ML PREDICTION */}
            <section className="rounded-2xl border border-[#303030] bg-[#151515] p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-3">
                Machine Learning Prediction
              </h2>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-gray-300">
                  Model prediction
                </span>

                <span className="rounded-lg border border-[#444] bg-[#202020] px-4 py-2 text-sm font-semibold capitalize">
                  {getPredictionLabel(
                    result.ml_prediction?.prediction || selected.prediction
                  )}
                </span>
              </div>

              {result.ml_prediction?.note && (
                <p className="text-xs text-gray-500 mt-3">
                  {result.ml_prediction.note}
                </p>
              )}
            </section>

            {/* CLAIM RESULTS */}
            <section>
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-semibold">
                  Claim-by-Claim Analysis
                </h2>

                <span className="text-xs text-gray-500">
                  {claimResults.length} claims
                </span>
              </div>

              {claimResults.length === 0 ? (
                <div className="rounded-xl border border-[#303030] bg-[#151515] p-6 text-center text-sm text-gray-400">
                  No claim-level results were saved for this analysis.
                </div>
              ) : (
                <div className="space-y-4">
                  {claimResults.map((item, index) => {
                    const verdict = getVerdict(item);
                    const evidenceItems = getEvidence(item);

                    return (
                      <div
                        key={item.id || index}
                        className="rounded-xl border border-[#303030] bg-[#151515] p-5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                          <span className="text-xs text-gray-500">
                            CLAIM {index + 1}
                          </span>

                          <span
                            className={`w-fit rounded-lg border px-3 py-1.5 text-xs font-medium ${getVerdictStyle(
                              verdict
                            )}`}
                          >
                            {verdict}
                          </span>
                        </div>

                        <p className="text-sm md:text-base leading-7 text-gray-200">
                          {item.claim || item.text || item.statement || "Claim text unavailable"}
                        </p>

                        {item.explanation && (
                          <div className="mt-4 border-t border-[#303030] pt-4">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                              Explanation
                            </h4>

                            <p className="text-sm leading-6 text-gray-400">
                              {item.explanation}
                            </p>
                          </div>
                        )}

                        {evidenceItems.length > 0 && (
                          <div className="mt-5 border-t border-[#303030] pt-4">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
                              Evidence and Sources
                            </h4>

                            <div className="space-y-3">
                              {evidenceItems.map((evidence, evidenceIndex) => {
                                const url =
                                  evidence.url ||
                                  evidence.link ||
                                  evidence.source_url;

                                return (
                                  <div
                                    key={evidence.id || evidenceIndex}
                                    className="rounded-lg border border-[#303030] bg-[#101010] p-4"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="min-w-0">
                                        <p className="text-sm font-medium text-gray-200">
                                          {evidence.title ||
                                            evidence.source ||
                                            `Evidence ${evidenceIndex + 1}`}
                                        </p>

                                        {evidence.snippet && (
                                          <p className="mt-2 text-xs leading-5 text-gray-400">
                                            {evidence.snippet}
                                          </p>
                                        )}

                                        {evidence.text && (
                                          <p className="mt-2 text-xs leading-5 text-gray-400">
                                            {evidence.text}
                                          </p>
                                        )}
                                      </div>

                                      {url && (
                                        <a
                                          href={url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="shrink-0 text-gray-400 hover:text-white"
                                          title="Open source"
                                        >
                                          <ExternalLink size={16} />
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {evidenceItems.length === 0 && (
                          <p className="mt-4 text-xs text-gray-500">
                            No evidence details are available for this claim.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* DELETE */}
            <div className="flex justify-end">
              <button
                onClick={() => deleteRecord(selected.id)}
                disabled={deleting}
                className="flex items-center gap-2 rounded-lg border border-[#404040] px-4 py-2.5 text-sm text-gray-300 hover:bg-[#202020] disabled:opacity-50"
              >
                <Trash2 size={16} />
                Delete this analysis
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ icon, label, value }) {
  return (
    <div className="rounded-xl border border-[#303030] bg-[#151515] p-5">
      <div className="flex items-center gap-3 text-gray-400 mb-3">
        {icon}
        <span className="text-sm">{label}</span>
      </div>

      <p className="text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

function DetailStat({ label, value }) {
  return (
    <div className="rounded-lg border border-[#303030] bg-[#101010] p-3">
      <p className="text-xs text-gray-500 mb-2">{label}</p>
      <p className="text-xl font-semibold text-white">{value}</p>
    </div>
  );
}

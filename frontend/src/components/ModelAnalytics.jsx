
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Brain,
  Target,
  Gauge,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const API = "http://127.0.0.1:8000";

const COLORS = ["#7545D8", "#D946A8", "#F59E0B", "#10B981"];

const normalizeMetrics = (raw) => {
  // Supports either { models: { SVM: {...} } }
  // or { SVM: {...} } or a direct model object.
  const models = raw?.models || raw?.model_metrics || raw;

  const findModel = (names) => {
    for (const name of names) {
      if (models?.[name]) return models[name];
    }
    return null;
  };

  const svm = findModel(["SVM", "svm", "LinearSVC", "linear_svc"]);
  const logistic = findModel([
    "Logistic Regression",
    "logistic_regression",
    "LogisticRegression",
    "logistic",
  ]);

  const convert = (model) => {
    if (!model) return null;

    const matrix =
      model.confusion_matrix ||
      model.confusionMatrix ||
      model.cm ||
      null;

    return {
      accuracy: Number(model.accuracy ?? model.accuracy_score ?? 0),
      precision: Number(model.precision ?? model.precision_score ?? 0),
      recall: Number(model.recall ?? model.recall_score ?? 0),
      f1: Number(model.f1 ?? model.f1_score ?? model.f1_score_weighted ?? 0),
      roc_auc: Number(model.roc_auc ?? model.auc ?? 0),
      confusion_matrix: matrix,
    };
  };

  return {
    svm: convert(svm),
    logistic: convert(logistic),
  };
};

const formatPercent = (value) => {
  const number = Number(value || 0);
  return `${(number <= 1 ? number * 100 : number).toFixed(2)}%`;
};

const StatCard = ({ title, value, subtitle, icon: Icon, color }) => (
  <div className="surface-card p-5">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <h3 className="mt-2 font-heading text-3xl font-bold">
          {value}
        </h3>
        <p className="mt-2 text-xs text-slate-400">{subtitle}</p>
      </div>

      <div className={`rounded-2xl bg-gradient-to-br ${color} p-3 text-white shadow-lg`}>
        <Icon size={22} />
      </div>
    </div>
  </div>
);

export default function ModelAnalytics() {
  const [metrics, setMetrics] = useState(null);
  const [selectedModel, setSelectedModel] = useState("svm");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMetrics = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API}/api/model/metrics`);

      if (!response.ok) {
        throw new Error("Unable to load model metrics.");
      }

      const data = await response.json();
      const normalized = normalizeMetrics(data);

      if (!normalized.svm && !normalized.logistic) {
        throw new Error(
          "The metrics response format was not recognized. Check metrics.json."
        );
      }

      setMetrics(normalized);

      setSelectedModel(
        normalized.svm ? "svm" : "logistic"
      );
    } catch (err) {
      setError(err.message || "Could not connect to the backend.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, []);

  const currentModel = metrics?.[selectedModel];

  const comparisonData = useMemo(() => {
    if (!metrics) return [];

    return [
      {
        metric: "Accuracy",
        svm: metrics.svm?.accuracy || 0,
        logistic: metrics.logistic?.accuracy || 0,
      },
      {
        metric: "Precision",
        svm: metrics.svm?.precision || 0,
        logistic: metrics.logistic?.precision || 0,
      },
      {
        metric: "Recall",
        svm: metrics.svm?.recall || 0,
        logistic: metrics.logistic?.recall || 0,
      },
      {
        metric: "F1 Score",
        svm: metrics.svm?.f1 || 0,
        logistic: metrics.logistic?.f1 || 0,
      },
    ];
  }, [metrics]);

  const confusionData = useMemo(() => {
    const matrix = currentModel?.confusion_matrix;

    if (!Array.isArray(matrix) || matrix.length < 2) return [];

    return [
      { name: "True Negative", value: Number(matrix[0]?.[0] || 0) },
      { name: "False Positive", value: Number(matrix[0]?.[1] || 0) },
      { name: "False Negative", value: Number(matrix[1]?.[0] || 0) },
      { name: "True Positive", value: Number(matrix[1]?.[1] || 0) },
    ];
  }, [currentModel]);

  if (loading) {
    return (
      <div className="surface-card flex min-h-72 items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />
          <p className="mt-4 text-sm text-slate-500">
            Loading model analytics...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="surface-card p-8 text-center">
        <AlertCircle className="mx-auto text-rose-500" size={35} />
        <h2 className="mt-4 font-heading text-xl font-bold">
          Unable to load analytics
        </h2>
        <p className="mt-2 text-sm text-slate-500">{error}</p>

        <button
          onClick={loadMetrics}
          className="gradient-button mt-5 px-5 py-3 text-sm"
        >
          <RefreshCw size={16} />
          Retry
        </button>
      </div>
    );
  }

  if (!currentModel) {
    return (
      <div className="surface-card p-8 text-center">
        No metrics are available for this model.
      </div>
    );
  }

  const stats = [
    {
      title: "Accuracy",
      value: formatPercent(currentModel.accuracy),
      subtitle: "Overall correct predictions",
      icon: Target,
      color: "from-violet-500 to-purple-600",
    },
    {
      title: "Precision",
      value: formatPercent(currentModel.precision),
      subtitle: "Correct positive predictions",
      icon: CheckCircle2,
      color: "from-fuchsia-500 to-pink-500",
    },
    {
      title: "Recall",
      value: formatPercent(currentModel.recall),
      subtitle: "Actual positives identified",
      icon: Activity,
      color: "from-orange-400 to-rose-500",
    },
    {
      title: "F1 Score",
      value: formatPercent(currentModel.f1),
      subtitle: "Balance of precision and recall",
      icon: Gauge,
      color: "from-emerald-500 to-teal-500",
    },
  ];

  return (
    <div className="space-y-8">

      {/* HEADER */}

      <section className="relative overflow-hidden rounded-[28px] border border-white/80 bg-gradient-to-br from-[#fff0e8] via-white to-[#f1e8ff] p-7 shadow-[0_18px_55px_rgba(83,47,122,0.08)] md:p-9">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-fuchsia-200/40 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/80 px-3 py-1.5 text-xs font-bold text-violet-700">
              <Brain size={14} />
              MACHINE LEARNING INSIGHTS
            </div>

            <h1 className="font-heading text-3xl font-bold md:text-4xl">
              Model <span className="gradient-text">Analytics</span>
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
              Evaluate and compare the performance of your trained
              machine learning models.
            </p>
          </div>

          <button
            onClick={loadMetrics}
            className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm font-semibold text-violet-700 shadow-sm hover:bg-violet-50"
          >
            <RefreshCw size={16} />
            Refresh metrics
          </button>
        </div>
      </section>

      {/* MODEL SELECTOR */}

      <section className="surface-card p-5">
        <p className="mb-3 text-sm font-semibold text-slate-500">
          Select model
        </p>

        <div className="flex flex-wrap gap-3">
          {[
            { id: "svm", label: "Support Vector Machine (SVM)" },
            { id: "logistic", label: "Logistic Regression" },
          ].map((model) => {
            const available = Boolean(metrics?.[model.id]);

            return (
              <button
                key={model.id}
                disabled={!available}
                onClick={() => setSelectedModel(model.id)}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  selectedModel === model.id
                    ? "border-violet-500 bg-violet-50 text-violet-700 shadow-sm"
                    : "border-[#eee5f4] bg-white text-slate-500 hover:border-violet-200"
                }`}
              >
                {model.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* METRIC CARDS */}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </section>

      {/* COMPARISON CHART */}

      <section className="surface-card p-6 md:p-8">
        <div className="mb-6">
          <h2 className="font-heading text-xl font-bold">
            Model performance comparison
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            SVM versus Logistic Regression across evaluation metrics.
          </p>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={comparisonData}
              margin={{ top: 10, right: 15, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#eee5f4"
              />

              <XAxis
                dataKey="metric"
                tick={{ fill: "#81778F", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                domain={[0, 1]}
                tickFormatter={(value) => `${(value * 100).toFixed(0)}%`}
                tick={{ fill: "#81778F", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                formatter={(value) => formatPercent(value)}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #eee5f4",
                }}
              />

              <Legend />

              <Bar
                dataKey="svm"
                name="SVM"
                fill="#7545D8"
                radius={[6, 6, 0, 0]}
              />

              <Bar
                dataKey="logistic"
                name="Logistic Regression"
                fill="#D946A8"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* CONFUSION MATRIX */}

      <section className="grid gap-6 xl:grid-cols-2">

        <div className="surface-card p-6 md:p-8">
          <h2 className="font-heading text-xl font-bold">
            Confusion matrix
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Prediction breakdown for {selectedModel === "svm" ? "SVM" : "Logistic Regression"}.
          </p>

          {Array.isArray(currentModel.confusion_matrix) ? (
            <div className="mt-6">
              <div className="mb-3 text-center text-xs font-semibold text-slate-500">
                Predicted label
              </div>

              <div className="grid grid-cols-[auto_1fr_1fr] gap-2">
                <div />

                <div className="text-center text-xs font-semibold text-slate-500">
                  Fake (0)
                </div>

                <div className="text-center text-xs font-semibold text-slate-500">
                  Real (1)
                </div>

                {[
                  {
                    label: "Fake (0)",
                    values: currentModel.confusion_matrix[0],
                  },
                  {
                    label: "Real (1)",
                    values: currentModel.confusion_matrix[1],
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="contents"
                  >
                    <div className="flex items-center text-xs font-semibold text-slate-500">
                      {row.label}
                    </div>

                    {row.values.map((value, index) => (
                      <div
                        key={index}
                        className={`flex min-h-24 items-center justify-center rounded-2xl text-2xl font-bold ${
                          index === (row.label === "Fake (0)" ? 0 : 1)
                            ? "bg-violet-100 text-violet-800"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {value}
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
                <span>Rows: Actual labels</span>
                <span>Columns: Predicted labels</span>
              </div>
            </div>
          ) : (
            <p className="mt-6 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
              Confusion matrix data is not available in the API response.
            </p>
          )}
        </div>

        {/* CONFUSION DISTRIBUTION */}

        <div className="surface-card p-6 md:p-8">
          <h2 className="font-heading text-xl font-bold">
            Prediction distribution
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Correct and incorrect predictions.
          </p>

          {confusionData.length > 0 ? (
            <>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={confusionData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={95}
                      paddingAngle={3}
                    >
                      {confusionData.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={COLORS[index]}
                        />
                      ))}
                    </Pie>

                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {confusionData.map((item, index) => (
                  <div
                    key={item.name}
                    className="rounded-xl bg-[#fffafd] p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: COLORS[index] }}
                      />
                      <span className="text-xs text-slate-500">
                        {item.name}
                      </span>
                    </div>

                    <p className="mt-1 font-heading text-xl font-bold">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-6 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
              Confusion matrix data is not available.
            </p>
          )}
        </div>
      </section>

      {/* MODEL SUMMARY */}

      <section className="surface-card p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <TrendingUp size={22} />
          </div>

          <div>
            <h3 className="font-heading font-bold">
              Model evaluation note
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              These metrics describe performance on the evaluation
              dataset used during training. They do not guarantee
              real-world fact-checking accuracy. The SVM classifier
              predicts text patterns; claim verification relies on
              external evidence and the NLI model.
            </p>
          </div>
        </div>
      </section>

    </div>
  );
}

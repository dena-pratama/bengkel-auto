"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Copy,
  History,
  KeyRound,
  Lightbulb,
  Package,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { EmptyState, panel } from "@/components/page-kit";
import { TOAST_MS } from "@/components/app-toaster";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatDateTime } from "@/lib/format";
import type { HealthScore, Indicator } from "@/lib/ai/weekly";
import type { AiCall, AiInsight, AiToken } from "@/lib/ai/read";
import { cn } from "@/lib/utils";
import { askAction, createTokenAction, generateWeeklyAction, revokeTokenAction } from "../actions";

export type AiViewProps = {
  health: { ok: boolean; data?: HealthScore; error?: string };
  insight: AiInsight | null;
  tokens: AiToken[];
  calls: AiCall[];
  askProviders: { providers: { id: string; label: string; model: string }[]; active: string };
  canManage: boolean;
  mcpUrl: string;
};

type TabKey = "overview" | "ask" | "settings";

const STATE_CONFIG: Record<
  Indicator["state"],
  { label: string; badge: string; dot: string; border: string }
> = {
  ok: {
    label: "Aman",
    badge: "bg-brand-green-soft text-brand-green",
    dot: "bg-brand-green",
    border: "border-l-brand-green",
  },
  warn: {
    label: "Waspada",
    badge: "bg-brand-sand-soft text-brand-sand",
    dot: "bg-brand-sand",
    border: "border-l-brand-sand",
  },
  bad: {
    label: "Bahaya",
    badge: "bg-brand-red-soft text-brand-red",
    dot: "bg-brand-red",
    border: "border-l-brand-red",
  },
  na: {
    label: "Belum ada data",
    badge: "bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
    border: "border-l-border",
  },
};

type IndicatorCategory = "finance" | "liquidity" | "inventory" | "operations";

const CATEGORY_INFO: Record<IndicatorCategory, { title: string; desc: string; icon: LucideIcon }> = {
  finance: {
    title: "Keuangan & Profitabilitas",
    desc: "Margin kotor, margin bersih, dan tren pertumbuhan omzet bisnis",
    icon: TrendingUp,
  },
  liquidity: {
    title: "Kas & Likuiditas",
    desc: "Ketahanan kas harian dan persentase piutang pelanggan",
    icon: Wallet,
  },
  inventory: {
    title: "Persediaan & Stok",
    desc: "Siklus perputaran barang dan risiko dead stock tanpa mutasi 90 hari",
    icon: Package,
  },
  operations: {
    title: "Pelanggan & Operasional",
    desc: "Retensi servis pelanggan serta kedisiplinan pencatatan kas dan opname",
    icon: Users,
  },
};

const INDICATOR_CATEGORIES: Record<string, IndicatorCategory> = {
  gross_margin: "finance",
  net_margin: "finance",
  revenue_growth: "finance",
  cash_runway: "liquidity",
  receivable_quality: "liquidity",
  inventory_turnover: "inventory",
  dead_stock: "inventory",
  retention: "operations",
  discipline: "operations",
};

const TOOL_NAMES: Record<string, string> = {
  get_health_score: "Skor Kesehatan Bisnis",
  get_business_summary: "Ringkasan Bisnis & Finansial",
  get_stock_alerts: "Peringatan Stok & Dead Stock",
  get_top_items: "Jasa & Part Terlaris",
  get_mechanic_performance: "Kinerja Mekanik & Servis",
  get_cash_position: "Posisi Kas & Ketahanan (Runway)",
  get_receivables_payables: "Piutang & Hutang Usaha",
  get_tax_summary: "Ringkasan Pajak (PPh & PPN)",
  get_service_due_customers: "Pengingat Servis Pelanggan",
  get_inventory_accuracy: "Akurasi Stok Opname",
  get_sales_trend: "Tren Penjualan",
};

const PROMPT_SUGGESTIONS = [
  "Apa saja 3 barang yang paling perlu di-restock minggu ini?",
  "Bagaimana tren omzet servis dibanding penjualan part bulan ini?",
  "Berapa hari ketahanan kas operasional kita saat ini?",
  "Siapa pelanggan yang sudah lewat 3 bulan belum servis berkala?",
  "Berapa nilai barang dead stock yang belum bergerak lebih dari 90 hari?",
];

function formatMetricValue(i: Indicator): string {
  if (i.value === null || i.value === undefined) return "Belum ada data";
  const num = Number(i.value);
  if (i.unit === "%") {
    return `${Number.isInteger(num) ? num : num.toFixed(1)}%`;
  }
  if (i.unit === "hari") {
    return `${Math.round(num)} hari`;
  }
  if (i.unit === "kali" || i.unit.includes("kali")) {
    return `${num} kali`;
  }
  return `${num} ${i.unit}`;
}

export function AiView({
  health,
  insight,
  tokens,
  calls,
  askProviders,
  canManage,
  mcpUrl,
}: AiViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [pendingWeekly, startWeekly] = useTransition();

  const hs = health.ok ? health.data : null;
  const score = hs?.score ?? null;

  const handleGenerateWeekly = () => {
    startWeekly(async () => {
      const res = await generateWeeklyAction();
      if (!res.ok) {
        toast.error(res.error, { duration: TOAST_MS.warning });
        return;
      }
      toast.success("Ringkasan mingguan berhasil diperbarui.", { duration: TOAST_MS.action });
      router.refresh();
    });
  };

  return (
    <div className="grid gap-6">
      {/* Top Bar: Navigasi Tab Sederhana & Aksi Utama */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <nav className="flex gap-1.5 overflow-x-auto rounded-xl border border-border bg-card p-1 [scrollbar-width:none]">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
              activeTab === "overview"
                ? "bg-brand-rail text-white"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Activity className="size-4" />
            Skor & Insight Bisnis
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ask")}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
              activeTab === "ask"
                ? "bg-brand-rail text-white"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Bot className="size-4" />
            Tanya AI
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                activeTab === "settings"
                  ? "bg-brand-rail text-white"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Radio className="size-4" />
              Integrasi & Log
            </button>
          )}
        </nav>

        {canManage && (
          <Button
            variant="outline"
            disabled={pendingWeekly}
            onClick={handleGenerateWeekly}
            className="h-9 gap-1.5 text-xs font-medium"
          >
            <RefreshCw className={cn("size-3.5", pendingWeekly && "animate-spin")} />
            {pendingWeekly ? "Menganalisis data..." : "Perbarui ringkasan mingguan"}
          </Button>
        )}
      </div>

      {/* Tab 1: Skor Kesehatan & Indikator Lengkap */}
      {activeTab === "overview" && (
        <div className="grid gap-6">
          {/* Card Hero: Skor Kesehatan Bisnis & Ringkasan Cepat */}
          <section className={cn(panel, "relative overflow-hidden p-5 sm:p-6")}>
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="grid gap-1.5">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-brand-blue-soft text-brand-blue-fg">
                    <Sparkles className="size-4" />
                  </span>
                  <h2 className="text-lg font-bold">Skor Kesehatan Bisnis</h2>
                </div>
                <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                  Evaluasi otomatis dari 9 variabel kunci: margin profitabilitas, ketahanan kas, perputaran persediaan, kualitas piutang, dan kedisiplinan operasional.
                </p>
              </div>

              {/* Angka Skor Utama */}
              <div className="flex items-center gap-4 rounded-2xl border border-border/80 bg-muted/40 px-5 py-3.5">
                <div className="text-right">
                  <span className="block text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Skor Bengkel
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {score !== null && score >= 75
                      ? "Kondisi Prima"
                      : score !== null && score >= 50
                        ? "Cukup Baik"
                        : score !== null
                          ? "Perlu Perhatian"
                          : "Belum Terhitung"}
                  </span>
                </div>
                <div className="flex items-baseline gap-1 border-l border-border pl-4">
                  <span
                    className={cn(
                      "text-4xl font-extrabold tabular-nums tracking-tight",
                      score !== null && score >= 75
                        ? "text-brand-green"
                        : score !== null && score >= 50
                          ? "text-brand-sand"
                          : "text-brand-red",
                    )}
                  >
                    {score ?? "-"}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">/ 100</span>
                </div>
              </div>
            </div>

            {/* Chips Ringkasan Status Indikator */}
            {hs?.summary && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-green-soft px-3 py-1 text-xs font-semibold text-brand-green">
                  <span className="size-2 rounded-full bg-brand-green" />
                  {hs.summary.ok} Indikator Aman
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-sand-soft px-3 py-1 text-xs font-semibold text-brand-sand">
                  <span className="size-2 rounded-full bg-brand-sand" />
                  {hs.summary.warn} Perlu Perhatian
                </span>
                {hs.summary.bad > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-red-soft px-3 py-1 text-xs font-semibold text-brand-red">
                    <span className="size-2 rounded-full bg-brand-red" />
                    {hs.summary.bad} Kondisi Kritis
                  </span>
                )}
                {hs.summary.no_data > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                    <span className="size-2 rounded-full bg-muted-foreground" />
                    {hs.summary.no_data} Belum Ada Data
                  </span>
                )}
              </div>
            )}
          </section>

          {/* 9 Indikator & Variabel Bisnis Terstruktur per Pilar */}
          <section className="grid gap-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold">Indikator & Variabel Kinerja</h3>
                <p className="text-xs text-muted-foreground">
                  Rincian variabel nyata, target ambang batas aman, dan catatan perhitungan dari database.
                </p>
              </div>
            </div>

            {!hs ? (
              <div className="rounded-xl border border-destructive/30 bg-brand-red-soft p-4 text-sm text-destructive">
                <AlertCircle className="mb-1 size-5" />
                {health.ok ? "Sedang memuat data indikator..." : health.error}
              </div>
            ) : (
              <div className="grid gap-6">
                {(["finance", "liquidity", "inventory", "operations"] as IndicatorCategory[]).map(
                  (cat) => {
                    const info = CATEGORY_INFO[cat];
                    const CatIcon = info.icon;
                    const catIndicators = hs.indicators.filter(
                      (i) => (INDICATOR_CATEGORIES[i.key] ?? "operations") === cat,
                    );
                    if (catIndicators.length === 0) return null;

                    return (
                      <div key={cat} className="grid gap-3">
                        <div className="flex items-center gap-2">
                          <CatIcon className="size-4 text-brand-blue-fg" />
                          <h4 className="text-sm font-semibold">{info.title}</h4>
                          <span className="text-2xs text-muted-foreground">({info.desc})</span>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {catIndicators.map((i) => {
                            const cfg = STATE_CONFIG[i.state];
                            const formattedValue = formatMetricValue(i);

                            return (
                              <div
                                key={i.key}
                                className={cn(
                                  panel,
                                  "flex flex-col justify-between border-l-4 p-4 transition-all hover:border-brand-blue/60",
                                  cfg.border,
                                )}
                              >
                                <div>
                                  {/* Header Indikator & Status */}
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-sm font-semibold">{i.label}</p>
                                    <span
                                      className={cn(
                                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-semibold whitespace-nowrap",
                                        cfg.badge,
                                      )}
                                    >
                                      <span className={cn("size-1.5 rounded-full", cfg.dot)} />
                                      {cfg.label}
                                    </span>
                                  </div>

                                  {/* Nilai Variabel Utama */}
                                  <div className="mt-2.5">
                                    <span className="block text-2xs font-medium uppercase tracking-wider text-muted-foreground">
                                      Nilai Saat Ini
                                    </span>
                                    <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                                      {formattedValue}
                                    </span>
                                  </div>
                                </div>

                                {/* Batas Target & Penjelasan Nyata */}
                                <div className="mt-3.5 border-t border-border pt-2.5 text-xs">
                                  <div className="text-2xs font-medium text-muted-foreground">
                                    <span className="font-semibold text-foreground">Batas Aman: </span>
                                    {i.rule}
                                  </div>
                                  <p className="mt-1 text-xs text-muted-foreground">{i.note}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  },
                )}
              </div>
            )}
          </section>

          {/* Ringkasan & Insight Mingguan */}
          <section className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold">Insight & Rekomendasi Mingguan</h3>
                <p className="text-xs text-muted-foreground">
                  {insight
                    ? `Hasil analisis periode ${formatDate(insight.payload.period.from)} s/d ${formatDate(insight.payload.period.to)}`
                    : "Belum ada ringkasan yang dibuat minggu ini"}
                </p>
              </div>
            </div>

            {!insight ? (
              <EmptyState
                icon={Bot}
                text="Klik tombol 'Perbarui ringkasan mingguan' di atas untuk meminta AI menganalisis data operasional dan keuangan minggu ini."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {/* 1. Yang Membaik */}
                <div className="grid content-start gap-2.5 rounded-xl border border-brand-green/30 bg-brand-green-soft/20 p-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="size-4.5 text-brand-green" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-brand-green">
                      Peningkatan Positif
                    </h4>
                  </div>
                  {insight.payload.improving.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Belum ada peningkatan signifikan minggu ini.</p>
                  ) : (
                    <ul className="grid gap-2">
                      {insight.payload.improving.map((t, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg bg-card/70 p-2.5 text-xs leading-relaxed text-foreground shadow-2xs"
                        >
                          {t}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* 2. Perlu Perhatian */}
                <div className="grid content-start gap-2.5 rounded-xl border border-brand-sand/30 bg-brand-sand-soft/20 p-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="size-4.5 text-brand-sand" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-brand-sand">
                      Perlu Perhatian & Risiko
                    </h4>
                  </div>
                  {insight.payload.attention.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Tidak ada peringatan kritis minggu ini.</p>
                  ) : (
                    <ul className="grid gap-2">
                      {insight.payload.attention.map((t, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg bg-card/70 p-2.5 text-xs leading-relaxed text-foreground shadow-2xs"
                        >
                          {t}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* 3. Saran Tindakan */}
                <div className="grid content-start gap-2.5 rounded-xl border border-brand-blue/30 bg-brand-blue-soft/20 p-4">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="size-4.5 text-brand-blue-fg" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-brand-blue-fg">
                      Rekomendasi Aksi Minggu Depan
                    </h4>
                  </div>
                  {insight.payload.suggestions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Tidak ada saran khusus minggu ini.</p>
                  ) : (
                    <ul className="grid gap-2">
                      {insight.payload.suggestions.map((t, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg bg-card/70 p-2.5 text-xs leading-relaxed text-foreground shadow-2xs"
                        >
                          {t}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* 4. Pengingat */}
                <div className="grid content-start gap-2.5 rounded-xl border border-border bg-muted/40 p-4">
                  <div className="flex items-center gap-2">
                    <Clock className="size-4.5 text-muted-foreground" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Pengingat & Agenda Penting
                    </h4>
                  </div>
                  {insight.payload.reminders.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Tidak ada pengingat jatuh tempo saat ini.</p>
                  ) : (
                    <ul className="grid gap-2">
                      {insight.payload.reminders.map((t, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg bg-card/70 p-2.5 text-xs leading-relaxed text-foreground shadow-2xs"
                        >
                          {t}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 2: Tanya AI Bisnis */}
      {activeTab === "ask" && (
        <section className={cn(panel, "grid gap-5 p-5 sm:p-6")}>
          <div className="border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <Bot className="size-5 text-brand-blue-fg" />
              <h2 className="text-lg font-bold">Konsultasi AI Bisnis</h2>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Tanyakan apa saja seputar tren penjualan, kesehatan kas, stok menipis, atau produktivitas staf bengkel Anda.
            </p>
          </div>

          <AskSection
            providers={askProviders.providers}
            activeProvider={askProviders.active}
          />
        </section>
      )}

      {/* Tab 3: Integrasi Claude MCP & Log Pemanggilan */}
      {activeTab === "settings" && canManage && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          {/* Card 1: Token Manager MCP */}
          <section className={cn(panel, "grid content-start gap-4 p-5")}>
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Radio className="size-5 text-brand-blue-fg" />
              <div>
                <h2 className="text-base font-bold">Koneksi Claude Desktop (MCP)</h2>
                <p className="text-xs text-muted-foreground">
                  Hubungkan AI eksternal seperti Claude Desktop untuk membaca data bengkel secara aman.
                </p>
              </div>
            </div>

            <SimplifiedTokenManager tokens={tokens} mcpUrl={mcpUrl} />
          </section>

          {/* Card 2: Riwayat Panggilan Tool AI */}
          <section className={cn(panel, "grid content-start gap-4 p-5")}>
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <History className="size-5 text-muted-foreground" />
              <div>
                <h2 className="text-base font-bold">Riwayat Panggilan AI</h2>
                <p className="text-xs text-muted-foreground">Log 25 panggilan fungsi analitik terakhir</p>
              </div>
            </div>

            {calls.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Belum ada panggilan AI tercatat.</p>
            ) : (
              <ul className="divide-y divide-border">
                {calls.map((c) => {
                  const friendlyName = TOOL_NAMES[c.tool] ?? c.tool;
                  return (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{friendlyName}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDateTime(c.created_at)} · {c.employee_name ?? "Sistem"} ·{" "}
                          <span className="font-medium text-foreground">
                            {c.source === "mcp" ? "Claude MCP" : "Aplikasi"}
                          </span>
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-2xs font-medium",
                          c.ok ? "bg-muted text-foreground" : "bg-brand-red-soft text-brand-red",
                        )}
                      >
                        {c.ok ? `${c.duration_ms ?? 0} ms` : "Gagal"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function AskSection({
  providers,
  activeProvider,
}: {
  providers: { id: string; label: string; model: string }[];
  activeProvider: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [provider, setProvider] = useState(activeProvider || (providers[0]?.id ?? ""));
  const [answer, setAnswer] = useState<{ text: string; tools: string[]; label: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const enabled = providers.length > 0;

  const handleSubmit = (textToSubmit?: string) => {
    const questionText = textToSubmit || q;
    if (questionText.trim().length < 5) return;

    start(async () => {
      setError("");
      const r = await askAction(questionText, provider);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setAnswer({
        text: r.data.answer,
        tools: r.data.tools,
        label: `${r.data.provider} · ${r.data.model}`,
      });
      router.refresh();
    });
  };

  const handleChipClick = (suggestion: string) => {
    setQ(suggestion);
  };

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(() => toast.success("Jawaban disalin ke clipboard.", { duration: TOAST_MS.quick }));

  return (
    <div className="grid gap-4">
      {/* Saran Pertanyaan Cepat */}
      <div className="grid gap-2">
        <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
          Saran Pertanyaan Cepat:
        </span>
        <div className="flex flex-wrap gap-2">
          {PROMPT_SUGGESTIONS.map((suggestion, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleChipClick(suggestion)}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-brand-blue hover:text-foreground"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      {/* Input Textarea */}
      <div className="grid gap-2">
        <Textarea
          value={q}
          onChange={(e) => setQ(e.target.value)}
          rows={3}
          maxLength={500}
          disabled={!enabled || pending}
          placeholder="Tanyakan kondisi bisnis bengkel Anda di sini..."
          className="resize-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {enabled && providers.length > 1 && (
              <select
                aria-label="Pilih model AI"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                disabled={pending}
                className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            )}
            <span className="text-2xs text-muted-foreground">{q.length}/500 karakter</span>
          </div>

          <Button
            onClick={() => handleSubmit()}
            disabled={!enabled || pending || q.trim().length < 5}
            className="h-9 gap-1.5 px-4 text-xs font-semibold"
          >
            <Send className="size-3.5" />
            {pending ? "AI sedang menganalisis..." : "Tanya AI"}
          </Button>
        </div>

        {!enabled && (
          <p className="rounded-xl border border-brand-sand/30 bg-brand-sand-soft p-3 text-xs text-brand-sand">
            Fitur Tanya AI memerlukan konfigurasi kunci API (Anthropic, Gemini, OpenAI, atau OpenRouter) di server.
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-brand-red-soft p-3 text-xs text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tampilan Jawaban AI */}
      {answer && (
        <div className="grid gap-3 rounded-2xl border border-border bg-muted/40 p-4.5">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
            <span className="text-xs font-semibold text-foreground">Jawaban Analisis:</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copy(answer.text)}
              className="h-7 gap-1 px-2 text-2xs text-muted-foreground"
            >
              <Copy className="size-3" /> Salin
            </Button>
          </div>

          <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
            {answer.text}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-2xs text-muted-foreground">
            <span>Model: {answer.label}</span>
            {answer.tools.length > 0 && (
              <span>
                Sumber:{" "}
                {[...new Set(answer.tools.map((t) => TOOL_NAMES[t] ?? t))].join(", ")}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SimplifiedTokenManager({
  tokens,
  mcpUrl,
}: {
  tokens: AiToken[];
  mcpUrl: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const copy = (text: string, msg = "Disalin ke clipboard.") =>
    navigator.clipboard.writeText(text).then(() => toast.success(msg, { duration: TOAST_MS.quick }));

  return (
    <div className="grid gap-4">
      {/* Langkah 1: Salin URL */}
      <div className="grid gap-1.5">
        <span className="text-xs font-semibold">1. Alamat Server MCP:</span>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-lg border border-border bg-muted px-3 py-2 font-mono text-xs">
            {mcpUrl}
          </code>
          <Button variant="outline" size="sm" onClick={() => copy(mcpUrl, "Alamat MCP disalin.")}>
            <Copy className="size-3.5" /> Salin
          </Button>
        </div>
      </div>

      {/* Langkah 2: Buat Token Baru */}
      <div className="grid gap-1.5">
        <span className="text-xs font-semibold">2. Buat Token Akses:</span>
        <div className="flex flex-wrap gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama token (mis. Claude Desktop)"
            maxLength={60}
            className="h-9 min-w-0 flex-1 text-xs"
          />
          <Button
            size="sm"
            disabled={pending || name.trim().length < 2}
            onClick={() =>
              start(async () => {
                setError("");
                const r = await createTokenAction(name);
                if (!r.ok) {
                  setError(r.error);
                  return;
                }
                setFresh(r.data.token);
                setName("");
                router.refresh();
              })
            }
            className="h-9 gap-1 text-xs"
          >
            <KeyRound className="size-3.5" /> Buat Token
          </Button>
        </div>
      </div>

      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}

      {/* Banner Token Baru */}
      {fresh && (
        <div className="grid gap-2 rounded-xl border border-brand-blue/40 bg-brand-blue-soft p-3.5 text-xs">
          <p className="font-semibold text-brand-blue-fg">
            Token berhasil dibuat. Salin sekarang karena tidak akan ditampilkan lagi:
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-card p-2 font-mono text-xs">
              {fresh}
            </code>
            <Button size="sm" onClick={() => copy(fresh, "Token disalin.")}>
              <Copy className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Daftar Token Aktif */}
      <div className="grid gap-2 border-t border-border pt-3">
        <span className="text-xs font-semibold">Daftar Token Terdaftar:</span>
        {tokens.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada token yang dibuat.</p>
        ) : (
          <ul className="divide-y divide-border">
            {tokens.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold">{t.name}</p>
                  <p className="text-2xs text-muted-foreground">
                    Prefix: <span className="font-mono">{t.token_prefix}...</span> · Dibuat:{" "}
                    {new Date(t.created_at).toLocaleDateString("id-ID")}
                    {t.last_used_at ? ` · Terakhir dipakai: ${new Date(t.last_used_at).toLocaleDateString("id-ID")}` : " · Belum dipakai"}
                  </p>
                </div>
                {t.revoked_at ? (
                  <span className="rounded-full bg-brand-red-soft px-2 py-0.5 text-2xs font-semibold text-brand-red">
                    Dicabut
                  </span>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const r = await revokeTokenAction(t.id);
                        if (!r.ok) {
                          toast.error(r.error, { duration: TOAST_MS.warning });
                          return;
                        }
                        toast.success("Token berhasil dicabut.", { duration: TOAST_MS.action });
                        router.refresh();
                      })
                    }
                    className="h-7 text-2xs text-destructive hover:bg-destructive/10"
                  >
                    Cabut
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AppShell, RailView, TopbarView } from "@/components/app-shell";
import { PageHeader } from "@/components/page-kit";
import type { UserContext } from "@/lib/auth";
import type { HealthScore } from "@/lib/ai/weekly";
import type { AiCall, AiInsight, AiToken } from "@/lib/ai/read";
import { AiView } from "@/app/(app)/ai/_components/ai-view";

const PREVIEW_CTX: UserContext = {
  employee: { id: "preview", code: "EMP-PREVIEW", full_name: "Tama AI", position: "Business Analyst", status: "active", photo_url: null },
  branch: { id: "preview", code: "PST", name: "Bengkel Pusat" },
  is_superuser: true,
  roles: [{ code: "admin", name: "Owner" }],
  permissions: [],
};

const SAMPLE_HEALTH: HealthScore = {
  score: 78,
  computed_on: "2026-11-04T12:00:00Z",
  summary: { ok: 6, warn: 2, bad: 1, no_data: 0 },
  indicators: [
    {
      key: "gross_margin",
      label: "Margin laba kotor",
      value: 38.5,
      unit: "%",
      rule: "Turun lebih dari 5 poin dari rata-rata 3 bulan",
      note: "Bulan ini 38.5%, rata-rata 3 bulan sebelumnya 40.2%",
      state: "ok",
      score: 100,
    },
    {
      key: "net_margin",
      label: "Margin laba bersih",
      value: 14.2,
      unit: "%",
      rule: "Negatif 2 bulan berturut-turut",
      note: "Bulan lalu 14.2%, 2 bulan lalu 12.8%",
      state: "ok",
      score: 100,
    },
    {
      key: "cash_runway",
      label: "Ketahanan kas",
      value: 72,
      unit: "hari",
      rule: "Kurang dari 30 hari biaya operasional",
      note: "Saldo kas dan bank Rp150.000.000, biaya rata-rata Rp2.100.000 per hari",
      state: "ok",
      score: 100,
    },
    {
      key: "inventory_turnover",
      label: "Perputaran stok",
      value: 45,
      unit: "hari",
      rule: "Lebih dari 90 hari",
      note: "Nilai persediaan Rp80.000.000, HPP rata-rata Rp1.800.000 per hari",
      state: "ok",
      score: 100,
    },
    {
      key: "dead_stock",
      label: "Dead stock (>90 hari)",
      value: 4.0,
      unit: "%",
      rule: "Lebih dari 15% nilai persediaan",
      note: "Barang tanpa mutasi 90 hari bernilai Rp3.200.000 dari total Rp80.000.000",
      state: "ok",
      score: 100,
    },
    {
      key: "receivable_quality",
      label: "Kualitas piutang",
      value: 12.5,
      unit: "%",
      rule: "Piutang lebih dari 60 hari melebihi 20%",
      note: "Piutang Rp12.000.000, lebih dari 60 hari Rp1.500.000",
      state: "warn",
      score: 60,
    },
    {
      key: "revenue_growth",
      label: "Pertumbuhan omzet",
      value: 8.4,
      unit: "%",
      rule: "Turun 3 bulan berturut-turut",
      note: "Naik 8.4% dibanding bulan lalu",
      state: "ok",
      score: 100,
    },
    {
      key: "retention",
      label: "Retensi pelanggan",
      value: 64.0,
      unit: "%",
      rule: "Pelanggan yang kembali dalam 6 bulan di bawah 40%",
      note: "64 dari 100 pelanggan 6-12 bulan lalu kembali servis",
      state: "ok",
      score: 100,
    },
    {
      key: "discipline",
      label: "Kedisiplinan operasional",
      value: 4,
      unit: "kali selisih kas",
      rule: "Selisih kas lebih dari 3 kali sebulan",
      note: "4 shift berselisih dalam 30 hari; akurasi opname 90 hari 96.5%",
      state: "bad",
      score: 20,
    },
  ],
};

const SAMPLE_INSIGHT: AiInsight = {
  id: "ins-1",
  score: 78,
  created_at: "2026-11-04T12:00:00Z",
  payload: {
    generated_on: "2026-11-04",
    score: 78,
    period: { from: "2026-10-28", to: "2026-11-04" },
    improving: [
      "Pendapatan jasa servis berkala naik 14% didorong paket ganti oli rutin.",
      "Margin laba kotor terjaga stabil di 38.5% sejalan dengan target efisiensi.",
      "Waktu tunggu antrean work order turun dari 45 menit menjadi 28 menit.",
    ],
    attention: [
      "Stok oli Shell Helix HX6 menipis tersisa 3 galon di bawah batas pemesanan ulang.",
      "Terdapat 4 kali selisih kas shift kasir dalam 30 hari terakhir yang memerlukan supervisi.",
      "Piutang pelanggan PT Trans Mandiri senilai Rp 4.500.000 mendekati jatuh tempo 7 hari lagi.",
    ],
    suggestions: [
      "Buat Purchase Order oli dan filter ke distributor utama sebelum hari Kamis.",
      "Kirimkan pesan pengingat pembayaran ke 3 pelanggan dengan piutang mendekati jatuh tempo.",
      "Buat promo paket servis berkala untuk 12 pelanggan yang belum servis lebih dari 3 bulan.",
    ],
    reminders: [
      "Jadwal stok opname bulanan rak oli dan sparepart fast-moving pada Sabtu 8 Nov 2026.",
      "Batas pembayaran PPN masa Oktober jatuh tempo tanggal 15 bulan ini.",
    ],
  },
};

const SAMPLE_TOKENS: AiToken[] = [
  {
    id: "tok-1",
    name: "Claude Desktop Mac",
    token_prefix: "abk_9f82a1",
    created_at: "2026-11-01T08:00:00Z",
    last_used_at: "2026-11-04T10:15:00Z",
    revoked_at: null,
  },
];

const SAMPLE_CALLS: AiCall[] = [
  {
    id: "c-1",
    tool: "get_health_score",
    params: {},
    source: "mcp",
    ok: true,
    error: null,
    duration_ms: 120,
    created_at: "2026-11-04T10:15:00Z",
    employee_name: "Budi Santoso",
  },
  {
    id: "c-2",
    tool: "get_stock_alerts",
    params: {},
    source: "mcp",
    ok: true,
    error: null,
    duration_ms: 85,
    created_at: "2026-11-04T09:30:00Z",
    employee_name: "Budi Santoso",
  },
  {
    id: "c-3",
    tool: "get_mechanic_performance",
    params: { from: "2026-10-01", to: "2026-10-31" },
    source: "app",
    ok: true,
    error: null,
    duration_ms: 210,
    created_at: "2026-11-03T16:45:00Z",
    employee_name: "Budi Santoso",
  },
];

export default function AiPreviewPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Memuat pratinjau AI Analyst...</div>}>
      <Preview />
    </Suspense>
  );
}

async function Preview() {
  await connection();
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <AppShell rail={<RailView ctx={PREVIEW_CTX} />} topbar={<TopbarView ctx={PREVIEW_CTX} />}>
      <div className="mx-auto grid w-full max-w-[1440px] gap-5">
        <PageHeader
          title="AI Business Analyst"
          description="Analisis performa, kesehatan finansial, dan rekomendasi strategis otomatis dari data bengkel."
        />

        <AiView
          health={{ ok: true, data: SAMPLE_HEALTH }}
          insight={SAMPLE_INSIGHT}
          tokens={SAMPLE_TOKENS}
          calls={SAMPLE_CALLS}
          askProviders={{
            providers: [{ id: "anthropic", label: "Anthropic (Claude 3.5 Sonnet)", model: "claude-sonnet-5-5" }],
            active: "anthropic",
          }}
          canManage={true}
          mcpUrl="https://bengkel.automobi.id/api/v1/mcp"
        />
      </div>
    </AppShell>
  );
}

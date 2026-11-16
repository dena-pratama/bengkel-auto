import { Suspense } from "react";
import { headers } from "next/headers";
import { NoAccess, PageHeader, Skeleton } from "@/components/page-kit";
import { configuredProviders } from "@/lib/ai/providers";
import { listAiCalls, listAiTokens, latestAiInsight } from "@/lib/ai/read";
import { runToolAsUser } from "@/lib/ai/run";
import type { HealthScore } from "@/lib/ai/weekly";
import { can, requireUser } from "@/lib/auth";
import { AiView } from "./_components/ai-view";

export default function AiPage() {
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-5">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const ctx = await requireUser();
  if (!can(ctx, "ai_analyst", "view", false)) return <NoAccess />;
  const canManage = can(ctx, "ai_analyst", "create", false);
  const askProviders = canManage ? await configuredProviders() : { providers: [], active: "" };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  const [health, insight, tokens, calls] = await Promise.all([
    runToolAsUser("get_health_score"),
    latestAiInsight(),
    canManage ? listAiTokens() : Promise.resolve([]),
    canManage ? listAiCalls(25) : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title="AI Business Analyst"
        description="Analisis performa, kesehatan finansial, dan rekomendasi strategis otomatis dari data bengkel."
      />

      <AiView
        health={health as { ok: boolean; data?: HealthScore; error?: string }}
        insight={insight}
        tokens={tokens}
        calls={calls}
        askProviders={askProviders}
        canManage={canManage}
        mcpUrl={`${proto}://${host}/api/v1/mcp`}
      />
    </>
  );
}

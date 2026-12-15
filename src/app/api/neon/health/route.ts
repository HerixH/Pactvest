import { helloFunctionUrl } from "@/lib/neon-functions";
import { prisma, prismaReady } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prismaReady;
    const [versionRows, pacts] = await Promise.all([
      prisma.$queryRaw<{ version: string }[]>`SELECT version()`,
      prisma.pactRecord.count(),
    ]);

    const functionUrl = helloFunctionUrl();
    let functions: { ok: boolean; status?: number; body?: unknown; error?: string } = { ok: false };
    if (functionUrl) {
      try {
        const response = await fetch(functionUrl, { cache: "no-store" });
        const body = await response.json().catch(() => null);
        functions = { ok: response.ok, status: response.status, body };
      } catch (error) {
        functions = { ok: false, error: error instanceof Error ? error.message : "Function call failed" };
      }
    } else {
      functions = { ok: false, error: "NEON_HELLO_FUNCTION_URL or branch/suffix env missing" };
    }

    return Response.json({
      ok: true,
      postgres: {
        ok: true,
        version: versionRows[0]?.version ?? null,
        pacts,
        branch: process.env.NEON_BRANCH ?? null,
      },
      functions,
      realtime: {
        urlConfigured: Boolean(process.env.NEON_REALTIME_URL || process.env.NEXT_PUBLIC_NEON_REALTIME_URL),
        secretConfigured: Boolean(process.env.NEON_REALTIME_SECRET),
      },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        postgres: {
          ok: false,
          error: error instanceof Error ? error.message : "Database unreachable",
        },
      },
      { status: 503 },
    );
  }
}

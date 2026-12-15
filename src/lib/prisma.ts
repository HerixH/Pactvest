import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaUrl?: string;
  prismaWarm?: Promise<void>;
};

function databaseUrl() {
  const configured = process.env.DATABASE_URL?.trim() || "";
  if (!configured) {
    throw new Error("DATABASE_URL is not set. Run neon deploy or neon env pull.");
  }
  if (/ep-xxx|USER:PASSWORD@|file:/i.test(configured)) {
    throw new Error("DATABASE_URL must be a Neon Postgres connection string.");
  }

  const parsed = new URL(configured);
  // channel_binding=require breaks some Neon pooler + Prisma paths on Windows.
  parsed.searchParams.delete("channel_binding");
  if (!parsed.searchParams.has("connect_timeout")) parsed.searchParams.set("connect_timeout", "30");
  if (!parsed.searchParams.has("sslmode")) parsed.searchParams.set("sslmode", "require");
  if (parsed.hostname.includes("-pooler.")) {
    if (!parsed.searchParams.has("pgbouncer")) parsed.searchParams.set("pgbouncer", "true");
    // Next.js serves concurrent routes; limit=1 makes parallel queries time out the pool.
    const configuredLimit = Number(parsed.searchParams.get("connection_limit") || "0");
    parsed.searchParams.set("connection_limit", String(configuredLimit >= 5 ? configuredLimit : 5));
    parsed.searchParams.set("pool_timeout", parsed.searchParams.get("pool_timeout") || "20");
  }
  return parsed.toString();
}

async function warmPrisma(client: PrismaClient) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      await client.$connect();
      await client.$queryRawUnsafe("SELECT 1");
      return;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const unreachable = /Can't reach database server|P1001|ECONNREFUSED|ETIMEDOUT|Connection refused/i.test(message);
      if (!unreachable || attempt === 4) break;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  throw lastError;
}

const url = databaseUrl();
process.env.DATABASE_URL = url;

if (globalForPrisma.prisma && globalForPrisma.prismaUrl !== url) {
  void globalForPrisma.prisma.$disconnect();
  globalForPrisma.prisma = undefined;
  globalForPrisma.prismaWarm = undefined;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: url,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaUrl = url;
}

if (!globalForPrisma.prismaWarm) {
  globalForPrisma.prismaWarm = warmPrisma(prisma).catch((error) => {
    console.error("[prisma] Neon wake/connect failed:", error instanceof Error ? error.message : error);
  });
}

export const prismaReady = globalForPrisma.prismaWarm;

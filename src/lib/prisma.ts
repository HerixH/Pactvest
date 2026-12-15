import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaUrl?: string;
};

function databaseUrl() {
  const configured = process.env.DATABASE_URL?.trim() || "";
  if (!configured) {
    throw new Error("DATABASE_URL is not set. Run neon deploy or neon env pull.");
  }
  if (/ep-xxx|USER:PASSWORD@|file:/i.test(configured)) {
    throw new Error("DATABASE_URL must be a Neon Postgres connection string.");
  }
  return configured;
}

const url = databaseUrl();
process.env.DATABASE_URL = url;

if (globalForPrisma.prisma && globalForPrisma.prismaUrl !== url) {
  void globalForPrisma.prisma.$disconnect();
  globalForPrisma.prisma = undefined;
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

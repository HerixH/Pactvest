const fs = require("fs");
const path = require("path");

for (const file of [".env", ".env.local"]) {
  const full = path.join(process.cwd(), file);
  if (!fs.existsSync(full)) continue;
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

const url = process.env.DATABASE_URL || "";
console.log("DATABASE_URL_KIND", url.startsWith("file:") ? "sqlite" : url.includes("postgres") ? "postgres" : "other");
console.log("HAS_UNPOOLED", Boolean(process.env.DATABASE_URL_UNPOOLED));
console.log("ENV_LOCAL_HAS_DATABASE_URL", fs.existsSync(".env.local") && /DATABASE_URL=/.test(fs.readFileSync(".env.local", "utf8")));

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  try {
    const rows = await prisma.$queryRawUnsafe(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
    );
    console.log("TABLES", rows.map((r) => r.table_name).join(", ") || "(none)");
    const payments = await prisma.paymentRecord.count();
    console.log("PAYMENT_COUNT", payments);
  } catch (error) {
    console.error("QUERY_ERROR", error.message.split("\n")[0]);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();

const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

for (const file of [".env.local", ".env"]) {
  const full = path.join(process.cwd(), file);
  if (!fs.existsSync(full)) continue;
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

function helloUrl() {
  const configured = process.env.NEON_HELLO_FUNCTION_URL?.trim();
  if (configured) return configured;
  const branchId = process.env.NEON_BRANCH_ID?.trim();
  const suffix = process.env.NEON_FUNCTION_HOST_SUFFIX?.trim();
  if (!branchId || !suffix) return null;
  return suffix.startsWith(".")
    ? `https://${branchId}-hello${suffix}/`
    : `https://${branchId}-hello.${suffix}/`;
}

async function main() {
  const base = process.env.APP_ORIGIN || "http://localhost:3001";
  const prisma = new PrismaClient();

  const versionRows = await prisma.$queryRawUnsafe("SELECT version() AS version");
  const probe = await prisma.activity.create({
    data: {
      kind: "neon.smoke",
      wallet: "GCPKLHSGI37NHWNETDTXSA3UQP7CUVRYY7RZSVBFUFW7THAUANGJSKAE",
      summary: "Neon smoke test activity",
    },
  });
  const count = await prisma.activity.count();
  await prisma.$disconnect();

  console.log("POSTGRES_OK", Boolean(versionRows?.[0]?.version), "activityRows", count, "probeId", probe.id);

  const health = await fetch(`${base}/api/neon/health`);
  const healthBody = await health.json();
  console.log("HEALTH_STATUS", health.status);
  console.log("HEALTH_POSTGRES", healthBody.postgres?.ok === true);
  console.log("HEALTH_REALTIME_CFG", healthBody.realtime?.urlConfigured === true && healthBody.realtime?.secretConfigured === true);

  const live = await fetch(`${base}/api/neon/live-activity`, { method: "POST" });
  const liveBody = await live.json();
  const sealed = live.ok && liveBody && typeof liveBody === "object" && !liveBody.error;
  console.log("REALTIME_SEAL_STATUS", live.status, "sealed", sealed);

  const functionUrl = helloUrl();
  if (!functionUrl) throw new Error("hello function URL missing");
  console.log("FUNCTION_URL_HOST", new URL(functionUrl).hostname.includes("..") ? "bad-double-dot" : "ok");
  const fn = await fetch(functionUrl);
  const fnBody = await fn.json();
  console.log("FUNCTION_STATUS", fn.status, "ok", fnBody?.ok === true, "hasVersion", Boolean(fnBody?.version));

  // Health may still show functions false if the old server process is running pre-fix build.
  const functionsOk = fn.ok && fnBody?.ok === true;
  console.log("FUNCTIONS_DIRECT_OK", functionsOk);

  if (!health.ok || !healthBody.postgres?.ok || !sealed || !functionsOk) {
    process.exit(1);
  }
  console.log("ALL_NEON_SERVICES_OK");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

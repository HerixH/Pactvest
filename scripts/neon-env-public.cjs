const fs = require("fs");
const path = require("path");

const envPath = path.join(process.cwd(), ".env");
let env = fs.readFileSync(envPath, "utf8");

function get(key) {
  const match = env.match(new RegExp(`^${key}=(.*)$`, "m"));
  if (!match) return "";
  return match[1].trim().replace(/^["']|["']$/g, "");
}

function set(key, value) {
  const line = `${key}=${value}`;
  if (new RegExp(`^${key}=`, "m").test(env)) {
    env = env.replace(new RegExp(`^${key}=.*$`, "m"), line);
  } else {
    env = `${env.trimEnd()}\n${line}\n`;
  }
}

const realtime = get("NEON_REALTIME_URL");
const branchId = get("NEON_BRANCH_ID");
const suffix = get("NEON_FUNCTION_HOST_SUFFIX");
const hello =
  branchId && suffix
    ? `https://${suffix.startsWith(".") ? `${branchId}-hello${suffix}` : `${branchId}-hello.${suffix}`}/`
    : "";

if (realtime) set("NEXT_PUBLIC_NEON_REALTIME_URL", realtime);
if (hello) set("NEON_HELLO_FUNCTION_URL", hello);

fs.writeFileSync(envPath, env);
console.log("NEXT_PUBLIC_NEON_REALTIME_URL", realtime ? "copied" : "missing");
console.log("NEON_HELLO_FUNCTION_URL", hello ? "set" : "missing");

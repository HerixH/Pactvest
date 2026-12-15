export function helloFunctionUrl() {
  const configured = process.env.NEON_HELLO_FUNCTION_URL?.trim();
  if (configured) return configured;

  const branchId = process.env.NEON_BRANCH_ID?.trim();
  const suffix = process.env.NEON_FUNCTION_HOST_SUFFIX?.trim();
  if (!branchId || !suffix) return null;
  const host = suffix.startsWith(".") ? `${branchId}-hello${suffix}` : `${branchId}-hello.${suffix}`;
  return `https://${host}/`;
}

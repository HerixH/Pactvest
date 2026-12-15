import { sealActivity } from "@/lib/neon-realtime";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const sealed = await sealActivity();
    return Response.json(sealed, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Realtime seal failed";
    return Response.json({ error: message }, { status: 503 });
  }
}

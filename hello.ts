import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
});

export default async function hello(): Promise<Response> {
  const result = await pool.query<{ version: string; now: Date }>("SELECT version() AS version, NOW() AS now");
  const row = result.rows[0];
  return Response.json({
    ok: true,
    service: "neon-functions",
    version: row?.version ?? null,
    now: row?.now ?? null,
  });
}

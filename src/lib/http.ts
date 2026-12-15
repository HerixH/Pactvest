import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function isDatabaseUnreachable(error: unknown) {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P1001") return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /Can't reach database server|P1001|ECONNREFUSED|ETIMEDOUT|Connection refused|database server is running/i.test(
    message,
  );
}

export function toErrorResponse(error: unknown) {
  if (error instanceof ZodError) return jsonError(error.issues[0]?.message ?? "Invalid request", 400);
  if (error instanceof AuthError) return jsonError(error.message, 401);
  if (isDatabaseUnreachable(error)) {
    return jsonError("Database is waking up. Wait a few seconds and try again.", 503);
  }
  if (error instanceof Error && error.message) {
    const cause = error.message.split("\n").map((line) => line.trim()).filter(Boolean).at(-1) ?? error.message;
    return jsonError(cause.slice(0, 300), 400);
  }
  return jsonError("Request failed", 500);
}

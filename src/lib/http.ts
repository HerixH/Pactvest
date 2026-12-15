import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function toErrorResponse(error: unknown) {
  if (error instanceof ZodError) return jsonError(error.issues[0]?.message ?? "Invalid request", 400);
  if (error instanceof AuthError) return jsonError(error.message, 401);
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return jsonError("Database is not connected. Stop npm run dev, then start it again.", 503);
  }
  if (error instanceof Error && error.message) {
    const cause = error.message.split("\n").map((line) => line.trim()).filter(Boolean).at(-1) ?? error.message;
    return jsonError(cause.slice(0, 300), 400);
  }
  return jsonError("Request failed", 500);
}

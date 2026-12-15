export function errorText(error: unknown): string {
  if (typeof error === "object" && error && "shortMessage" in error) {
    const message = (error as { shortMessage?: unknown }).shortMessage;
    if (typeof message === "string" && message.length > 0) return message;
  }
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error && "message" in error && typeof error.message === "string"
        ? error.message
        : "";
  if (message === "Failed to fetch") {
    return "Could not reach Pactvest. Refresh the page and try again.";
  }
  if (/Can't reach database server|database server is running|P1001|Database is waking up/i.test(message)) {
    return "Database is waking up. Wait a few seconds and try again.";
  }
  if (/closed the modal/i.test(message)) return "Wallet window closed.";
  if (message) return message;
  return "Something went wrong";
}

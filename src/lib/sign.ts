import { pactMessage, payloadHash } from "@/lib/signature";

export async function signedBody(
  signMessageAsync: (args: { message: string }) => Promise<string>,
  action: string,
  wallet: string,
  payload: unknown,
) {
  const nonce = Date.now();
  const message = pactMessage(action, wallet, nonce, await payloadHash(payload));
  const signature = await signMessageAsync({ message });
  return { wallet, nonce, signature };
}

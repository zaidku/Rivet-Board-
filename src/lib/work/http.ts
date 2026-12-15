import { WorkError } from "@/lib/work/model";
import { assertApiKey } from "@/lib/work/store.server";

const headers = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, x-api-key, authorization",
  "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

export function preflight() {
  return new Response(null, { status: 204, headers });
}

export async function guard(request: Request, mode: "read" | "write" = "read") {
  try {
    await assertApiKey(request, mode);
    return null;
  } catch (error) {
    return asError(error);
  }
}

export function asError(error: unknown) {
  if (error instanceof WorkError) return json({ error: error.message }, error.status);
  const message = error instanceof Error ? error.message : "Something went wrong";
  return json({ error: message }, 500);
}

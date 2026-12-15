import { createFileRoute } from "@tanstack/react-router";
import { asError, guard, json, preflight } from "@/lib/work/http";
import { addLink } from "@/lib/work/store.server";

export const Route = createFileRoute("/api/v1/links")({
  server: {
    handlers: {
      OPTIONS: async () => preflight(),
      POST: async ({ request }) => {
        const denied = await guard(request, "write");
        if (denied) return denied;
        try {
          const body: unknown = await request.json();
          await addLink(body, await integrationUser());
          return json({ ok: true }, 201);
        } catch (error) {
          return asError(error);
        }
      },
    },
  },
});

async function integrationUser() {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ userId: string }>`
    select user_id as "userId" from members where role = 'superuser' order by created_at limit 1
  `;
  const id = rows[0]?.userId;
  if (!id) throw new Error("Create the super user before the portal links items");
  return id;
}

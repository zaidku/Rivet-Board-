import { createFileRoute } from "@tanstack/react-router";
import { asError, guard, json, preflight } from "@/lib/work/http";
import { getItem, updateItem } from "@/lib/work/store.server";

export const Route = createFileRoute("/api/v1/items_/$id")({
  server: {
    handlers: {
      OPTIONS: async () => preflight(),
      GET: async ({ request, params }) => {
        const denied = await guard(request);
        if (denied) return denied;
        try {
          return json(await getItem(params.id));
        } catch (error) {
          return asError(error);
        }
      },
      PATCH: async ({ request, params }) => {
        const denied = await guard(request, "write");
        if (denied) return denied;
        try {
          const body: unknown = await request.json();
          const item = await updateItem(params.id, body, "api");
          return json({ item });
        } catch (error) {
          return asError(error);
        }
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { getSessionUser } from "@/lib/auth/verify.server";
import { WorkError } from "@/lib/work/model";

export const Route = createFileRoute("/api/files/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const user = await getSessionUser();
          if (!user) return new Response("Sign in", { status: 401 });
          const api = await import("@/lib/work/files.server");
          const file = await api.ticketFileUrl(params.id, user.id);
          const stored = await fetch(file.url);
          if (!stored.ok || !stored.body) return new Response("Could not open that file", { status: 502 });
          const name = file.name.replace(/["\r\n]/g, "");
          return new Response(stored.body, {
            headers: {
              "content-type": file.mime || "application/octet-stream",
              "content-disposition": `inline; filename="${name}"`,
              "cache-control": "private, max-age=300",
            },
          });
        } catch (error) {
          const status = error instanceof WorkError ? error.status : 500;
          return new Response(error instanceof Error ? error.message : "Could not open that file", { status });
        }
      },
      POST: async ({ params, request }) => {
        try {
          const user = await getSessionUser();
          if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });
          const api = await import("@/lib/work/files.server");
          const saved = await api.receiveFile(params.id, new Uint8Array(await request.arrayBuffer()), user.id);
          return Response.json(saved);
        } catch (error) {
          const status = error instanceof WorkError ? error.status : 500;
          return Response.json({ error: error instanceof Error ? error.message : "That file did not save" }, { status });
        }
      },
    },
  },
});

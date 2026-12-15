import { createFileRoute } from "@tanstack/react-router";
import { asError, guard, json, preflight } from "@/lib/work/http";
import { createProject, listProjects } from "@/lib/work/store.server";

export const Route = createFileRoute("/api/v1/projects")({
  server: {
    handlers: {
      OPTIONS: async () => preflight(),
      GET: async ({ request }) => {
        const denied = await guard(request);
        if (denied) return denied;
        try {
          return json({ projects: await listProjects() });
        } catch (error) {
          return asError(error);
        }
      },
      POST: async ({ request }) => {
        const denied = await guard(request, "write");
        if (denied) return denied;
        try {
          const body: unknown = await request.json();
          const project = await createProject(body, "api");
          return json({ project }, 201);
        } catch (error) {
          return asError(error);
        }
      },
    },
  },
});

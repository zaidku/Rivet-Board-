import { createFileRoute } from "@tanstack/react-router";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { asError, guard, json, preflight } from "@/lib/work/http";
import { addApiShot, assertApiKey, createItem, filterItems } from "@/lib/work/store.server";

export const Route = createFileRoute("/api/v1/items")({
  server: {
    handlers: {
      OPTIONS: async () => preflight(),
      GET: async ({ request }) => {
        const denied = await guard(request);
        if (denied) return denied;
        try {
          const url = new URL(request.url);
          const items = await filterItems({
            project: url.searchParams.get("project") ?? undefined,
            kind: url.searchParams.get("kind") ?? undefined,
            state: url.searchParams.get("state") ?? undefined,
            q: url.searchParams.get("q") ?? undefined,
          });
          return json({ items });
        } catch (error) {
          return asError(error);
        }
      },
      POST: async ({ request }) => {
        const denied = await guard(request, "write");
        if (denied) return denied;
        try {
          const { fields, image } = await readBug(request);
          const sourceName = await assertApiKey(request, "write");
          const result = await createItem(fields, "api", undefined, sourceName);
          if (image) await addApiShot(result.item.id, image);
          return json(result, result.created ? 201 : 200);
        } catch (error) {
          return asError(error);
        }
      },
    },
  },
});

async function readBug(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  const queryProject = new URL(request.url).searchParams.get("project") ?? "";
  if (type.includes("application/json") || !type) {
    const body = (await request.json()) as Record<string, unknown>;
    if (queryProject && !body.project) body.project = queryProject;
    return { fields: body, image: "" };
  }
  const form = await request.formData();
  const fields: Record<string, string> = {};
  let image = "";
  let logs = "";
  for (const [key, value] of form.entries()) {
    if (key === "csrfmiddlewaretoken" || key === "csrf") continue;
    if (typeof value === "string") {
      if (key === "logs") logs = value;
      else fields[key] = value;
      continue;
    }
    if (value.size === 0) continue;
    if (key === "image" || value.type.startsWith("image/")) {
      image = await shrinkImage(value);
      if (!image) fields.imageNote = "too-large";
    } else if (key === "logs") {
      const text = await value.text();
      if (!text.includes("\u0000")) logs = text.slice(0, 2000);
    }
  }
  if (queryProject && !fields.project) fields.project = queryProject;
  const description = fields.description || fields.body || "";
  const extra = [
    logs ? `Logs:\n${logs}` : "",
    fields.imageNote ? "Image was sent with the report but it was over the size limit, so it was not stored." : "",
  ].filter(Boolean);
  delete fields.imageNote;
  fields.body = [description, ...extra].filter(Boolean).join("\n\n").slice(0, 4000);
  if (!fields.body) delete fields.body;
  return { fields, image };
}

async function shrinkImage(file: File) {
  const dir = await mkdtemp(join(tmpdir(), "rivet-shot-"));
  const input = join(dir, "in");
  const output = join(dir, "out.jpg");
  try {
    await writeFile(input, Buffer.from(await file.arrayBuffer()));
    const ok = await runFfmpeg(["-y", "-i", input, "-vf", "scale='min(960,iw)':-2", "-q:v", "8", output]);
    if (!ok) return "";
    const jpeg = await readFile(output);
    if (jpeg.byteLength > 80000) return "";
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return "";
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function runFfmpeg(args: string[]) {
  return new Promise<boolean>((resolve) => {
    const child = spawn("ffmpeg", args, { stdio: "ignore" });
    child.on("error", () => resolve(false));
    child.on("close", (code) => resolve(code === 0));
  });
}
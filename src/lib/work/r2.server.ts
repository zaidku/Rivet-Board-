import { createHash, createHmac } from "node:crypto";
import { WorkError } from "@/lib/work/model";

const LIMIT = 10 * 1024 * 1024;

const TYPES: Record<string, string> = {
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  pdf: "application/pdf",
  png: "image/png",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  zip: "application/zip",
};

async function cfg() {
  const account = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const access = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secret = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucket = process.env.R2_BUCKET?.trim() || "";
  if (account && access && secret) {
    return { account, access, secret, bucket: bucket || "rivet", host: `${account}.r2.cloudflarestorage.com` };
  }
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ accountId: string; bucket: string; accessKey: string; secretKey: string }>`
    select account_id as "accountId", bucket, access_key as "accessKey", secret_key as "secretKey"
    from storage_settings where id = 'default' limit 1
  `;
  const row = rows[0];
  if (!row?.accountId || !row.accessKey || !row.secretKey) {
    throw new WorkError(400, "File storage is not connected. Open Settings and save the storage keys.");
  }
  const name = row.bucket || "rivet";
  return { account: row.accountId, access: row.accessKey, secret: row.secretKey, bucket: name, host: `${row.accountId}.r2.cloudflarestorage.com` };
}

function hmac(key: Buffer | string, data: string) {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function sha(data: string) {
  return createHash("sha256").update(data, "utf8").digest("hex");
}

function enc(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function signingKey(secret: string, day: string) {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, day), "auto"), "s3"), "aws4_request");
}

export function fileKind(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const mime = TYPES[ext];
  if (!mime) throw new WorkError(400, "Use Excel, Word, PowerPoint, PDF, CSV, text, zip, or an image");
  return { ext, mime };
}

export async function presign(method: "GET" | "PUT" | "HEAD" | "DELETE", key: string, contentType = "", expires = 600) {
  const box = await cfg();
  const now = new Date();
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const credential = `${box.access}/${day}/auto/s3/aws4_request`;
  const path = `/${box.bucket}/${key.split("/").map(enc).join("/")}`;
  const signed = contentType ? "content-type;host" : "host";
  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", credential],
    ["X-Amz-Date", stamp],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", signed],
  ]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, value]) => `${enc(name)}=${enc(value)}`)
    .join("&");
  const headers = contentType ? `content-type:${contentType}\nhost:${box.host}\n` : `host:${box.host}\n`;
  const canonical = [method, path, query, headers, signed, "UNSIGNED-PAYLOAD"].join("\n");
  const request = ["AWS4-HMAC-SHA256", stamp, `${day}/auto/s3/aws4_request`, sha(canonical)].join("\n");
  const signature = createHmac("sha256", signingKey(box.secret, day)).update(request, "utf8").digest("hex");
  return `https://${box.host}${path}?${query}&X-Amz-Signature=${signature}`;
}

export async function putObject(key: string, bytes: Uint8Array, contentType: string) {
  const box = await cfg();
  const now = new Date();
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const payload = createHash("sha256").update(bytes).digest("hex");
  const path = `/${box.bucket}/${key.split("/").map(enc).join("/")}`;
  const headers = `content-type:${contentType}\nhost:${box.host}\nx-amz-content-sha256:${payload}\nx-amz-date:${stamp}\n`;
  const signed = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonical = ["PUT", path, "", headers, signed, payload].join("\n");
  const scope = `${day}/auto/s3/aws4_request`;
  const request = ["AWS4-HMAC-SHA256", stamp, scope, sha(canonical)].join("\n");
  const signature = createHmac("sha256", signingKey(box.secret, day)).update(request, "utf8").digest("hex");
  const response = await fetch(`https://${box.host}${path}`, {
    method: "PUT",
    headers: {
      "content-type": contentType,
      "x-amz-content-sha256": payload,
      "x-amz-date": stamp,
      authorization: `AWS4-HMAC-SHA256 Credential=${box.access}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
    },
    body: bytes,
  });
  if (!response.ok) throw new WorkError(400, `Storage refused the file (${response.status}). Check the storage keys in Settings.`);
}

export async function forgetObjects(keys: string[]) {
  if (!keys.length) return;
  for (const key of keys) {
    try {
      const response = await fetch(await presign("DELETE", key, "", 120), { method: "DELETE" });
      if (!response.ok && response.status !== 404) console.error("R2 delete failed", response.status);
    } catch (error) {
      console.error("R2 delete skipped", error instanceof Error ? error.message : error);
    }
  }
}

export function checkFileSize(size: number) {
  if (!Number.isFinite(size) || size < 1) throw new WorkError(400, "That file is empty");
  if (size > LIMIT) throw new WorkError(400, "Files must be 10 MB or smaller");
}

export const FILE_LIMIT = LIMIT;

import { getSql } from "@/lib/db";
import { WorkError, canEdit, canManageProjects, type TicketFile } from "@/lib/work/model";
import { FILE_LIMIT, checkFileSize, fileKind, presign, putObject } from "@/lib/work/r2.server";
import { ensureMember, getItem } from "@/lib/work/store.server";

const MAX_FILES = 8;

export async function listTicketFiles(itemId: string): Promise<TicketFile[]> {
  const sql = await getSql();
  return sql<TicketFile>`
    select id, name, size, mime
    from item_files
    where item_id = ${itemId} and ready = true
    order by created_at
  `;
}

export async function prepareTicketFile(itemId: string, name: string, size: number, actor: string) {
  const me = await ensureMember(actor);
  const opened = await getItem(itemId, actor);
  if (!canEdit(me, opened.item.kind)) throw new WorkError(403, "You cannot add a file to this ticket");
  const clean = name.trim().replace(/[^\w.\- ()]+/g, "").slice(0, 120);
  const kind = fileKind(clean);
  checkFileSize(size);
  const sql = await getSql();
  await sql`delete from item_files where item_id = ${opened.item.id} and ready = false and created_at < now() - interval '1 hour'`;
  const count = await sql<{ n: number }>`select count(*)::int as n from item_files where item_id = ${opened.item.id} and ready = true`;
  if ((count[0]?.n ?? 0) >= MAX_FILES) throw new WorkError(400, "Eight files is the limit on a ticket");
  const id = crypto.randomUUID();
  const safe = clean.replace(/[^\w.\-]+/g, "_").slice(0, 80);
  const objectKey = `tickets/${opened.item.id}/${id}/${safe}`;
  await sql`
    insert into item_files (id, item_id, name, size, mime, object_key, created_by)
    values (${id}, ${opened.item.id}, ${clean}, ${Math.round(size)}, ${kind.mime}, ${objectKey}, ${me.userId})
  `;
  return {
    id,
    contentType: kind.mime,
    uploadUrl: await presign("PUT", objectKey, kind.mime, 600),
    limit: FILE_LIMIT,
  };
}

export async function finishTicketFile(id: string, actor: string) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const rows = await sql<{ itemId: string; key: string; mime: string }>`
    select item_id as "itemId", object_key as key, mime
    from item_files where id = ${id} limit 1
  `;
  const row = rows[0];
  if (!row) throw new WorkError(404, "No file with that id");
  const opened = await getItem(row.itemId, actor);
  if (!canEdit(me, opened.item.kind)) throw new WorkError(403, "You cannot add a file to this ticket");
  const check = await fetch(await presign("HEAD", row.key, "", 120), { method: "HEAD" });
  if (!check.ok) {
    await sql`delete from item_files where id = ${id}`;
    throw new WorkError(400, "The file did not reach storage. Check the R2 keys and the bucket CORS rule.");
  }
  await sql`update item_files set ready = true where id = ${id}`;
  return listTicketFiles(row.itemId);
}

export async function ticketFileUrl(id: string, actor: string) {
  await ensureMember(actor);
  const sql = await getSql();
  const rows = await sql<{ itemId: string; key: string; name: string; mime: string }>`
    select item_id as "itemId", object_key as key, name, mime
    from item_files where id = ${id} and ready = true limit 1
  `;
  const row = rows[0];
  if (row) {
    await getItem(row.itemId, actor);
    return { url: await presign("GET", row.key, "", 300), name: row.name, mime: row.mime };
  }
  const wiki = await sql<{ pageId: string; key: string; name: string; mime: string }>`
    select page_id as "pageId", object_key as key, name, mime
    from wiki_files where id = ${id} and ready = true limit 1
  `;
  const page = wiki[0];
  if (!page) throw new WorkError(404, "No file with that id");
  await wikiPageAccess(page.pageId, actor, false);
  return { url: await presign("GET", page.key, "", 300), name: page.name, mime: page.mime };
}

export async function removeTicketFile(id: string, actor: string) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const rows = await sql<{ itemId: string; key: string }>`
    select item_id as "itemId", object_key as key from item_files where id = ${id} limit 1
  `;
  const row = rows[0];
  if (!row) throw new WorkError(404, "No file with that id");
  const opened = await getItem(row.itemId, actor);
  if (!canEdit(me, opened.item.kind)) throw new WorkError(403, "You cannot remove a file from this ticket");
  const gone = await fetch(await presign("DELETE", row.key, "", 120), { method: "DELETE" });
  if (!gone.ok && gone.status !== 404) throw new WorkError(400, "Storage did not delete that file");
  await sql`delete from item_files where id = ${id}`;
  return listTicketFiles(row.itemId);
}

async function wikiPageAccess(pageId: string, actor: string, writing: boolean) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const rows = await sql<{ wikiId: string; tenant: string; createdBy: string; visibility: string }>`
    select p.wiki_id as "wikiId", s.tenant_id as tenant, coalesce(s.created_by, '') as "createdBy", coalesce(s.visibility, 'team') as visibility
    from wiki_pages p
    join wiki_spaces s on s.id = p.wiki_id
    where p.id = ${pageId}
    limit 1
  `;
  const row = rows[0];
  if (!row) throw new WorkError(404, "No page with that id");
  const home = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  if (row.tenant !== home) throw new WorkError(404, "No page with that id");
  const grantRows = await sql<{ access: string }>`
    select access from wiki_access where wiki_id = ${row.wikiId} and user_id = ${me.userId} limit 1
  `;
  const grant = grantRows[0]?.access === "read" ? "read" : grantRows[0] ? "write" : "";
  const manage = me.role === "superuser" || canManageProjects(me.role) || row.createdBy === me.userId;
  const team = row.visibility !== "hidden" && row.visibility !== "locked";
  const write = manage || grant === "write" || (team && grant !== "read" && me.role !== "pending");
  const see = manage || Boolean(grant) || (team && me.role !== "pending");
  if (writing && !write) throw new WorkError(403, "You can read this page, not change it");
  if (!writing && !see) throw new WorkError(403, "You cannot open that file");
  return me;
}

export async function prepareWikiFile(pageId: string, name: string, size: number, actor: string) {
  const me = await wikiPageAccess(pageId, actor, true);
  const clean = name.trim().replace(/[^\w.\- ()]+/g, "").slice(0, 120) || "paste.png";
  const kind = fileKind(clean);
  checkFileSize(size);
  const sql = await getSql();
  await sql`delete from wiki_files where page_id = ${pageId} and ready = false and created_at < now() - interval '1 hour'`;
  const count = await sql<{ n: number }>`select count(*)::int as n from wiki_files where page_id = ${pageId} and ready = true`;
  if ((count[0]?.n ?? 0) >= 20) throw new WorkError(400, "Twenty images is the limit on a page");
  const id = crypto.randomUUID();
  const safe = clean.replace(/[^\w.\-]+/g, "_").slice(0, 80);
  const objectKey = `docs/${pageId}/${id}/${safe}`;
  await sql`
    insert into wiki_files (id, page_id, name, size, mime, object_key, created_by)
    values (${id}, ${pageId}, ${clean}, ${Math.round(size)}, ${kind.mime}, ${objectKey}, ${me.userId})
  `;
  return {
    id,
    contentType: kind.mime,
    uploadUrl: await presign("PUT", objectKey, kind.mime, 600),
    limit: FILE_LIMIT,
  };
}

export async function finishWikiFile(id: string, actor: string) {
  const sql = await getSql();
  const rows = await sql<{ pageId: string; key: string; name: string; mime: string }>`
    select page_id as "pageId", object_key as key, name, mime
    from wiki_files where id = ${id} limit 1
  `;
  const row = rows[0];
  if (!row) throw new WorkError(404, "No file with that id");
  await wikiPageAccess(row.pageId, actor, true);
  const check = await fetch(await presign("HEAD", row.key, "", 120), { method: "HEAD" });
  if (!check.ok) {
    await sql`delete from wiki_files where id = ${id}`;
    throw new WorkError(400, "The file did not reach storage. Check the R2 keys and the bucket CORS rule.");
  }
  await sql`update wiki_files set ready = true where id = ${id}`;
  return { id, name: row.name, mime: row.mime };
}

export async function receiveFile(id: string, bytes: Uint8Array, actor: string) {
  if (!bytes.byteLength) throw new WorkError(400, "That file is empty");
  if (bytes.byteLength > FILE_LIMIT) throw new WorkError(400, "Files must be 10 MB or smaller");
  const sql = await getSql();
  const ticket = await sql<{ itemId: string; key: string; mime: string }>`
    select item_id as "itemId", object_key as key, mime from item_files where id = ${id} and ready = false limit 1
  `;
  if (ticket[0]) {
    const opened = await getItem(ticket[0].itemId, actor);
    const me = await ensureMember(actor);
    if (!canEdit(me, opened.item.kind)) throw new WorkError(403, "You cannot add a file to this ticket");
    try {
      await putObject(ticket[0].key, bytes, ticket[0].mime);
    } catch (error) {
      await sql`delete from item_files where id = ${id}`;
      throw error;
    }
    await sql`update item_files set ready = true, size = ${bytes.byteLength} where id = ${id}`;
    const files = await listTicketFiles(ticket[0].itemId);
    const file = files.find((row) => row.id === id);
    if (!file) throw new WorkError(400, "The file did not save");
    return { file, files };
  }
  const wiki = await sql<{ pageId: string; key: string; mime: string }>`
    select page_id as "pageId", object_key as key, mime from wiki_files where id = ${id} and ready = false limit 1
  `;
  if (!wiki[0]) throw new WorkError(404, "No file with that id");
  await wikiPageAccess(wiki[0].pageId, actor, true);
  try {
    await putObject(wiki[0].key, bytes, wiki[0].mime);
  } catch (error) {
    await sql`delete from wiki_files where id = ${id}`;
    throw error;
  }
  await sql`update wiki_files set ready = true, size = ${bytes.byteLength} where id = ${id}`;
  const saved = await sql<{ name: string; mime: string }>`select name, mime from wiki_files where id = ${id} limit 1`;
  return { file: { id, name: saved[0]?.name ?? "paste.png", mime: saved[0]?.mime ?? wiki[0].mime }, files: [] as TicketFile[] };
}

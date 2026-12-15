import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight, FileText, Folder, FolderOpen, Layers, Star } from "lucide-react";
import { RichDescription } from "@/components/rivet/description";
import { pushFile } from "@/lib/work/upload-client";
import { Button, Confirm, Field, fieldClass } from "@/components/ui";
import { dropWikiPage, dropWikiSpace, fileWikiPage, fileWikiSpace, loadWiki, moveWiki, postWikiNote, prepareWikiFile, publishWiki, renameWikiSpaceName, saveWiki, saveWikiAccess, seeWiki, starWiki } from "@/lib/work/fns";
import type { WikiBundle, WikiPage } from "@/lib/work/model";
import { sanitizeHtml } from "@/components/rivet/description";
import { cn } from "@/lib/utils";

export function Docs({
  name,
  avatar,
  canArrange = false,
  onError,
  onBoard,
  onAccount,
  onSettings,
  onSignOut,
}: {
  name: string;
  avatar: string;
  canArrange?: boolean;
  onError: (message: string) => void;
  onBoard: () => void;
  onAccount: () => void;
  onSettings: () => void;
  onSignOut: () => void;
}) {
  const [wiki, setWiki] = useState<WikiBundle | null>(null);
  const [spaceId, setSpaceId] = useState("");
  const [pageId, setPageId] = useState("");
  const [closed, setClosed] = useState<string[]>([]);
  const [makingSpace, setMakingSpace] = useState(false);
  const [making, setMaking] = useState<"page" | "folder" | "project" | "parent" | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [spaceDraft, setSpaceDraft] = useState({ name: "", key: "", description: "" });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [note, setNote] = useState("");
  const [pasteNote, setPasteNote] = useState("");
  const [pendingDelete, setPendingDelete] = useState(false);
  const [pendingSpace, setPendingSpace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const stay = useRef(false);
  const [treeOpen, setTreeOpen] = useState(() => typeof window === "undefined" || window.innerWidth >= 768);
  const [treeWidth, setTreeWidth] = useState(280);
  const [menu, setMenu] = useState<"" | "spaces" | "gear" | "more" | "user" | "create">("");
  const [rowMenu, setRowMenu] = useState("");
  const [renaming, setRenaming] = useState<WikiPage | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [moving, setMoving] = useState<WikiPage | null>(null);
  const [carry, setCarry] = useState("");
  const [overDoc, setOverDoc] = useState("");
  const [renamingSpace, setRenamingSpace] = useState(false);
  const [spaceName, setSpaceName] = useState("");
  const [spaceDesc, setSpaceDesc] = useState("");
  const [loadError, setLoadError] = useState("");
  const [docQuery, setDocQuery] = useState("");
  const [favOpen, setFavOpen] = useState(true);
  const [recentOpen, setRecentOpen] = useState(true);

  useEffect(() => {
    const saved = Number(localStorage.getItem("rivet-docs-width"));
    if (saved >= 220 && saved <= 520) setTreeWidth(saved);
  }, []);

  function startTreeResize(event: ReactPointerEvent) {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const start = treeWidth;
    const move = (next: PointerEvent) => {
      const size = Math.min(520, Math.max(220, start + next.clientX - startX));
      setTreeWidth(size);
      localStorage.setItem("rivet-docs-width", String(Math.round(size)));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  useEffect(() => {
    void loadWiki()
      .then((result) => {
        if (!result.ok) {
          setLoadError(result.error);
          onError(result.error);
          return;
        }
        setLoadError("");
        setWiki(result.wiki);
        setSpaceId((current) => current || result.wiki.spaces[0]?.id || "");
      })
      .catch(() => {
        setLoadError("Docs could not open. Go back to Board and try again.");
      });
  }, [onError]);

  const pages = useMemo(
    () => (wiki?.pages ?? []).filter((page) => page.spaceId === spaceId).map((page) => ({
      ...page,
      parentId: page.parentId || "",
      title: page.title || "Untitled",
      body: page.body || "",
      publishedBody: page.publishedBody || "",
    })),
    [wiki, spaceId],
  );
  const page = pages.find((item) => item.id === pageId) ?? null;
  const space = wiki?.spaces.find((item) => item.id === spaceId) ?? null;

  useEffect(() => {
    setSpaceDesc(space?.description ?? "");
  }, [space?.id, space?.description]);

  useEffect(() => {
    if (!page) return;
    setTitle(page.title || "");
    setBody(page.body || "");
    if (stay.current) {
      stay.current = false;
      setEditing(true);
      return;
    }
    setEditing(false);
  }, [page?.id]);

  useEffect(() => {
    if (!page || page.kind !== "page") return;
    void seeWiki({ data: { id: page.id } }).then((result) => {
      if (result.ok) setWiki(result.wiki);
    });
  }, [page?.id]);

  function apply(next: WikiBundle, focus = "") {
    setWiki(next);
    if (focus) setPageId(focus);
    if (!next.spaces.some((item) => item.id === spaceId)) setSpaceId(next.spaces[0]?.id ?? "");
  }

  async function mark(id: string, on: boolean) {
    const result = await starWiki({ data: { id, starred: on } });
    if (!result.ok) onError(result.error);
    else setWiki(result.wiki);
  }

  async function addSpace() {
    setBusy(true);
    const result = await fileWikiSpace({ data: spaceDraft });
    setBusy(false);
    if (!result.ok) onError(result.error);
    else {
      apply(result.wiki);
      setSpaceId(result.wiki.spaces[result.wiki.spaces.length - 1]?.id ?? "");
      setMakingSpace(false);
      setSpaceDraft({ name: "", key: "", description: "" });
    }
  }

  async function addPage() {
    if (!spaceId || !making) return;
    const home = placeOf(page, pages);
    if (making === "parent") {
      if (!page || page.kind === "project") return;
      const parentId = folderSeat(page, pages);
      setBusy(true);
      const created = await fileWikiPage({ data: { spaceId, parentId, kind: "folder", title: draftTitle } });
      if (!created.ok) {
        setBusy(false);
        onError(created.error);
        return;
      }
      const moved = await moveWiki({ data: { id: page.id, parentId: created.id } });
      setBusy(false);
      if (!moved.ok) onError(moved.error);
      else {
        setClosed((list) => list.filter((id) => id !== created.id && id !== parentId));
        apply(moved.wiki, page.id);
        setMaking(null);
        setDraftTitle("");
      }
      return;
    }
    const parentId = making === "project" ? "" : home.parentId;
    if (making === "page" && home.where !== "folder" && home.where !== "page") return;
    if (making === "project" && home.where !== "space") return;
    if (making === "folder" && (home.where === "page")) return;
    setBusy(true);
    const result = await fileWikiPage({ data: { spaceId, parentId, kind: making, title: draftTitle } });
    setBusy(false);
    if (!result.ok) onError(result.error);
    else {
      setClosed((list) => list.filter((id) => id !== parentId));
      apply(result.wiki, result.id);
      setMaking(null);
      setDraftTitle("");
    }
  }

  async function relocate(id: string, parentId: string) {
    setBusy(true);
    const result = await moveWiki({ data: { id, parentId } });
    setBusy(false);
    if (!result.ok) onError(result.error);
    else {
      apply(result.wiki, id);
      setMoving(null);
    }
  }

  async function publish() {
    if (!page) return;
    setBusy(true);
    const result = await publishWiki({ data: { id: page.id, title, body } });
    setBusy(false);
    if (!result.ok) onError(result.error);
    else {
      setEditing(false);
      apply(result.wiki, page.id);
    }
  }

  async function removeSpace() {
    if (!space) return;
    setBusy(true);
    const result = await dropWikiSpace({ data: { id: space.id } });
    setBusy(false);
    if (!result.ok) onError(result.error);
    else {
      setPageId("");
      setSpaceId(result.wiki.spaces.find((item) => item.open)?.id || result.wiki.spaces[0]?.id || "");
      apply(result.wiki);
    }
  }

  async function remove() {
    if (!page) return;
    setBusy(true);
    const result = await dropWikiPage({ data: { id: page.id } });
    setBusy(false);
    setPendingDelete(false);
    if (!result.ok) onError(result.error);
    else {
      setPageId("");
      apply(result.wiki);
    }
  }

  async function comment() {
    if (!page) return;
    setBusy(true);
    const result = await postWikiNote({ data: { pageId: page.id, body: note } });
    setBusy(false);
    if (!result.ok) onError(result.error);
    else {
      setNote("");
      apply(result.wiki, page.id);
    }
  }

  const home = placeOf(page, pages);
  const catalog = wiki?.pages ?? [];
  const starred = new Set(wiki?.stars ?? []);
  const favorites = (wiki?.stars ?? []).map((id) => catalog.find((item) => item.id === id)).filter((item): item is WikiPage => Boolean(item));
  const recent = (wiki?.recent ?? []).map((id) => catalog.find((item) => item.id === id)).filter((item): item is WikiPage => Boolean(item && item.kind === "page")).slice(0, 10);
  const crumbs = page ? trail(pages, page) : [];
  const children = pages.filter((item) => item.parentId === (page?.id ?? ""));
  const comments = (wiki?.comments ?? []).filter((item) => item.pageId === page?.id);
  const query = docQuery.trim().toLowerCase();
  const visible = query ? pages.filter((item) => item.title.toLowerCase().includes(query)) : pages;
  const published = page ? stampHeadings(sanitizeHtml(page.publishedBody || "")) : "";
  const outline = published ? outlineOf(published) : [];
  const words = page ? (page.publishedBody || "").replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length : 0;
  const minutes = Math.max(1, Math.round(words / 200));
  const initials = (page?.updatedBy || name || "D").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const meMark = (name || "D").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-white text-[#172b4d]" onMouseDown={() => { setMenu(""); setRowMenu(""); }}>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#dfe1e6] bg-white px-3">
        <span className="grid size-8 place-items-center rounded-md bg-[#0c66e4] text-sm font-bold text-white">D</span>
        <span className="text-base font-semibold">Docs</span>
        <nav className="ml-2 hidden items-center gap-1 md:flex">
          <span className="rounded-md border border-[#dfe1e6] px-3 py-1 text-sm font-medium">{space?.name || "Space"}</span>
          <button type="button" className="rounded-md px-3 py-1 text-sm hover:bg-[#f1f2f4]" onMouseDown={(event) => event.stopPropagation()} onClick={() => setMenu(menu === "spaces" ? "" : "spaces")}>Spaces</button>
          <button type="button" className="rounded-md px-3 py-1 text-sm hover:bg-[#f1f2f4]" onClick={onBoard}>Board</button>
        </nav>
        <button type="button" className="rounded-md px-2 py-1 text-sm md:hidden" onClick={onBoard}>Board</button>
        <label className="ml-auto hidden h-8 w-64 items-center gap-2 rounded-md border border-[#dfe1e6] bg-[#f7f8f9] px-2 text-sm text-[#6b778c] md:flex">
          <span aria-hidden>⌕</span>
          <input className="w-full bg-transparent text-[#172b4d] outline-none" placeholder="Search pages" aria-label="Search pages" value={docQuery} onChange={(event) => setDocQuery(event.target.value)} />
        </label>
        {space?.canWrite || wiki?.canManage ? (
          <div className="relative" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="h-8 rounded-md bg-[#0c66e4] px-3 text-sm font-semibold text-white" onClick={() => setMenu(menu === "create" ? "" : "create")}>+ Create</button>
            {menu === "create" ? (
              <div className="absolute right-0 z-30 mt-1 w-56 border border-[#dfe1e6] bg-white py-1 text-sm shadow-lg">
                <button type="button" className="block h-9 w-full px-3 text-left hover:bg-[#f1f2f4] disabled:text-[#97a0af]" disabled={!space?.canWrite || (home.where !== "folder" && home.where !== "page")} onClick={() => { setMaking("page"); setMenu(""); }}>Page{home.where === "folder" || home.where === "page" ? "" : " — open a page or folder first"}</button>
                <button type="button" className="block h-9 w-full px-3 text-left hover:bg-[#f1f2f4] disabled:text-[#97a0af]" disabled={!space?.canWrite || home.where === "page"} onClick={() => { setMaking("folder"); setMenu(""); }}>Folder</button>
                <button type="button" className="block h-9 w-full px-3 text-left hover:bg-[#f1f2f4] disabled:text-[#97a0af]" disabled={!space?.canWrite || !page || page.kind === "project"} onClick={() => { setMaking("parent"); setMenu(""); }}>Parent folder{!page || page.kind === "project" ? " — open a page or folder first" : ""}</button>
                <button type="button" className="block h-9 w-full px-3 text-left hover:bg-[#f1f2f4] disabled:text-[#97a0af]" disabled={!space?.canWrite || home.where !== "space"} onClick={() => { setMaking("project"); setMenu(""); }}>Project</button>
                {wiki?.canManage ? <button type="button" className="block h-9 w-full border-t border-[#ebecf0] px-3 text-left hover:bg-[#f1f2f4]" onClick={() => { setMakingSpace(true); setMenu(""); }}>Space</button> : null}
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="relative" onMouseDown={(event) => event.stopPropagation()}>
          <button type="button" className="grid size-8 place-items-center overflow-hidden rounded-full bg-[#172b4d] text-xs font-bold text-white" aria-label="Account" onClick={() => setMenu(menu === "user" ? "" : "user")}>
            {avatar ? <img src={avatar} alt="" className="size-8 object-cover" /> : meMark}
          </button>
          {menu === "user" ? (
            <div className="absolute right-0 z-30 mt-1 w-40 border border-[#dfe1e6] bg-white py-1 text-sm shadow-md">
              <button type="button" className="block h-9 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={onAccount}>Account</button>
              <button type="button" className="block h-9 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={onSettings}>Settings</button>
              <button type="button" className="block h-9 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={onSignOut}>Sign out</button>
            </div>
          ) : null}
        </div>
        {menu === "spaces" ? (
          <div className="absolute top-14 left-40 z-30 w-64 border border-[#dfe1e6] bg-white p-2 text-sm shadow-md" onMouseDown={(event) => event.stopPropagation()}>
            {(wiki?.spaces ?? []).map((item) => (
              <button key={item.id} type="button" className="flex h-8 w-full items-center gap-2 truncate rounded px-2 text-left hover:bg-[#f1f2f4]" onClick={() => { setSpaceId(item.id); setPageId(""); setMenu(""); }}><SpaceMark /> <span className="truncate">{item.name}</span></button>
            ))}
            {wiki?.canManage ? <button type="button" className="mt-1 h-8 w-full rounded px-2 text-left text-[#0c66e4]" onClick={() => { setMakingSpace(true); setMenu(""); }}>+ Create space</button> : null}
          </div>
        ) : null}
      </header>
      <div className="flex min-h-0 flex-1">
      {treeOpen ? (
        <aside className="relative flex shrink-0 flex-col border-r border-[#dfe1e6] bg-[#f7f8f9]" style={{ width: treeWidth }}>
          <div role="separator" aria-orientation="vertical" aria-label="Resize docs sidebar" className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize" onMouseDown={(event) => event.stopPropagation()} onPointerDown={startTreeResize} />
          <div className="flex items-center gap-2 border-b border-[#ebecf0] px-3 py-3">
            <SpaceMark />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{space?.name || "Docs"}</span>
            {space?.canManage ? (
              <button type="button" className="grid size-7 place-items-center rounded text-[#6b778c] hover:bg-[#ebecf0]" aria-label="Space settings" onMouseDown={(event) => event.stopPropagation()} onClick={() => setMenu(menu === "gear" ? "" : "gear")}>···</button>
            ) : null}
          </div>
          {menu === "gear" ? (
            <div className="mx-3 my-1 border border-[#dfe1e6] bg-white p-1 text-sm shadow-sm" onMouseDown={(event) => event.stopPropagation()}>
              <button type="button" className="block h-8 w-full rounded px-2 text-left hover:bg-[#f1f2f4]" onClick={() => { setSpaceName(space?.name ?? ""); setSpaceDesc(space?.description ?? ""); setRenamingSpace(true); setMenu(""); }}>Rename space</button>
              <button type="button" className="block h-8 w-full rounded px-2 text-left hover:bg-[#f1f2f4]" onClick={() => { setAccessOpen(true); setMenu(""); }}>Access</button>
              <button type="button" className="block h-8 w-full rounded px-2 text-left text-[#ae2e24] hover:bg-[#f1f2f4]" onClick={() => { setPendingSpace(true); setMenu(""); }}>Delete space</button>
            </div>
          ) : null}
          <SideGroup title="Favorites" count={favorites.length} open={favOpen} onToggle={() => setFavOpen((value) => !value)}>
            {favorites.length === 0 ? <p className="px-2 py-1 text-xs text-[#6b778c]">Star an item to keep it here.</p> : favorites.map((item) => (
              <MarkRow key={item.id} item={item} starred onOpen={() => { setSpaceId(item.spaceId); setPageId(item.id); }} onStar={() => void mark(item.id, false)} />
            ))}
          </SideGroup>
          <SideGroup title="Recent" count={recent.length} open={recentOpen} onToggle={() => setRecentOpen((value) => !value)}>
            {recent.length === 0 ? <p className="px-2 py-1 text-xs text-[#6b778c]">Pages you open show up here.</p> : recent.map((item) => (
              <MarkRow key={item.id} item={item} starred={starred.has(item.id)} onOpen={() => { setSpaceId(item.spaceId); setPageId(item.id); }} onStar={() => void mark(item.id, !starred.has(item.id))} />
            ))}
          </SideGroup>
          <div className="flex items-center px-3 pt-3 pb-1">
            <span className="flex-1 text-xs font-semibold text-[#44546f]">Content</span>
            {space?.canWrite ? <button type="button" className="grid size-6 place-items-center rounded text-[#44546f] hover:bg-[#ebecf0]" aria-label="Create in this space" onClick={() => { setPageId(""); setMenu(menu === "create" ? "" : "create"); }}>+</button> : null}
          </div>
          <label className="mx-3 mb-2 flex h-8 items-center rounded-md border border-[#dfe1e6] bg-white px-2 text-xs text-[#6b778c]">
            <span aria-hidden>⌕</span>
            <input className="w-full bg-transparent px-1 text-[#172b4d] outline-none" placeholder="Search by title" aria-label="Search by title" value={docQuery} onChange={(event) => setDocQuery(event.target.value)} />
          </label>
          <div className="min-h-0 flex-1 overflow-auto px-2">
            {query ? (
              <ul>
                {visible.map((item) => (
                  <li key={item.id}>
                    <button type="button" className="flex h-8 w-full items-center truncate rounded px-2 text-left text-sm hover:bg-[#ebecf0]" onClick={() => setPageId(item.id)}>{item.title}</button>
                  </li>
                ))}
              </ul>
            ) : (
              <Tree
                pages={pages}
                parentId=""
                pageId={pageId}
                closed={closed}
                depth={0}
                canWrite={Boolean(space?.canWrite)}
                rowMenu={rowMenu}
                starred={starred}
                onStar={(id, on) => void mark(id, on)}
                onOpen={setPageId}
                onToggle={(id) => setClosed((list) => list.includes(id) ? list.filter((item) => item !== id) : [...list, id])}
                onAdd={(id, kind) => { setPageId(id); setRowMenu(""); setMaking(kind); }}
                onMenu={(id) => setRowMenu(rowMenu === id ? "" : id)}
                onEdit={(id) => { setRowMenu(""); if (id === pageId) setEditing(true); else { stay.current = true; setPageId(id); } }}
                onRename={(item) => { setRowMenu(""); setRenameTitle(item.title); setRenaming(item); }}
                onCopy={(id) => { setRowMenu(""); void navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}${window.location.search}#doc-${id}`); }}
                onMove={(item) => { setRowMenu(""); setMoving(item); }}
                onParent={(item) => { setRowMenu(""); setPageId(item.id); setMaking("parent"); }}
                onDelete={(id) => { setRowMenu(""); setPageId(id); setPendingDelete(true); }}
                canArrange={canArrange}
                carry={carry}
                overId={overDoc}
                onCarry={setCarry}
                onOver={setOverDoc}
                onPlace={(id, parentId) => void relocate(id, parentId)}
              />
            )}
            {pages.length === 0 ? <p className="px-2 py-2 text-xs text-[#6b778c]">Nothing in this space yet. Use Create.</p> : null}
            {space?.canWrite ? <button type="button" className="mt-1 flex h-8 w-full items-center gap-2 rounded px-2 text-left text-sm text-[#44546f] hover:bg-[#ebecf0]" onClick={() => { setPageId(""); setMenu("create"); }}>+ Create</button> : null}
          </div>
          <button type="button" className="h-10 border-t border-[#dfe1e6] px-3 text-left text-xs text-[#6b778c] hover:bg-[#ebecf0]" onClick={() => setTreeOpen(false)}>« Collapse sidebar</button>
        </aside>
      ) : (
        <button type="button" className="w-8 shrink-0 border-r border-[#dfe1e6] bg-[#f7f8f9] text-xs text-[#6b778c]" onClick={() => setTreeOpen(true)}>»</button>
      )}
      <section className="min-w-0 flex-1 overflow-auto bg-white">
        {!wiki && loadError ? <p className="p-8 text-sm text-[#ae2e24]">{loadError}</p> : null}
        {!wiki && !loadError ? <p className="p-8 text-sm text-[#6b778c]">Opening docs…</p> : null}
        {wiki && wiki.spaces.length === 0 ? (
          <div className="mx-auto max-w-lg p-8">
            <h2 className="text-xl font-semibold">Create a docs space</h2>
            <p className="mt-1 text-sm text-[#6b778c]">Spaces hold folders and pages.</p>
            {wiki.canManage ? <SpaceForm draft={spaceDraft} busy={busy} onChange={setSpaceDraft} onSubmit={() => void addSpace()} /> : <p className="mt-3 text-sm">Ask an admin to create the first space.</p>}
          </div>
        ) : null}
        {wiki && space && !space.open ? (
          <div className="mx-auto max-w-lg p-8">
            <h2 className="text-xl font-semibold">{space.name}</h2>
            <p className="mt-2 text-sm text-[#6b778c]">Access denied. The owner of this space can grant it.</p>
          </div>
        ) : null}
        {wiki && space?.open && !page ? (
          <div className="mx-auto max-w-3xl px-8 py-8">
            <h2 className="text-3xl font-semibold">{space.name}</h2>
            {space.canManage ? (
              <textarea
                className="mt-2 w-full resize-y border-0 bg-transparent text-sm text-[#6b778c] outline-none placeholder:text-[#97a0af]"
                aria-label="Space description"
                rows={2}
                value={spaceDesc}
                placeholder="Add a description"
                onChange={(event) => setSpaceDesc(event.target.value)}
                onBlur={() => {
                  if (spaceDesc === space.description) return;
                  void renameWikiSpaceName({ data: { id: space.id, name: space.name, description: spaceDesc } }).then((result) => {
                    if (!result.ok) onError(result.error);
                    else apply(result.wiki);
                  });
                }}
              />
            ) : (
              <p className="mt-2 text-sm text-[#6b778c]">{space.description || "Pick a page, or create the first one."}</p>
            )}
            <ChildList pages={pages.filter((item) => !item.parentId)} onOpen={setPageId} />
          </div>
        ) : null}
        {page && space?.open ? (
          <div className="flex min-h-full">
            <article className="min-w-0 flex-1 px-8 py-5">
              <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-[#6b778c]">
                <button type="button" className="hover:underline" onClick={() => setPageId("")}>Spaces</button>
                <span>›</span>
                <button type="button" className="hover:underline" onClick={() => setPageId("")}>{space.name}</button>
                {crumbs.map((item) => (
                  <span key={item.id} className="contents">
                    <span>›</span>
                    <button type="button" className="max-w-48 truncate hover:underline" onClick={() => setPageId(item.id)}>{item.title}</button>
                  </span>
                ))}
                <div className="ml-auto flex items-center gap-2" onMouseDown={(event) => event.stopPropagation()}>
                  {page.kind === "page" && space.canWrite && !editing ? <button type="button" className="h-8 rounded-md bg-[#0c66e4] px-3 text-sm font-semibold text-white" onClick={() => { setTitle(page.title || ""); setBody(page.body || ""); setEditing(true); }}>Edit</button> : null}
                  <button type="button" className="grid size-8 place-items-center rounded-md border border-[#dfe1e6]" aria-label={starred.has(page.id) ? "Unstar" : "Star"} onClick={() => void mark(page.id, !starred.has(page.id))}><Star className={cn("size-4", starred.has(page.id) ? "fill-[#e2b203] text-[#e2b203]" : "text-[#44546f]")} /></button>
                  {editing ? <button type="button" className="h-8 rounded-md bg-[#0c66e4] px-3 text-sm font-semibold text-white disabled:opacity-50" disabled={busy} onClick={() => void publish()}>Publish</button> : null}
                  {editing ? <button type="button" className="h-8 rounded-md border border-[#dfe1e6] px-3 text-sm" disabled={busy} onClick={() => setEditing(false)}>Close</button> : null}
                  <button type="button" className="grid size-8 place-items-center rounded-md border border-[#dfe1e6]" aria-label="Share" onClick={() => void navigator.clipboard.writeText(window.location.href)}>↗</button>
                  {space.canManage ? <button type="button" className="grid size-8 place-items-center rounded-md border border-[#dfe1e6]" aria-label="More" onClick={() => setMenu(menu === "more" ? "" : "more")}>···</button> : null}
                  {menu === "more" ? <button type="button" className="h-8 rounded-md border border-[#dfe1e6] px-2 text-sm text-[#ae2e24]" onClick={() => { setPendingDelete(true); setMenu(""); }}>Delete</button> : null}
                </div>
              </div>
              {page.kind === "folder" ? <span className="rounded-full bg-[#e9f2ff] px-2 py-0.5 text-[11px] font-semibold text-[#0c66e4]">Folder</span> : null}
              {page.kind === "project" ? <span className="rounded-full bg-[#eae6ff] px-2 py-0.5 text-[11px] font-semibold text-[#5e4db2]">Project</span> : null}
              {page.kind === "page" && !page.published ? <span className="rounded-full bg-[#fff7d6] px-2 py-0.5 text-[11px] font-semibold text-[#7f5f01]">Draft</span> : null}
              {editing ? (
                <input className="mt-3 w-full border-0 bg-transparent text-3xl font-semibold outline-none" aria-label="Page title" value={title} onChange={(event) => setTitle(event.target.value)} />
              ) : (
                <h1 className="mt-3 text-[32px] leading-tight font-semibold tracking-tight">{page.title}</h1>
              )}
              {!editing ? (
                <div className="mt-4 flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-full bg-[#172b4d] text-xs font-bold text-white">{initials}</span>
                  <span>
                    <span className="block text-sm font-semibold">{page.updatedBy || name}</span>
                    <span className="text-xs text-[#6b778c]">Updated {page.updatedAt || "just now"}{page.kind === "page" && page.published ? ` · ${minutes} min read` : ""}</span>
                  </span>
                </div>
              ) : null}
              {page.kind === "folder" && !editing ? <p className="mt-4 text-sm text-[#6b778c]">A folder holds pages and other folders.</p> : null}
              {page.kind === "project" && !editing ? <p className="mt-4 text-sm text-[#6b778c]">A project holds folders. Open a folder to add a page.</p> : null}
              {page.kind === "page" && editing ? (
                <div className="mt-4">
                  <RichDescription
                    key={`${page.id}-edit`}
                    value={body}
                    onChange={setBody}
                    onPasteFile={async (file) => {
                      const ready = await prepareWikiFile({ data: { pageId: page.id, name: file.name, size: file.size } });
                      if (!ready.ok) {
                        onError(ready.error);
                        return null;
                      }
                      try {
                        const saved = await pushFile(ready.id, file);
                        return saved.file ?? null;
                      } catch (error) {
                        onError(error instanceof Error ? error.message : "That screenshot did not save.");
                        return null;
                      }
                    }}
                  />
                </div>
              ) : null}
              {page.kind === "page" && !editing ? (
                page.published ? (
                  <div className="conf-page mt-6 text-[15px]" dangerouslySetInnerHTML={{ __html: published }} />
                ) : (
                  <p className="mt-6 text-sm text-[#6b778c]">This page is not published yet. Edit it, then press Publish.</p>
                )
              ) : null}
              {!editing ? <ChildList pages={children} onOpen={setPageId} /> : null}
              <div className="mt-10 border-t border-[#ebecf0] pt-6">
                <h3 className="text-sm font-semibold">Discussion ({comments.length})</h3>
                <ul className="mt-3 space-y-3">
                  {comments.map((item) => (
                    <li key={item.id} className="rounded-md border border-[#ebecf0] px-3 py-2 text-sm">
                      <p className="text-xs font-semibold">{item.name} <span className="font-normal text-[#6b778c]">{item.createdAt}</span></p>
                      <p className="mt-1 whitespace-pre-wrap">{item.body}</p>
                    </li>
                  ))}
                </ul>
                <textarea className="mt-3 min-h-20 w-full rounded-md border border-[#dfe1e6] bg-[#f7f8f9] px-3 py-2 text-sm" placeholder={`Comment as ${name}`} value={note} onChange={(event) => setNote(event.target.value)} />
                <Button type="button" className="mt-2" variant="primary" disabled={busy || !note.trim()} onClick={() => void comment()}>Save comment</Button>
              </div>
            </article>
            {!editing && page.kind === "page" ? (
              <aside className="hidden w-56 shrink-0 border-l border-[#ebecf0] px-4 py-5 lg:block">
                <p className="text-[11px] font-semibold tracking-wide text-[#6b778c] uppercase">On this page</p>
                <ul className="mt-2 space-y-1">
                  {outline.length === 0 ? <li className="text-xs text-[#6b778c]">No headings yet.</li> : null}
                  {outline.map((item) => (
                    <li key={item.id}>
                      <a href={`#${item.id}`} className="block truncate py-1 text-sm text-[#44546f] hover:text-[#0c66e4]" style={{ paddingLeft: (item.level - 1) * 10 }}>{item.text}</a>
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-[11px] font-semibold tracking-wide text-[#6b778c] uppercase">Page properties</p>
                <dl className="mt-2 space-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-[#6b778c]">Space key</dt>
                    <dd className="font-medium">{space.key}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6b778c]">Status</dt>
                    <dd>{page.published ? "Published" : "Draft"}</dd>
                  </div>
                </dl>
              </aside>
            ) : null}
          </div>
        ) : null}
      </section>
      </div>
      {accessOpen && space ? (
        <AccessDialog
          space={space}
          people={wiki?.people ?? []}
          busy={busy}
          onClose={() => setAccessOpen(false)}
          onSave={async (visibility, grants) => {
            setBusy(true);
            const result = await saveWikiAccess({ data: { spaceId: space.id, visibility, grants } });
            setBusy(false);
            if (!result.ok) onError(result.error);
            else {
              apply(result.wiki);
              setAccessOpen(false);
            }
          }}
        />
      ) : null}
      {making ? (
        <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={() => setMaking(null)}>
          <form className="w-full max-w-sm space-y-3 border border-line bg-elev p-4" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); void addPage(); }}>
            <h2 className="text-lg font-semibold">{making === "project" ? "New project" : making === "parent" ? "New parent folder" : making === "folder" ? "New folder" : "New page"}</h2>
            <p className="text-sm text-muted">{making === "parent" ? `This folder will hold ${page?.title || "the open item"}` : making === "project" ? "At the top of this space" : home.where === "space" ? "At the top of this space" : `Inside ${pages.find((item) => item.id === home.parentId)?.title || "this folder"}`}</p>
            <Field label="Title"><input className={fieldClass} value={draftTitle} autoFocus onChange={(event) => setDraftTitle(event.target.value)} /></Field>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={busy || draftTitle.trim().length < 2}>Create</Button>
              <Button type="button" onClick={() => setMaking(null)}>Cancel</Button>
            </div>
          </form>
        </div>
      ) : null}
      {makingSpace ? (
        <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={() => setMakingSpace(false)}>
          <form className="w-full max-w-sm border border-line bg-elev p-4" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); void addSpace(); }}>
            <h2 className="text-lg font-semibold">New docs space</h2>
            <SpaceForm draft={spaceDraft} busy={busy} onChange={setSpaceDraft} onSubmit={() => void addSpace()} />
          </form>
        </div>
      ) : null}
      {pendingDelete ? (
        <Confirm title="Delete this page?" body="Child pages under it are deleted too. This cannot be undone." confirmLabel="Delete" onCancel={() => setPendingDelete(false)} onConfirm={() => void remove()} />
      ) : null}
      {pendingSpace && space ? (
        <Confirm title={`Delete ${space.name}?`} body="Every folder, page, and comment in this space is deleted. This cannot be undone." confirmLabel="Delete space" onCancel={() => setPendingSpace(false)} onConfirm={() => { setPendingSpace(false); void removeSpace(); }} />
      ) : null}
      {renamingSpace && space ? (
        <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={() => setRenamingSpace(false)}>
          <form
            className="w-full max-w-sm space-y-3 border border-line bg-elev p-4"
            onMouseDown={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              void renameWikiSpaceName({ data: { id: space.id, name: spaceName, description: spaceDesc } }).then((result) => {
                if (!result.ok) onError(result.error);
                else {
                  apply(result.wiki);
                  setRenamingSpace(false);
                }
              });
            }}
          >
            <h2 className="text-lg font-semibold">Rename space</h2>
            <Field label="Name"><input className={fieldClass} value={spaceName} autoFocus onChange={(event) => setSpaceName(event.target.value)} /></Field>
            <Field label="Description"><textarea className={`${fieldClass} min-h-20 py-2`} aria-label="Description" value={spaceDesc} onChange={(event) => setSpaceDesc(event.target.value)} /></Field>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={spaceName.trim().length < 2}>Save</Button>
              <Button type="button" onClick={() => setRenamingSpace(false)}>Cancel</Button>
            </div>
          </form>
        </div>
      ) : null}
      {renaming ? (
        <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={() => setRenaming(null)}>
          <form className="w-full max-w-sm space-y-3 border border-line bg-elev p-4" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); void saveWiki({ data: { id: renaming.id, title: renameTitle, body: renaming.body } }).then((result) => { if (!result.ok) onError(result.error); else { apply(result.wiki, renaming.id); setRenaming(null); } }); }}>
            <h2 className="text-lg font-semibold">Rename</h2>
            <Field label="Name"><input className={fieldClass} value={renameTitle} autoFocus onChange={(event) => setRenameTitle(event.target.value)} /></Field>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={renameTitle.trim().length < 2}>Save</Button>
              <Button type="button" onClick={() => setRenaming(null)}>Cancel</Button>
            </div>
          </form>
        </div>
      ) : null}
      {moving ? (
        <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={() => setMoving(null)}>
          <div className="w-full max-w-sm border border-line bg-elev p-4" onMouseDown={(event) => event.stopPropagation()}>
            <h2 className="text-lg font-semibold">Move {moving.title}</h2>
            <ul className="mt-3 max-h-64 overflow-auto text-sm">
              {moving.kind === "folder" ? <li><button type="button" className="h-8 w-full text-left hover:bg-subtle" onClick={() => void relocate(moving.id, "")}>Top of this space</button></li> : null}
              {pages.filter((item) => canHold(moving, item, pages)).map((item) => (
                <li key={item.id}><button type="button" className="h-8 w-full truncate text-left hover:bg-subtle" onClick={() => void relocate(moving.id, item.id)}>{item.kind === "folder" ? "Folder" : item.kind === "project" ? "Project" : "Page"} · {item.title}</button></li>
              ))}
            </ul>
            <Button type="button" className="mt-3" onClick={() => setMoving(null)}>Cancel</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AccessDialog({
  space,
  people,
  busy,
  onClose,
  onSave,
}: {
  space: WikiBundle["spaces"][number];
  people: WikiBundle["people"];
  busy: boolean;
  onClose: () => void;
  onSave: (visibility: "team" | "locked" | "hidden", grants: { userId: string; access: "read" | "write" }[]) => Promise<void>;
}) {
  const [visibility, setVisibility] = useState(space.visibility);
  const [picked, setPicked] = useState(space.grants);
  const [query, setQuery] = useState("");
  const [grantAccess, setGrantAccess] = useState<"read" | "write">("write");
  const found = people.filter((person) => {
    const q = query.trim().toLowerCase();
    return q && !picked.some((grant) => grant.userId === person.userId) && `${person.name} ${person.username}`.toLowerCase().includes(q);
  }).slice(0, 6);
  return (
    <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={onClose}>
      <form className="w-full max-w-md space-y-2 border border-line bg-elev p-4" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); void onSave(visibility, picked); }}>
        <h2 className="text-lg font-semibold">Access</h2>
        <p className="text-xs text-muted">Same as a board. You stay on this space. You cannot remove yourself.</p>
        {([
          ["hidden", "Hide", "Checked people can open it. Everyone else will not see this space."],
          ["locked", "Access Deny", "Checked people can open it. Everyone else sees the name and gets access denied."],
          ["team", "Available", "Everyone can open it. Search only to set Read only or Read and write."],
        ] as const).map(([id, label, hint]) => (
          <label key={id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5" checked={visibility === id} onChange={() => setVisibility(id)} />
            <span>
              {label}
              {visibility === id ? <span className="mt-0.5 block text-xs text-muted">{hint}</span> : null}
            </span>
          </label>
        ))}
        <label className="block text-xs text-muted">
          Give access to
          <input className={`${fieldClass} mt-1`} value={query} placeholder="Name" aria-label="Give access to" onChange={(event) => setQuery(event.target.value)} />
        </label>
        {found.length > 0 ? (
          <ul className="max-h-28 overflow-auto border border-line">
            {found.map((person) => (
              <li key={person.userId}>
                <button type="button" className="block h-8 w-full truncate px-2 text-left text-sm hover:bg-subtle" onClick={() => { setPicked((current) => [...current, { userId: person.userId, access: grantAccess }]); setQuery(""); }}>
                  {person.name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={grantAccess === "write"} onChange={() => setGrantAccess("write")} />Read and write</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={grantAccess === "read"} onChange={() => setGrantAccess("read")} />Read only</label>
        {picked.length > 0 ? (
          <ul className="max-h-28 space-y-1 overflow-auto">
            {picked.map((grant) => {
              const person = people.find((item) => item.userId === grant.userId);
              return (
                <li key={grant.userId} className="flex items-center gap-1 text-xs">
                  <span className="min-w-0 flex-1 truncate">{person?.name ?? "User"}</span>
                  <span className="text-muted">{grant.access === "read" ? "Read only" : "Read and write"}</span>
                  <button type="button" className="px-1 text-faint" aria-label="Remove" onClick={() => setPicked((current) => current.filter((item) => item.userId !== grant.userId))}>×</button>
                </li>
              );
            })}
          </ul>
        ) : null}
        <div className="flex gap-2 pt-1">
          <Button type="submit" variant="primary" disabled={busy}>Save</Button>
          <Button type="button" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}

function SpaceForm({ draft, busy, onChange, onSubmit }: { draft: { name: string; key: string; description: string }; busy: boolean; onChange: (value: { name: string; key: string; description: string }) => void; onSubmit: () => void }) {
  return (
    <div className="mt-3 space-y-3">
      <Field label="Name"><input className={fieldClass} value={draft.name} onChange={(event) => onChange({ ...draft, name: event.target.value })} /></Field>
      <Field label="Key"><input className={fieldClass} value={draft.key} placeholder="EQ" onChange={(event) => onChange({ ...draft, key: event.target.value.toUpperCase() })} /></Field>
      <Field label="Description"><input className={fieldClass} value={draft.description} onChange={(event) => onChange({ ...draft, description: event.target.value })} /></Field>
      <Button type="button" variant="primary" disabled={busy || draft.name.trim().length < 2 || draft.key.trim().length < 2} onClick={onSubmit}>Create space</Button>
    </div>
  );
}

function ChildList({ pages, onOpen }: { pages: WikiPage[]; onOpen: (id: string) => void }) {
  if (!pages.length) return null;
  return (
    <div className="mt-8 border-t border-[#ebecf0] pt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Child pages in this section</h3>
        <span className="text-xs text-[#6b778c]">{pages.length} sub-page{pages.length === 1 ? "" : "s"}</span>
      </div>
      <p className="mt-1 text-xs text-[#6b778c]">Open a child page below.</p>
      <ul className="mt-3">
        {pages.map((item) => (
          <li key={item.id}>
            <button type="button" className="flex h-9 w-full items-center gap-2 text-left text-sm hover:text-[#0c66e4]" onClick={() => onOpen(item.id)}>
              <span className="text-[#6b778c]">{item.kind === "page" ? <FileText className="size-4" /> : item.kind === "folder" ? <Folder className="size-4" /> : <FolderOpen className="size-4" />}</span>
              <span className="truncate font-medium">{item.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Tree({ pages, parentId, pageId, closed, depth, canWrite, rowMenu, starred, onOpen, onToggle, onAdd, onMenu, onEdit, onRename, onCopy, onMove, onParent, onDelete, onStar, canArrange = false, carry = "", overId = "", onCarry, onOver, onPlace }: {
  pages: WikiPage[];
  parentId: string;
  pageId: string;
  closed: string[];
  depth: number;
  canWrite: boolean;
  rowMenu: string;
  starred: Set<string>;
  onOpen: (id: string) => void;
  onToggle: (id: string) => void;
  onAdd: (id: string, kind: "page" | "folder") => void;
  onMenu: (id: string) => void;
  onEdit: (id: string) => void;
  onRename: (page: WikiPage) => void;
  onCopy: (id: string) => void;
  onMove: (page: WikiPage) => void;
  onParent: (page: WikiPage) => void;
  onDelete: (id: string) => void;
  onStar: (id: string, on: boolean) => void;
  canArrange?: boolean;
  carry?: string;
  overId?: string;
  onCarry?: (id: string) => void;
  onOver?: (id: string) => void;
  onPlace?: (id: string, parentId: string) => void;
}) {
  const rows = pages.filter((page) => (page.parentId || "") === parentId).slice().sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0) || (a.title || "").localeCompare(b.title || ""));
  if (depth > 24) return null;
  return (
    <ul>
      {rows.map((page) => {
        const kids = pages.some((item) => item.parentId === page.id);
        const shut = closed.includes(page.id);
        const active = page.id === pageId;
        const movingPage = pages.find((item) => item.id === carry);
        const dropOk = Boolean(canArrange && movingPage && canHold(movingPage, page, pages));
        return (
          <li key={page.id} className="group relative">
            <div
              className={cn("flex h-8 items-center gap-1 rounded-md pr-1", active ? "bg-[#e9f2ff]" : "hover:bg-[#ebecf0]", overId === page.id && dropOk ? "ring-1 ring-inset ring-[#0c66e4]" : "")}
              style={{ paddingLeft: 6 + depth * 14 }}
              onDragOver={(event) => {
                if (!dropOk) return;
                event.preventDefault();
                onOver?.(page.id);
              }}
              onDragLeave={() => { if (overId === page.id) onOver?.(""); }}
              onDrop={(event) => {
                event.preventDefault();
                const id = carry || event.dataTransfer.getData("text/plain");
                const movingNow = pages.find((item) => item.id === id);
                onCarry?.("");
                onOver?.("");
                if (movingNow && canHold(movingNow, page, pages)) onPlace?.(id, page.id);
              }}
            >
              {kids ? (
                <button type="button" className="grid size-5 shrink-0 place-items-center text-[#44546f]" aria-label={shut ? "Expand" : "Collapse"} onClick={() => onToggle(page.id)}>{shut ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}</button>
              ) : <span className="size-5 shrink-0" />}
              <DocMark kind={page.kind} open={!shut && kids} />
              <button
                type="button"
                draggable={canArrange && page.kind !== "project"}
                className={cn("h-8 min-w-0 flex-1 truncate text-left text-sm", canArrange && page.kind !== "project" ? "cursor-grab" : "")}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", page.id);
                  event.dataTransfer.effectAllowed = "move";
                  onCarry?.(page.id);
                }}
                onDragEnd={() => { onCarry?.(""); onOver?.(""); }}
                onClick={() => onOpen(page.id)}
              >
                {page.title}
              </button>
              {page.kind === "page" && !page.published ? <span className="rounded bg-[#f1f2f4] px-1 text-[10px] text-[#626f86]">Draft</span> : null}
              <button type="button" className={cn("grid size-5 place-items-center", starred.has(page.id) ? "" : "hidden group-hover:grid")} aria-label={starred.has(page.id) ? "Unstar" : "Star"} onClick={() => onStar(page.id, !starred.has(page.id))}><Star className={cn("size-3.5", starred.has(page.id) ? "fill-[#e2b203] text-[#e2b203]" : "text-[#6b778c]")} /></button>
              {canWrite ? (
                <button type="button" className="hidden size-5 place-items-center text-[#44546f] group-hover:grid" aria-label={`Add inside ${page.title}`} onClick={() => onAdd(page.id, page.kind === "project" ? "folder" : "page")}>+</button>
              ) : null}
              <button type="button" className={cn("size-5 place-items-center text-[#44546f]", rowMenu === page.id ? "grid" : "hidden group-hover:grid")} aria-label={`Actions for ${page.title}`} onMouseDown={(event) => event.stopPropagation()} onClick={() => onMenu(page.id)}>···</button>
            </div>
            {rowMenu === page.id ? (
              <div className="absolute top-8 right-1 z-30 w-44 border border-[#dfe1e6] bg-white py-1 text-sm shadow-lg" onMouseDown={(event) => event.stopPropagation()}>
                {page.kind === "page" && canWrite ? <button type="button" className="block h-8 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={() => onEdit(page.id)}>Edit</button> : null}
                <button type="button" className="block h-8 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={() => onStar(page.id, !starred.has(page.id))}>{starred.has(page.id) ? "Unstar" : "Star"}</button>
                {canWrite ? <button type="button" className="block h-8 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={() => onRename(page)}>Rename</button> : null}
                <button type="button" className="block h-8 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={() => onCopy(page.id)}>Copy link</button>
                {canWrite && page.kind !== "project" ? <button type="button" className="block h-8 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={() => onMove(page)}>Move</button> : null}
                {canWrite && page.kind !== "project" ? <button type="button" className="block h-8 w-full px-3 text-left hover:bg-[#f1f2f4]" onClick={() => onParent(page)}>Parent folder</button> : null}
                {canWrite ? <button type="button" className="block h-8 w-full border-t border-[#ebecf0] px-3 text-left text-[#ae2e24] hover:bg-[#f1f2f4]" onClick={() => onDelete(page.id)}>Delete</button> : null}
              </div>
            ) : null}
            {kids && !shut ? (
              <Tree pages={pages} parentId={page.id} pageId={pageId} closed={closed} depth={depth + 1} canWrite={canWrite} rowMenu={rowMenu} starred={starred} onOpen={onOpen} onToggle={onToggle} onAdd={onAdd} onMenu={onMenu} onEdit={onEdit} onRename={onRename} onCopy={onCopy} onMove={onMove} onParent={onParent} onDelete={onDelete} onStar={onStar} canArrange={canArrange} carry={carry} overId={overId} onCarry={onCarry} onOver={onOver} onPlace={onPlace} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function SideGroup({ title, count, open, onToggle, children }: { title: string; count: number; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="px-2 pt-2">
      <button type="button" className="flex h-7 w-full items-center gap-1 px-1 text-left text-xs font-semibold text-[#44546f]" onClick={onToggle}>
        {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        {title}
        <span className="text-[#6b778c]">{count}</span>
      </button>
      {open ? <div>{children}</div> : null}
    </div>
  );
}

function MarkRow({ item, starred, onOpen, onStar }: { item: WikiPage; starred: boolean; onOpen: () => void; onStar: () => void }) {
  return (
    <div className="group flex h-8 items-center gap-1 rounded px-1 hover:bg-[#ebecf0]">
      <button type="button" className="flex h-8 min-w-0 flex-1 items-center gap-1.5 text-left text-sm" onClick={onOpen}>
        <DocMark kind={item.kind} open={false} />
        <span className="truncate">{item.title}</span>
      </button>
      <button type="button" className="grid size-5 place-items-center" aria-label={starred ? "Unstar" : "Star"} onClick={onStar}>
        <Star className={cn("size-3.5", starred ? "fill-[#e2b203] text-[#e2b203]" : "text-[#6b778c]")} />
      </button>
    </div>
  );
}

function DocMark({ kind, open }: { kind: string; open: boolean }) {
  if (kind === "folder") return open ? <FolderOpen className="size-4 shrink-0 text-[#b38600]" aria-hidden /> : <Folder className="size-4 shrink-0 text-[#b38600]" aria-hidden />;
  if (kind === "page") return <FileText className="size-4 shrink-0 text-[#44546f]" aria-hidden />;
  return <Layers className="size-4 shrink-0 text-[#44546f]" aria-hidden />;
}

function SpaceMark() {
  return (
    <svg viewBox="0 0 14 14" className="size-4 shrink-0 text-[#172b4d]" fill="none" aria-hidden>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M8.73005 2.21004C10.8201 0.800042 12.5601 0.150042 13.2001 0.800042c1 0.999998 -1.04 4.559998 -4.44005 7.999998 -3.4 3.43996 -7 5.43996 -7.999998 4.43996 -0.657468 -0.6574 -0.020115 -2.4554 1.491208 -4.59179" />
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M5.43958 11.754c0.50324 0.1629 1.02975 0.2462 1.56042 0.246 0.8379 0.0005 1.6625 -0.2095 2.39804 -0.6109 0.73556 -0.4013 1.35846 -0.981 1.81146 -1.68594 0.453 -0.70489 0.7215 -1.51232 0.7811 -2.3481 0.0475 -0.66806 -0.0397 -1.3371 -0.2547 -1.96785" />
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M3.00001 10c-0.72215 -0.96285 -1.07274 -2.15389 -0.98742 -3.35444 0.08532 -1.20055 0.60083 -2.33003 1.45188 -3.18109 0.85106 -0.85105 1.98054 -1.36656 3.18109 -1.45188 1.20055 -0.08532 2.39159 0.26527 3.35444 0.98742" />
    </svg>
  );
}

function stampHeadings(html: string) {
  let index = 0;
  return html.replace(/<h([1-3])([^>]*)>/gi, (_match, level: string, rest: string) => {
    const id = `doc-h-${index}`;
    index += 1;
    const clean = rest.replace(/\sid="[^"]*"/i, "");
    return `<h${level} id="${id}"${clean}>`;
  });
}

function outlineOf(html: string) {
  const found: { id: string; text: string; level: number }[] = [];
  const pattern = /<h([1-3])[^>]*id="([^"]+)"[^>]*>(.*?)<\/h\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    const text = match[3].replace(/<[^>]+>/g, "").trim();
    if (text) found.push({ id: match[2], text, level: Number(match[1]) });
  }
  return found;
}

function canHold(moving: WikiPage, item: WikiPage, pages: WikiPage[]) {
  if (item.id === moving.id) return false;
  const blocked = new Set([moving.id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const page of pages) {
      if (blocked.has(page.parentId) && !blocked.has(page.id)) {
        blocked.add(page.id);
        grew = true;
      }
    }
  }
  if (blocked.has(item.id)) return false;
  if (moving.kind === "page") return item.kind === "folder" || item.kind === "page";
  if (moving.kind === "folder") return item.kind === "folder" || item.kind === "project";
  return false;
}

function folderSeat(page: WikiPage, pages: WikiPage[]) {
  let parentId = page.parentId || "";
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = pages.find((item) => item.id === parentId);
    if (!parent) return "";
    if (parent.kind === "folder" || parent.kind === "project") return parent.id;
    parentId = parent.parentId || "";
  }
  return "";
}

function placeOf(page: WikiPage | null, _pages: WikiPage[]) {
  if (!page) return { parentId: "", where: "space" as const };
  if (page.kind === "project") return { parentId: page.id, where: "project" as const };
  if (page.kind === "folder") return { parentId: page.id, where: "folder" as const };
  return { parentId: page.id, where: "page" as const };
}

function trail(pages: WikiPage[], page: WikiPage): WikiPage[] {
  const found: WikiPage[] = [];
  let current: WikiPage | undefined = page;
  const guard = new Set<string>();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    found.unshift(current);
    current = pages.find((item) => item.id === current?.parentId);
  }
  return found;
}

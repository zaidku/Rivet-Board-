import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import type { Item, Shot } from "@/lib/work/model";
import { entityPath, readEntityKey } from "@/lib/work/entity";

const FONTS = ["Arial", "Georgia", "Tahoma", "Times New Roman", "Verdana", "Courier New"];
const SIZES = ["12px", "14px", "16px", "18px", "24px", "32px"];
const MARKS = ["©", "®", "™", "—", "–", "•", "§", "€", "£", "¥", "“", "”"];

export function DescriptionEditor(props: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  shots?: Shot[];
  onImage?: (dataUrl: string) => Promise<Shot | null>;
}) {
  return <RichDescription {...props} />;
}

export function pastedName(file: File) {
  if (/\.[a-z0-9]+$/i.test(file.name)) return file.name;
  const kind = file.type.split("/")[1]?.replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "") || "png";
  return `paste.${kind}`;
}

export function clipboardImages(data: DataTransfer) {
  const found: File[] = [];
  const seen = new Set<string>();
  const take = (file: File | null) => {
    if (!file) return;
    const image = file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(file.name);
    if (!image) return;
    const key = `${file.name}:${file.size}:${file.type}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push(file);
  };
  for (const file of data.files) take(file);
  for (const item of data.items) {
    if (item.kind === "file" && (item.type.startsWith("image/") || item.type === "")) take(item.getAsFile());
  }
  if (!found.length) {
    const html = data.getData("text/html");
    const pattern = /src=["'](data:image\/(png|jpeg|jpg|gif|webp);base64,[^"']+)["']/gi;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(html))) {
      const kind = match[2] === "jpg" ? "jpeg" : match[2];
      const raw = match[1].split(",")[1] ?? "";
      try {
        const binary = atob(raw);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
        take(new File([bytes], `paste.${kind === "jpeg" ? "jpg" : kind}`, { type: `image/${kind}` }));
      } catch {
        // A broken clipboard image is skipped.
      }
    }
  }
  return found;
}

export function RichDescription({
  value,
  onChange,
  onDone,
  onPasteFile,
  onImage,
}: {
  value: string;
  onChange: (value: string) => void;
  onDone?: () => void;
  disabled?: boolean;
  shots?: Shot[];
  onImage?: (dataUrl: string) => Promise<Shot | null>;
  onPasteFile?: (file: File) => Promise<{ id: string; name: string; mime: string } | null>;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const saved = useRef<Range | null>(null);
  const [clean, setClean] = useState(true);
  const [pasteError, setPasteError] = useState("");
  const [marks, setMarks] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [grid, setGrid] = useState({ rows: 0, cols: 0 });

  useEffect(() => {
    const node = editor.current;
    if (!node) return;
    if (isHtml(value)) node.innerHTML = sanitizeHtml(value);
    else node.textContent = value;
    document.execCommand("styleWithCSS", false, "true");
  }, []);

  function remember() {
    const selection = window.getSelection();
    if (!editor.current || !selection || selection.rangeCount === 0) return;
    if (!editor.current.contains(selection.anchorNode)) return;
    saved.current = selection.getRangeAt(0).cloneRange();
  }

  function restore() {
    editor.current?.focus();
    const selection = window.getSelection();
    if (!selection || !saved.current) return;
    selection.removeAllRanges();
    selection.addRange(saved.current);
  }

  function publish() {
    const html = sanitizeHtml(editor.current?.innerHTML ?? "");
    onChange(html);
    setClean(false);
  }

  function run(command: string, arg?: string) {
    restore();
    document.execCommand(command, false, arg);
    publish();
    remember();
  }

  function applySize(size: string) {
    restore();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
    const span = document.createElement("span");
    span.style.fontSize = size;
    const range = selection.getRangeAt(0);
    span.appendChild(range.extractContents());
    range.insertNode(span);
    publish();
    remember();
  }

  function insert(html: string) {
    restore();
    document.execCommand("insertHTML", false, html);
    publish();
    remember();
  }

  function link() {
    const raw = window.prompt("Item number, such as #77, or a web address", "#");
    if (!raw) return;
    const key = readEntityKey(raw);
    if (key) {
      run("createLink", entityPath(key));
      return;
    }
    if (/^https?:\/\//i.test(raw)) run("createLink", raw);
  }

  function image() {
    const url = window.prompt("Image address", "https://");
    if (!url || !/^https?:\/\//i.test(url)) return;
    insert(`<img src="${url.replace(/"/g, "")}" alt="">`);
  }

  function currentCell() {
    const selection = window.getSelection();
    let node = selection?.anchorNode ?? null;
    let el = node instanceof Element ? node : node?.parentElement ?? null;
    while (el && el !== editor.current) {
      if (el.tagName === "TD" || el.tagName === "TH") return el as HTMLTableCellElement;
      el = el.parentElement;
    }
    return null;
  }

  function placeCaret(cell: HTMLElement) {
    const range = document.createRange();
    range.selectNodeContents(cell);
    range.collapse(true);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  function insertTable(rows: number, cols: number) {
    restore();
    const table = document.createElement("table");
    const body = document.createElement("tbody");
    for (let row = 0; row < rows; row += 1) {
      const line = document.createElement("tr");
      for (let col = 0; col < cols; col += 1) {
        const cell = document.createElement(row === 0 ? "th" : "td");
        cell.appendChild(document.createElement("br"));
        line.appendChild(cell);
      }
      body.appendChild(line);
    }
    table.appendChild(body);
    const selection = window.getSelection();
    const host = editor.current;
    if (host && selection && selection.rangeCount > 0 && host.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(table);
    } else {
      host?.appendChild(table);
    }
    const first = table.querySelector("th, td");
    if (first instanceof HTMLElement) placeCaret(first);
    publish();
    setTableOpen(false);
  }

  function addRow(from?: HTMLTableCellElement | null) {
    const cell = from ?? currentCell();
    const row = cell?.parentElement;
    if (!row || row.tagName !== "TR") return null;
    const next = document.createElement("tr");
    for (let index = 0; index < row.children.length; index += 1) {
      const fresh = document.createElement("td");
      fresh.appendChild(document.createElement("br"));
      next.appendChild(fresh);
    }
    row.after(next);
    publish();
    return next;
  }

  function addColumn() {
    const cell = currentCell();
    const row = cell?.parentElement;
    const table = row?.closest("table");
    if (!cell || !row || !table) return;
    const index = [...row.children].indexOf(cell);
    table.querySelectorAll("tr").forEach((line) => {
      const fresh = document.createElement(line.querySelector("th") && line === table.querySelector("tr") ? "th" : "td");
      fresh.appendChild(document.createElement("br"));
      const target = line.children[index];
      if (target) target.after(fresh);
      else line.appendChild(fresh);
    });
    publish();
    setTableOpen(false);
  }

  function deleteRow() {
    const cell = currentCell();
    const row = cell?.parentElement;
    const table = row?.closest("table");
    if (!row || !table) return;
    if (table.querySelectorAll("tr").length <= 1) table.remove();
    else row.remove();
    publish();
    setTableOpen(false);
  }

  function deleteColumn() {
    const cell = currentCell();
    const row = cell?.parentElement;
    const table = row?.closest("table");
    if (!cell || !row || !table) return;
    const index = [...row.children].indexOf(cell);
    if (row.children.length <= 1) table.remove();
    else table.querySelectorAll("tr").forEach((line) => line.children[index]?.remove());
    publish();
    setTableOpen(false);
  }

  function onEditorKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const cell = currentCell();
    if (!cell || !editor.current) return;
    if (event.key === "Tab") {
      event.preventDefault();
      const list = [...editor.current.querySelectorAll<HTMLTableCellElement>("td, th")].filter((item) => item.closest("table") === cell.closest("table"));
      const index = list.indexOf(cell);
      const next = event.shiftKey ? list[index - 1] : list[index + 1];
      if (next) placeCaret(next);
      else if (!event.shiftKey) {
        const created = addRow(cell);
        const fresh = created?.querySelector("td");
        if (fresh instanceof HTMLElement) placeCaret(fresh);
      }
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      document.execCommand("insertLineBreak");
      publish();
    }
  }

  return (
    <div className="rounded-sm border border-line bg-white text-black">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-[#e4e6e8] bg-[#f6f7f8] px-1 py-1">
        <Tool label="Cut" onClick={() => run("cut")}><Scissors /></Tool>
        <Tool label="Copy" onClick={() => run("copy")}><CopyIcon /></Tool>
        <Tool label="Paste" onClick={() => run("paste")}><Paste /></Tool>
        <Bar />
        <Tool label="Bold" onClick={() => run("bold")}><b>B</b></Tool>
        <Tool label="Italic" onClick={() => run("italic")}><i>I</i></Tool>
        <Tool label="Underline" onClick={() => run("underline")}><u>U</u></Tool>
        <Tool label="Strike" onClick={() => run("strikeThrough")}><s>S</s></Tool>
        <Bar />
        <Tool label="Subscript" onClick={() => run("subscript")}><span>x<sub>2</sub></span></Tool>
        <Tool label="Superscript" onClick={() => run("superscript")}><span>x<sup>2</sup></span></Tool>
        <Bar />
        <Tool label="Bulleted list" onClick={() => run("insertUnorderedList")}><ListIcon /></Tool>
        <Tool label="Numbered list" onClick={() => run("insertOrderedList")}><NumList /></Tool>
        <Tool label="Outdent" onClick={() => run("outdent")}><span>⇤</span></Tool>
        <Tool label="Indent" onClick={() => run("indent")}><span>⇥</span></Tool>
        <Bar />
        <Tool label="Align left" onClick={() => run("justifyLeft")}><Align left /></Tool>
        <Tool label="Align center" onClick={() => run("justifyCenter")}><Align center /></Tool>
        <Tool label="Align right" onClick={() => run("justifyRight")}><Align right /></Tool>
        <Tool label="Justify" onClick={() => run("justifyFull")}><Align full /></Tool>
        <Bar />
        <Tool label="Link" onClick={link}><LinkIcon /></Tool>
        <Tool label="Code" onClick={() => insert("<pre><code>code</code></pre>")}><span>{"</>"}</span></Tool>
        <Tool label="Image" onClick={image}><ImageIcon /></Tool>
        <div className="relative">
          <Tool label="Table" onClick={() => { setMarks(false); setTableOpen((open) => !open); setGrid({ rows: 0, cols: 0 }); }}><TableIcon /></Tool>
          {tableOpen ? (
            <div className="absolute top-full left-0 z-30 mt-1 w-56 rounded-sm border border-[#d5d8dc] bg-white p-2 text-xs text-[#222] shadow-lg">
              <p className="mb-1 text-[#66707a]">{grid.rows > 0 ? `${grid.rows} × ${grid.cols}` : "Choose rows and columns"}</p>
              <div className="grid grid-cols-6 gap-1" onMouseLeave={() => setGrid({ rows: 0, cols: 0 })}>
                {Array.from({ length: 36 }, (_, index) => {
                  const row = Math.floor(index / 6) + 1;
                  const col = (index % 6) + 1;
                  const on = row <= grid.rows && col <= grid.cols;
                  return (
                    <button
                      key={index}
                      type="button"
                      aria-label={`${row} by ${col}`}
                      className={`grid h-5 w-5 border ${on ? "border-[#1d6fbf] bg-[#d6e8f8]" : "border-[#d5d8dc] bg-white"}`}
                      onMouseEnter={() => setGrid({ rows: row, cols: col })}
                      onMouseDown={(event) => { event.preventDefault(); insertTable(row, col); }}
                    />
                  );
                })}
              </div>
              <p className="mt-2 text-[#66707a]">Put the cursor in a cell, then:</p>
              <div className="mt-1 grid grid-cols-2 gap-1">
                <button type="button" className="grid h-7 justify-start px-1 text-left hover:bg-[#f3f4f6]" onMouseDown={(event) => { event.preventDefault(); addRow(); setTableOpen(false); }}>Add row</button>
                <button type="button" className="grid h-7 justify-start px-1 text-left hover:bg-[#f3f4f6]" onMouseDown={(event) => { event.preventDefault(); addColumn(); }}>Add column</button>
                <button type="button" className="grid h-7 justify-start px-1 text-left hover:bg-[#f3f4f6]" onMouseDown={(event) => { event.preventDefault(); deleteRow(); }}>Delete row</button>
                <button type="button" className="grid h-7 justify-start px-1 text-left hover:bg-[#f3f4f6]" onMouseDown={(event) => { event.preventDefault(); deleteColumn(); }}>Delete column</button>
              </div>
            </div>
          ) : null}
        </div>
        <Tool label="Line" onClick={() => run("insertHorizontalRule")}>—</Tool>
        <select className="ml-1 h-7 rounded-sm border border-[#d5d8dc] bg-white px-1 text-xs" aria-label="Heading" defaultValue="H1" onChange={(event) => run("formatBlock", event.target.value)}>
          <option value="H1">Heading 1</option>
          <option value="H2">Heading 2</option>
          <option value="H3">Heading 3</option>
          <option value="P">Paragraph</option>
        </select>
        <select className="h-7 rounded-sm border border-[#d5d8dc] bg-white px-1 text-xs" aria-label="Font" defaultValue="" onChange={(event) => { if (event.target.value) run("fontName", event.target.value); }}>
          <option value="">Select font</option>
          {FONTS.map((font) => <option key={font} value={font}>{font}</option>)}
        </select>
        <select className="h-7 rounded-sm border border-[#d5d8dc] bg-white px-1 text-xs" aria-label="Size" defaultValue="" onChange={(event) => { if (event.target.value) applySize(event.target.value); }}>
          <option value="">Select size</option>
          {SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-0.5 border-b border-[#e4e6e8] bg-[#f6f7f8] px-1 py-1">
        <label className="grid h-7 cursor-pointer place-items-center px-1 text-sm font-semibold text-[#c43b3b]" title="Text color">
          A
          <input className="sr-only" type="color" aria-label="Text color" onChange={(event) => run("foreColor", event.target.value)} />
        </label>
        <label className="grid h-7 cursor-pointer place-items-center px-1" title="Highlight">
          <span className="bg-[#ffe08a] px-1 text-sm font-semibold">A</span>
          <input className="sr-only" type="color" aria-label="Highlight" defaultValue="#ffe08a" onChange={(event) => run("hiliteColor", event.target.value)} />
        </label>
        <Tool label="Clear formatting" onClick={() => run("removeFormat")}><span className="line-through">T</span></Tool>
        <Tool label="Quote" onClick={() => run("formatBlock", "BLOCKQUOTE")}>”</Tool>
        <Tool label="Inline code" onClick={() => insert("<code>code</code>")}>{"<>"}</Tool>
        <div className="relative">
          <Tool label="Symbols" onClick={() => setMarks((open) => !open)}>{"{;}"}</Tool>
          {marks ? (
            <div className="absolute top-full left-0 z-20 mt-1 grid w-40 grid-cols-6 gap-1 rounded-sm border border-line bg-white p-1 shadow-lg">
              {MARKS.map((mark) => (
                <button key={mark} type="button" className="h-7 hover:bg-[#f3f4f6]" onMouseDown={(event) => { event.preventDefault(); insert(mark); setMarks(false); }}>{mark}</button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div
        ref={editor}
        className="rivet-doc min-h-80 overflow-x-auto px-4 py-3 text-sm focus:outline-none"
        contentEditable
        role="textbox"
        aria-label="Description"
        onInput={publish}
        onMouseUp={remember}
        onKeyUp={remember}
        onKeyDown={onEditorKeyDown}
        onPaste={(event) => {
          const list = clipboardImages(event.clipboardData);
          if (!list.length) return;
          event.preventDefault();
          if (!onPasteFile && !onImage) {
            setPasteError("This description cannot store a screenshot yet.");
            return;
          }
          setPasteError("");
          void (async () => {
            try {
              editor.current?.focus();
              restore();
              for (const file of list) {
                const named = new File([file], pastedName(file), { type: file.type || "image/png" });
                if (onPasteFile) {
                  const saved = await onPasteFile(named);
                  if (!saved) {
                    setPasteError("That screenshot did not save.");
                    continue;
                  }
                  const href = `/api/files/${saved.id}`;
                  const name = saved.name.replace(/"/g, "");
                  const html = saved.mime.startsWith("image/")
                    ? `<img src="${href}" alt="${name}">`
                    : `<a href="${href}">${name}</a> `;
                  document.execCommand("insertHTML", false, html);
                  continue;
                }
                const shot = await onImage?.(await shrinkShot(named));
                if (!shot) {
                  setPasteError("That screenshot did not save.");
                  continue;
                }
                document.execCommand("insertHTML", false, `<img src="shot:${shot.id}" alt="">`);
              }
              publish();
            } catch (error) {
              setPasteError(error instanceof Error ? error.message : "That screenshot did not save.");
            }
          })();
        }}
      />
      {pasteError ? <p className="border-t border-[#e4e6e8] px-3 py-2 text-xs text-[#ae2e24]">{pasteError}</p> : null}
      {onDone ? (
        <div className="flex items-center gap-3 border-t border-[#e4e6e8] px-2 py-2">
          <button type="button" className="h-8 rounded-sm bg-[#1d6fbf] px-3 text-sm font-semibold text-white" onClick={onDone}>Done</button>
          <span className="text-xs text-[#66707a]">{clean ? "All changes saved" : "Unsaved changes"}</span>
        </div>
      ) : null}
    </div>
  );
}

function Tool({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="grid h-7 min-w-7 place-items-center rounded-sm px-1 text-xs text-[#222] hover:bg-white"
      onMouseDown={(event) => {
        event.preventDefault();
        onClick();
      }}
    >
      {children}
    </button>
  );
}

function Bar() {
  return <span className="mx-1 h-5 w-px bg-[#d5d8dc]" aria-hidden />;
}

function Scissors() {
  return <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><circle cx="4" cy="4" r="2" fill="none" stroke="currentColor" /><circle cx="4" cy="12" r="2" fill="none" stroke="currentColor" /><path d="M6 5.5 14 12M6 10.5 14 4" stroke="currentColor" /></svg>;
}
function CopyIcon() {
  return <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><rect x="5" y="5" width="8" height="8" fill="none" stroke="currentColor" /><path d="M3 11V3h8" fill="none" stroke="currentColor" /></svg>;
}
function Paste() {
  return <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><rect x="4" y="3" width="8" height="11" fill="none" stroke="currentColor" /><path d="M6 3V2h4v1" fill="none" stroke="currentColor" /></svg>;
}
function ListIcon() {
  return <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><path d="M2 4h1M5 4h9M2 8h1M5 8h9M2 12h1M5 12h9" stroke="currentColor" /></svg>;
}
function NumList() {
  return <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><path d="M6 4h8M6 8h8M6 12h8" stroke="currentColor" /><path d="M2 3.5h1.2V6M2 8h1.4l-1.4 2h1.6" fill="none" stroke="currentColor" /></svg>;
}
function Align({ left, center, right, full }: { left?: boolean; center?: boolean; right?: boolean; full?: boolean }) {
  const widths = full ? ["12", "12", "12"] : right ? ["8", "12", "6"] : center ? ["8", "12", "8"] : ["12", "9", "11"];
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
      {widths.map((width, index) => {
        const y = 4 + index * 4;
        const x = left ? 2 : right ? 14 - Number(width) : 8 - Number(width) / 2;
        return <path key={index} d={`M${x} ${y}h${width}`} stroke="currentColor" />;
      })}
    </svg>
  );
}
function LinkIcon() {
  return <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><path d="M6.5 9.5 9.5 6.5M7 5l1-1a2.2 2.2 0 0 1 3 3l-1 1M9 11l-1 1a2.2 2.2 0 0 1-3-3l1-1" fill="none" stroke="currentColor" /></svg>;
}
function ImageIcon() {
  return <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><rect x="2" y="3" width="12" height="10" fill="none" stroke="currentColor" /><circle cx="6" cy="7" r="1" /><path d="M3 12l3-3 2 2 2-2 3 3" fill="none" stroke="currentColor" /></svg>;
}
function TableIcon() {
  return <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><rect x="2" y="3" width="12" height="10" fill="none" stroke="currentColor" /><path d="M2 7h12M2 11h12M6 3v10M10 3v10" stroke="currentColor" /></svg>;
}

export function DescriptionView({ value, shots, items = [], onOpen }: { value: string; shots: Shot[]; items?: Item[]; onOpen?: (id: string) => void }) {
  if (!value.trim()) return <p className="text-sm text-faint">No description.</p>;
  if (isHtml(value)) {
    return (
      <div
        className="rivet-doc text-sm"
        onClick={(event) => followEntity(event, onOpen)}
        dangerouslySetInnerHTML={{ __html: hydrateShots(sanitizeHtml(linkBareItems(value, items)), shots) }}
      />
    );
  }
  const parts = value.split(/```/);
  return (
    <div className="space-y-2 text-sm">
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <pre key={index} className="overflow-x-auto rounded-sm border border-line bg-subtle p-3 font-mono text-sm whitespace-pre-wrap">
            <span className="mb-1 block text-right text-[10px] text-faint">code</span>
            {part.replace(/^\n|\n$/g, "")}
          </pre>
        ) : (
          <div key={index} className="space-y-2">
            {part.split("\n").map((line, lineIndex) => (
              <p key={lineIndex}>{renderLine(line, shots, items, onOpen, `${index}-${lineIndex}`)}</p>
            ))}
          </div>
        ),
      )}
    </div>
  );
}

function isHtml(value: string) {
  return /<\s*(p|div|h1|h2|h3|ul|ol|br|span|font|b|strong|i|em|u|s|table|blockquote|pre|hr|img|a)\b/i.test(value);
}

function hydrateShots(html: string, shots: Shot[]) {
  return html.replace(/src="shot:([^"]+)"/g, (_match, id: string) => {
    const shot = shots.find((item) => item.id === id);
    return shot ? `src="${shot.dataUrl}"` : `alt="image"`;
  });
}

export function sanitizeHtml(html: string) {
  if (typeof document === "undefined") return "";
  const root = document.createElement("div");
  root.innerHTML = html;
  clean(root);
  return root.innerHTML;
}

function clean(node: Element) {
  const allowed = new Set(["P", "DIV", "BR", "B", "STRONG", "I", "EM", "U", "S", "STRIKE", "SUB", "SUP", "UL", "OL", "LI", "H1", "H2", "H3", "A", "BLOCKQUOTE", "PRE", "CODE", "SPAN", "FONT", "HR", "TABLE", "TBODY", "THEAD", "TR", "TD", "TH", "IMG"]);
  [...node.children].forEach((child) => {
    if (!allowed.has(child.tagName)) {
      child.replaceWith(document.createTextNode(child.textContent ?? ""));
      return;
    }
    [...child.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name === "style") {
        const style = safeStyle(attr.value);
        if (style) child.setAttribute("style", style);
        else child.removeAttribute("style");
        return;
      }
      if (!["href", "src", "alt", "colspan", "rowspan", "face", "size", "color"].includes(name)) child.removeAttribute(attr.name);
    });
    if (child.tagName === "A") {
      const href = child.getAttribute("href") ?? "";
      const key = readEntityKey(href);
      if (key) {
        child.setAttribute("href", entityPath(key));
        child.removeAttribute("target");
      } else if (/^https?:|^mailto:/i.test(href)) {
        child.setAttribute("rel", "noreferrer");
        child.setAttribute("target", "_blank");
      } else if (/^\/api\/files\/[A-Za-z0-9-]+$/.test(href)) {
        child.setAttribute("rel", "noreferrer");
        child.setAttribute("target", "_blank");
      } else child.removeAttribute("href");
    }
    if (child.tagName === "IMG") {
      const src = child.getAttribute("src") ?? "";
      if (!/^https?:|^shot:|^\/api\/files\//i.test(src)) child.removeAttribute("src");
    }
    clean(child);
  });
}

function safeStyle(value: string) {
  const kept: string[] = [];
  for (const part of value.split(";")) {
    const [rawKey, ...rest] = part.split(":");
    if (!rawKey || rest.length === 0) continue;
    const key = rawKey.trim().toLowerCase();
    const val = rest.join(":").trim();
    if (!["color", "background-color", "font-size", "font-family", "text-align", "text-decoration"].includes(key)) continue;
    if (/url|expression|javascript/i.test(val)) continue;
    kept.push(`${key}: ${val}`);
  }
  return kept.join("; ");
}

function renderLine(line: string, shots: Shot[], items: Item[], onOpen: ((id: string) => void) | undefined, key: string): ReactNode {
  if (line.startsWith("# ")) return <span className="text-xl font-semibold">{renderInline(line.slice(2), shots, items, onOpen, key)}</span>;
  if (line.startsWith("## ")) return <span className="text-lg font-semibold">{renderInline(line.slice(3), shots, items, onOpen, key)}</span>;
  return renderInline(line, shots, items, onOpen, key);
}

function linkBareItems(html: string, items: Item[]) {
  return html.replace(/(^|>)([^<]+)/g, (full, start: string, text: string, offset: number) => {
    if (/<a\b[^>]*>$/i.test(html.slice(0, offset + start.length))) return full;
    const linked = text.replace(/#(\d+)\b|(?:https?:\/\/[^\s<]*)?\/entity\/([A-Za-z0-9-]+)/g, (bit, hashNum: string, pathKey: string) => {
      const key = hashNum || pathKey;
      const item = items.find((entry) => entry.id === key || String(entry.num) === key);
      const label = item ? `#${item.num}` : bit.startsWith("#") ? bit : key;
      return `<a href="${entityPath(item?.id ?? key)}">${label}</a>`;
    });
    return start + linked;
  });
}

function renderInline(text: string, shots: Shot[], items: Item[], onOpen: ((id: string) => void) | undefined, key: string): ReactNode[] {
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|\{\{(12|14|18|24)\}\}([\s\S]*?)\{\{\/\}\}|!\[([^\]]*)\]\(shot:([^)]+)\)/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  let match = pattern.exec(text);
  let index = 0;
  while (match) {
    if (match.index > last) nodes.push(...textLinks(text.slice(last, match.index), items, onOpen, `${key}-${index}-pre`));
    if (match[1]) nodes.push(<strong key={`${key}-${index}`}>{match[1]}</strong>);
    else if (match[2]) nodes.push(<em key={`${key}-${index}`}>{match[2]}</em>);
    else if (match[3]) nodes.push(<span key={`${key}-${index}`} className={sizeClass(match[3])}>{match[4]}</span>);
    else if (match[6]) {
      const shot = shots.find((item) => item.id === match?.[6]);
      nodes.push(
        shot ? (
          <span key={`${key}-${index}`} className="my-2 block">
            <img src={shot.dataUrl} alt={match[5] || ""} className="max-h-64 rounded-sm border border-line" />
            <span className="mt-1 block text-xs text-faint">{match[5]}</span>
          </span>
        ) : (
          <span key={`${key}-${index}`} className="text-xs text-faint">{match[5] || "image"}</span>
        ),
      );
    }
    last = match.index + match[0].length;
    index += 1;
    match = pattern.exec(text);
  }
  if (last < text.length) nodes.push(...textLinks(text.slice(last), items, onOpen, `${key}-end`));
  return nodes;
}

function textLinks(text: string, items: Item[], onOpen: ((id: string) => void) | undefined, key: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /#(\d+)\b|\/entity\/([A-Za-z0-9-]+)/g;
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    const keyId = match[1] || match[2];
    const item = items.find((entry) => entry.id === keyId || String(entry.num) === keyId);
    const href = entityPath(item?.id ?? keyId);
    parts.push(
      <a
        key={`${key}-${index}`}
        href={href}
        className="text-[#1d6fbf] hover:underline"
        onClick={(event) => followEntity(event, onOpen)}
      >
        {item ? `#${item.num} ${item.title}` : `#${keyId}`}
      </a>,
    );
    last = at + match[0].length;
    index += 1;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function followEntity(event: MouseEvent<HTMLElement>, onOpen?: (id: string) => void) {
  if (!onOpen) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  const anchor = (event.target as HTMLElement).closest("a");
  if (!anchor) return;
  const key = readEntityKey(anchor.getAttribute("href") ?? "");
  if (!key) return;
  event.preventDefault();
  onOpen(key);
}

function sizeClass(size: string) {
  if (size === "12") return "text-xs";
  if (size === "18") return "text-lg";
  if (size === "24") return "text-2xl";
  return "text-sm";
}

export function shrinkShot(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const max = 960;
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not read that image"));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      let quality = 0.6;
      let dataUrl = canvas.toDataURL("image/jpeg", quality);
      while (dataUrl.length > 100000 && quality > 0.35) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL("image/jpeg", quality);
      }
      if (dataUrl.length > 120000) reject(new Error("That screenshot is still too large"));
      else resolve(dataUrl);
    };
    image.onerror = () => reject(new Error("Could not read that image"));
    image.src = url;
  });
}

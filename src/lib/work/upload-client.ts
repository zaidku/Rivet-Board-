export async function pushFile(id: string, file: File) {
  const response = await fetch(`/api/files/${id}`, {
    method: "POST",
    headers: { "content-type": file.type || "application/octet-stream" },
    body: file,
    credentials: "same-origin",
  });
  const payload = (await response.json().catch(() => null)) as { error?: string; file?: { id: string; name: string; mime: string }; files?: { id: string; name: string; size: number; mime: string }[] } | null;
  if (!response.ok || !payload?.file) throw new Error(payload?.error || "That screenshot did not save.");
  return payload;
}

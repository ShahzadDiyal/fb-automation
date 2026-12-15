"use client";

import { useMemo, useRef, useState } from "react";
import {
  Badge, Card, Empty, Shimmer, Spinner, api, btnDanger, btnGhost, btnPrimary, inputCls, labelCls, useBusy, usePolling, waitMinVisible,
} from "@/components/ui";

interface MediaItem {
  id: string;
  originalName: string;
  mime: string;
  size: number;
  tag: string;
  createdAt: string;
}

export default function MediaPage() {
  const { data, error, reload } = usePolling<{ media: MediaItem[] }>("/api/media");
  const [tag, setTag] = useState("sofas");
  const [filter, setFilter] = useState("all");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, run } = useBusy();
  const fileRef = useRef<HTMLInputElement>(null);

  const tags = useMemo(
    () => Array.from(new Set((data?.media ?? []).map((m) => m.tag))).sort(),
    [data]
  );
  const visible = (data?.media ?? []).filter((m) => filter === "all" || m.tag === filter);

  async function uploadChunk(chunk: File[]) {
    const form = new FormData();
    form.append("tag", tag.trim() || "general");
    // File naam me ' ya khaas characters hon to server ka security
    // filter 403 de deta hai — bhejne se pehle naam saaf kar dein,
    // asal naam sirf extension ke saath mehfooz rehta hai.
    chunk.forEach((f, i) => {
      const ext = (f.name.match(/\.[a-zA-Z0-9]+$/)?.[0] ?? ".jpg").toLowerCase();
      const safe = f.name
        .replace(/\.[a-zA-Z0-9]+$/, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60) || `image-${Date.now()}-${i}`;
      form.append("files", new File([f], `${safe}${ext}`, { type: f.type }));
    });
    const res = await fetch("/api/media", { method: "POST", body: form });
    const text = await res.text();
    let json: { added?: string[]; duplicates?: string[]; rejected?: string[]; error?: string } = {};
    try {
      json = JSON.parse(text) as typeof json;
    } catch {
      throw new Error(`Server ne upload roka (${res.status}).`);
    }
    if (!res.ok) throw new Error(json.error ?? `Upload failed (${res.status})`);
    return json;
  }

  async function upload(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    setUploading(true);
    const startedAt = Date.now();
    setNotice(null);
    // Saari images aik hi request me bhejne par server (Hostinger) bari
    // request 403 se rok deta tha — 4-5 se zyada images fail ho jati
    // theen. Ab images size ke hisaab se chhote chunks me bheji jati
    // hain (max ~4 MB ya 8 files per request, bari image akeli jati
    // hai); chunks ke darmiyan halka sa waqfa server ke rate filter
    // ko trigger nahi karta. Koi chunk fail ho to uski images aik aik
    // karke dobara try hoti hain (aik retry waqfe ke saath), baqi
    // upload rukta nahi.
    const MAX_CHUNK_BYTES = 4 * 1024 * 1024;
    const MAX_CHUNK_FILES = 8;
    const chunks: File[][] = [];
    let current: File[] = [];
    let currentBytes = 0;
    for (const file of list) {
      if (
        current.length &&
        (currentBytes + file.size > MAX_CHUNK_BYTES || current.length >= MAX_CHUNK_FILES)
      ) {
        chunks.push(current);
        current = [];
        currentBytes = 0;
      }
      current.push(file);
      currentBytes += file.size;
    }
    if (current.length) chunks.push(current);
    const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const added: string[] = [];
    const duplicates: string[] = [];
    const rejected: string[] = [];
    const failed: string[] = [];
    let done = 0;
    try {
      for (const chunk of chunks) {
        try {
          const json = await uploadChunk(chunk);
          added.push(...(json.added ?? []));
          duplicates.push(...(json.duplicates ?? []));
          rejected.push(...(json.rejected ?? []));
        } catch {
          for (const file of chunk) {
            let ok = false;
            for (let attempt = 0; attempt < 2 && !ok; attempt++) {
              if (attempt) await pause(1500);
              try {
                const json = await uploadChunk([file]);
                added.push(...(json.added ?? []));
                duplicates.push(...(json.duplicates ?? []));
                rejected.push(...(json.rejected ?? []));
                ok = true;
              } catch {
                /* dusri try waqfe ke baad */
              }
            }
            if (!ok) failed.push(file.name);
          }
        }
        done += chunk.length;
        setNotice(`Upload ho raha hai… ${done}/${list.length}`);
        reload();
        await pause(250);
      }
      const parts = [`Added ${added.length} image(s).`];
      if (duplicates.length) parts.push(`Skipped ${duplicates.length} duplicate(s).`);
      if (rejected.length) parts.push(`Rejected: ${rejected.join(", ")}`);
      if (failed.length) parts.push(`Fail: ${failed.join(", ")} — ye dobara upload karein.`);
      setNotice(parts.join(" "));
      reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Upload failed");
    } finally {
      await waitMinVisible(startedAt);
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function remove(item: MediaItem) {
    if (!confirm(`Delete "${item.originalName}" from the library?`)) return;
    await run(`delete-${item.id}`, async () => {
      await api(`/api/media?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
      reload();
    });
  }

  async function retag(item: MediaItem, next: string) {
    await run(`retag-${item.id}`, async () => {
      await api("/api/media", { method: "PATCH", body: JSON.stringify({ id: item.id, tag: next }) });
      reload();
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold lg:hidden">Media Library</h1>
      </div>

      <Card title="Upload images">
        <div className="grid gap-3 md:grid-cols-[220px_1fr]">
          <div>
            <label className={labelCls}>Tag / folder for this upload</label>
            <input className={inputCls} value={tag} onChange={(e) => setTag(e.target.value)}
              placeholder="sofas" list="media-tags" />
            <datalist id="media-tags">
              <option value="sofas" />
              <option value="wardrobes" />
              {tags.map((t) => <option key={t} value={t} />)}
            </datalist>
          </div>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void upload(e.dataTransfer.files); }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
              dragging ? "border-brand bg-brand-soft" : "border-slate-300 bg-slate-50"
            }`}
          >
            <p className="text-sm text-slate-600">Drag &amp; drop images here, or</p>
            <button className={`${btnPrimary} mt-2`} disabled={uploading}
              onClick={() => fileRef.current?.click()}>
              {uploading && <Spinner />}
              {uploading ? "Uploading…" : "Choose images"}
            </button>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
              onChange={(e) => e.target.files && void upload(e.target.files)} />
          </div>
        </div>
        {notice && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">{notice}</p>}
      </Card>

      <Card
        title={`Images (${visible.length}${filter !== "all" ? ` in “${filter}”` : ""})`}
        action={
          <div className="flex flex-wrap gap-1.5">
            {["all", ...tags].map((t) => (
              <button key={t} onClick={() => setFilter(t)}
                className={`rounded-xl px-3 py-1 text-sm font-medium ${
                  filter === t ? "bg-brand text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}>
                {t}
              </button>
            ))}
          </div>
        }
      >
        {error ? (
          <p className="text-red-700">{error}</p>
        ) : !data ? (
          <Shimmer rows={2} />
        ) : visible.length === 0 ? (
          <Empty title="No images here yet" />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {visible.map((item) => (
              <div key={item.id} className="overflow-hidden rounded-xl border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/media/file/${item.id}`} alt={item.originalName}
                  className="aspect-[4/3] w-full object-cover" loading="lazy" />
                <div className="space-y-2 p-3">
                  <p className="truncate text-xs font-medium" title={item.originalName}>{item.originalName}</p>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="blue">{item.tag}</Badge>
                    <span className="text-xs text-slate-400">{Math.round(item.size / 1024)} KB</span>
                  </div>
                  <div className="flex gap-2">
                    <button className={`${btnGhost} flex-1 !px-2 !py-1 text-xs`} disabled={busy !== null}
                      onClick={() => {
                        const next = prompt("New tag for this image:", item.tag);
                        if (next) void retag(item, next);
                      }}>
                      {busy === `retag-${item.id}` && <Spinner className="h-3 w-3" />}
                      {busy === `retag-${item.id}` ? "Saving…" : "Retag"}
                    </button>
                    <button className={`${btnDanger} flex-1 !px-2 !py-1 text-xs`} disabled={busy !== null}
                      onClick={() => remove(item)}>
                      {busy === `delete-${item.id}` && <Spinner className="h-3 w-3" />}
                      {busy === `delete-${item.id}` ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

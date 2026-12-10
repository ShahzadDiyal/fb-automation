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

  async function upload(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    setUploading(true);
    const startedAt = Date.now();
    setNotice(null);
    try {
      const form = new FormData();
      form.append("tag", tag.trim() || "general");
      list.forEach((f) => form.append("files", f));
      const res = await fetch("/api/media", { method: "POST", body: form });
      const json = (await res.json()) as {
        added?: string[]; duplicates?: string[]; rejected?: string[]; error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Upload failed");
      const parts = [`Added ${json.added?.length ?? 0} image(s).`];
      if (json.duplicates?.length) parts.push(`Skipped ${json.duplicates.length} duplicate(s): ${json.duplicates.join(", ")}`);
      if (json.rejected?.length) parts.push(`Rejected: ${json.rejected.join(", ")}`);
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

"use client";

import { useMemo, useState } from "react";
import {
  Badge, Card, Empty, Shimmer, Spinner, api, btnDanger, btnGhost, btnPrimary,
  inputCls, usePolling, waitMinVisible,
} from "@/components/ui";

interface Listing {
  id: string;
  title: string;
  price: number;
  description: string;
  location: string;
  condition: string;
  category: string;
  availability: string;
  delivery: string;
  tags: string[];
  imageIds: string[];
  status: "pending" | "done" | "skipped";
  accountId?: string;
  accountName?: string;
  createdAt: string;
}
interface Data {
  listings: Listing[];
  media: { id: string; originalName: string; tag: string }[];
  locations: string[];
  accounts: { id: string; name: string }[];
}

const MARKETPLACE_CREATE = "https://www.facebook.com/marketplace/create/item";

export default function MarketplacePage() {
  const { data, error, reload } = usePolling<Data>("/api/marketplace");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "done" | "all">("pending");
  const [accountFilter, setAccountFilter] = useState("");

  const [product, setProduct] = useState("sofa");
  const [customName, setCustomName] = useState("");
  const [count, setCount] = useState(10);
  const [price, setPrice] = useState("");
  const [imagesPer, setImagesPer] = useState(4);
  const [whatsapp, setWhatsapp] = useState("+44 7529 661726");
  const [mediaTag, setMediaTag] = useState("");

  const tags = useMemo(
    () => Array.from(new Set((data?.media ?? []).map((m) => m.tag))).sort(),
    [data]
  );
  const listings = (data?.listings ?? []).filter(
    (l) =>
      (filter === "all" || l.status === filter) &&
      (!accountFilter || l.accountId === accountFilter)
  );
  const pendingCount = (data?.listings ?? []).filter((l) => l.status === "pending").length;
  const doneCount = (data?.listings ?? []).filter((l) => l.status === "done").length;

  async function run(key: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(key);
    const startedAt = Date.now();
    try {
      await fn();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Kaam nahi ho saka.");
    } finally {
      await waitMinVisible(startedAt);
      setBusy(null);
    }
  }

  async function generate() {
    await run("generate", async () => {
      const r = await api<{ created: number; imagesShort: number }>("/api/marketplace", {
        method: "POST",
        body: JSON.stringify({
          product,
          customName,
          count,
          price: Number(price),
          imagesPerListing: imagesPer,
          locations: data?.locations ?? [],
          mediaTag: mediaTag || undefined,
          whatsapp,
        }),
      });
      setNotice(`${r.created} listing(s) tayyar ho gayi hain.` + (r.imagesShort ? ` Images ${r.imagesShort} kam theen, is liye kuch listings ko kam images mili hain — duplicate koi nahi lagayi.` : ""));
      setFilter("pending");
      reload();
    });
  }

  async function copyText(key: string, text: string, label: string) {
    await run(key, async () => {
      await navigator.clipboard.writeText(text);
      setNotice(`${label} copy ho gaya.`);
    });
  }

  async function setStatus(listing: Listing, status: Listing["status"]) {
    await run(`${status}-${listing.id}`, async () => {
      await api("/api/marketplace", {
        method: "PATCH",
        body: JSON.stringify({ id: listing.id, status }),
      });
      reload();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold lg:hidden">Marketplace</h1>
        <div className="flex gap-2 text-sm">
          <Badge tone="amber">Pending {pendingCount}</Badge>
          <Badge tone="green">Done {doneCount}</Badge>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm">{notice}</div>
      )}

      <Card title="Listings tayyar karein">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Product</span>
            <select className={inputCls} value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="sofa">Sofa</option>
              <option value="wardrobe">Wardrobe</option>
              <option value="custom">Custom</option>
            </select>
          </label>
          {product === "custom" && (
            <label className="text-sm">
              <span className="mb-1 block font-medium">Product name</span>
              <input className={inputCls} value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Maslan Dining Table Set" />
            </label>
          )}
          <label className="text-sm">
            <span className="mb-1 block font-medium">Kitni listings</span>
            <input type="number" min={1} max={500} className={inputCls} value={count}
              onChange={(e) => setCount(Number(e.target.value))} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Price (£)</span>
            <input type="number" min={1} className={inputCls} value={price}
              onChange={(e) => setPrice(e.target.value)} placeholder="499" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Images per listing</span>
            <input type="number" min={1} max={10} className={inputCls} value={imagesPer}
              onChange={(e) => setImagesPer(Number(e.target.value))} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Images kis tag se</span>
            <select className={inputCls} value={mediaTag} onChange={(e) => setMediaTag(e.target.value)}>
              <option value="">Saari images</option>
              {tags.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">WhatsApp number</span>
            <input className={inputCls} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className={btnPrimary} disabled={busy !== null} onClick={generate}>
            {busy === "generate" && <Spinner />}
            {busy === "generate" ? "Tayyar ho rahi hain…" : "Listings tayyar karein"}
          </button>
          <span className="text-sm text-slate-500">
            Media Library me {data?.media.length ?? 0} image(s) hain. Locations khud rotate hongi.
          </span>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {(["pending", "done", "all"] as const).map((f) => (
          <button key={f} disabled={busy !== null}
            className={filter === f ? btnPrimary : btnGhost}
            onClick={() => setFilter(f)}>
            {f === "pending" ? "Pending" : f === "done" ? "Done" : "Saari"}
          </button>
        ))}
        <select className={`${inputCls} w-auto`} value={accountFilter}
          onChange={(e) => setAccountFilter(e.target.value)}>
          <option value="">Saari IDs</option>
          {(data?.accounts ?? []).map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <button className={btnDanger} disabled={busy !== null || doneCount === 0}
          onClick={() => run("clear", async () => {
            await api("/api/marketplace?clearDone=1", { method: "DELETE" });
            reload();
          })}>
          {busy === "clear" && <Spinner className="h-3.5 w-3.5" />}
          {busy === "clear" ? "Saaf ho raha hai…" : "Done listings saaf karein"}
        </button>
      </div>

      {error ? (
        <p className="text-red-700">{error}</p>
      ) : !data ? (
        <Shimmer />
      ) : listings.length === 0 ? (
        <Empty title="Koi listing nahi hai" />
      ) : (
        <div className="space-y-4">
          {listings.map((l, idx) => (
            <Card key={l.id} title={`#${idx + 1} · ${l.location} · £${l.price}`}>
              <div className="flex flex-col gap-4 lg:flex-row">
                <div className="flex shrink-0 flex-wrap gap-2 lg:w-[260px]">
                  {l.imageIds.length === 0 && (
                    <span className="text-sm text-slate-400">Images nahi hain — Media Library me upload karein.</span>
                  )}
                  {l.imageIds.map((id) => (
                    <a key={id} href={`/api/media/file/${id}`} download title="Image download karein">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/media/file/${id}`} alt="" className="h-24 w-24 rounded-xl object-cover ring-1 ring-slate-200" />
                    </a>
                  ))}
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="font-medium">{l.title}</p>
                  <p className="whitespace-pre-line text-sm text-slate-600">{l.description}</p>
                  <p className="text-xs text-slate-400">
                    Category: {l.category} · Condition: {l.condition} · Availability: {l.availability} ·
                    Delivery: {l.delivery} · Location: {l.location} · Tags: {(l.tags ?? []).join(", ")}
                    {l.accountName ? ` · ID: ${l.accountName}` : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => copyText(`title-${l.id}`, l.title, "Title")}>
                      {busy === `title-${l.id}` && <Spinner className="h-3.5 w-3.5" />} Title copy
                    </button>
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => copyText(`price-${l.id}`, String(l.price), "Price")}>
                      {busy === `price-${l.id}` && <Spinner className="h-3.5 w-3.5" />} Price copy
                    </button>
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => copyText(`desc-${l.id}`, l.description, "Description")}>
                      {busy === `desc-${l.id}` && <Spinner className="h-3.5 w-3.5" />} Description copy
                    </button>
                    <button className={btnGhost} disabled={busy !== null}
                      onClick={() => copyText(`tags-${l.id}`, (l.tags ?? []).join(", "), "Tags")}>
                      {busy === `tags-${l.id}` && <Spinner className="h-3.5 w-3.5" />} Tags copy
                    </button>
                    <a className={btnPrimary} href={MARKETPLACE_CREATE} target="_blank" rel="noreferrer">
                      Marketplace kholein ↗
                    </a>
                    {l.status === "pending" ? (
                      <>
                        <button className={btnGhost} disabled={busy !== null}
                          onClick={() => setStatus(l, "done")}>
                          {busy === `done-${l.id}` && <Spinner className="h-3.5 w-3.5" />} Lag gayi ✓
                        </button>
                        <button className={btnGhost} disabled={busy !== null}
                          onClick={() => setStatus(l, "skipped")}>
                          {busy === `skipped-${l.id}` && <Spinner className="h-3.5 w-3.5" />} Skip
                        </button>
                      </>
                    ) : (
                      <button className={btnGhost} disabled={busy !== null}
                        onClick={() => setStatus(l, "pending")}>
                        {busy === `pending-${l.id}` && <Spinner className="h-3.5 w-3.5" />} Wapas pending
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

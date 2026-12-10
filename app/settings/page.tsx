"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  Badge, Card, Shimmer, Spinner, api, btnDanger, btnGhost, btnPrimary, inputCls, labelCls, waitMinVisible,
} from "@/components/ui";
import GapSelector from "@/components/GapSelector";
import PlaceSearch from "@/components/PlaceSearch";
import LocationAutocomplete from "@/components/LocationAutocomplete";
import { DEFAULT_COMMENT_TEXT, MAX_COMMENTS_PER_POST, splitCommentTexts } from "@/lib/comment";

interface SettingsData {
  appId: string;
  hasSecret: boolean;
  secretFromEnv: boolean;
  graphVersion: string;
  defaultGapSeconds: number;
  timezone: string;
  locations: { id: string; name: string; placeId: string }[];
  templates: { id: string; name: string; body: string }[];
  defaultCommentText?: string;
  defaultCommentTexts?: string[];
  encryptionWarning: boolean;
  appUrl: string;
}

function SettingsInner() {
  const params = useSearchParams();
  const [data, setData] = useState<SettingsData | null>(null);
  const [appId, setAppId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [graphVersion, setGraphVersion] = useState("v21.0");
  const [gap, setGap] = useState(20);
  const [timezone, setTimezone] = useState("Asia/Karachi");
  const [locations, setLocations] = useState<SettingsData["locations"]>([]);
  const [templates, setTemplates] = useState<SettingsData["templates"]>([]);
  const [defaultCommentTexts, setDefaultCommentTexts] = useState<string[]>([""]);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<SettingsData>("/api/settings")
      .then((s) => {
        setData(s);
        setAppId(s.appId);
        setGraphVersion(s.graphVersion);
        setGap(s.defaultGapSeconds);
        setTimezone(s.timezone);
        setLocations(s.locations);
        setTemplates(s.templates);
        setDefaultCommentTexts(
          s.defaultCommentTexts?.length
            ? s.defaultCommentTexts
            : splitCommentTexts(s.defaultCommentText).length
              ? splitCommentTexts(s.defaultCommentText)
              : [""]
        );
      })
      .catch((e) => setNotice(e instanceof Error ? e.message : "Failed to load settings"));
  }, []);

  async function save() {
    setSaving(true);
    const startedAt = Date.now();
    setNotice(null);
    try {
      await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          appId,
          appSecret, // blank keeps the saved secret; it is never sent back to the browser
          graphVersion,
          defaultGapSeconds: gap,
          timezone,
          locations,
          templates,
          defaultCommentTexts,
        }),
      });
      setAppSecret("");
      const fresh = await api<SettingsData>("/api/settings");
      setData(fresh);
      setLocations(fresh.locations);
      setTemplates(fresh.templates);
      setDefaultCommentTexts(
        fresh.defaultCommentTexts?.length ? fresh.defaultCommentTexts : [""]
      );
      setNotice("Settings saved. App Secret is stored encrypted on the server only.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Save failed");
    } finally {
      await waitMinVisible(startedAt);
      setSaving(false);
    }
  }

  if (!data) return <Shimmer rows={3} />;
  const redirectUri = `${data.appUrl.replace(/\/$/, "")}/api/auth/facebook/callback`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold lg:hidden">Settings</h1>
      </div>

      {params.get("error") && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {params.get("error")}
        </div>
      )}
      {notice && <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm">{notice}</div>}
      {data.encryptionWarning && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <strong>ENCRYPTION_KEY is not set.</strong> Tokens use a dev-only key. Generate one and
          put it in <code>.env.local</code>:{" "}
          <code>node -e &quot;console.log(require(&apos;crypto&apos;).randomBytes(32).toString(&apos;hex&apos;))&quot;</code>
        </div>
      )}

      <Card title="Meta App">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className={labelCls}>App ID</label>
            <input className={inputCls} value={appId} onChange={(e) => setAppId(e.target.value)}
              placeholder="e.g. 1234567890123456" autoComplete="off" />
          </div>
          <div>
            <label className={labelCls}>
              App Secret {data.hasSecret && <Badge tone="green">saved{data.secretFromEnv ? " (from .env)" : ""}</Badge>}
            </label>
            <input type="password" className={inputCls} value={appSecret}
              onChange={(e) => setAppSecret(e.target.value)}
              placeholder={data.hasSecret ? "••••••••  (leave blank to keep)" : "Paste App Secret"}
              autoComplete="new-password" />
          </div>
          <div>
            <label className={labelCls}>Graph API version</label>
            <input className={inputCls} value={graphVersion}
              onChange={(e) => setGraphVersion(e.target.value)} placeholder="v21.0" />
          </div>
          <div>
            <label className={labelCls}>OAuth redirect URI</label>
            <input className={inputCls} value={redirectUri} readOnly
              onFocus={(e) => e.target.select()} />
          </div>
        </div>
      </Card>

      <Card title="Posting defaults">
        <div className="grid gap-4 md:grid-cols-2">
          <GapSelector
            label="Default gap between posts per Page (seconds)"
            value={gap}
            onChange={setGap}
          />
          <div className="space-y-2 md:col-span-2">
            <label className={labelCls}>
              Default comments ({defaultCommentTexts.length}) — har comment alag lagega
            </label>
            {defaultCommentTexts.map((text, i) => (
              <div key={i} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Comment {i + 1}
                  </span>
                  {defaultCommentTexts.length > 1 && (
                    <button
                      type="button"
                      className="text-xs font-medium text-red-600 hover:underline"
                      onClick={() =>
                        setDefaultCommentTexts((prev) => prev.filter((_, j) => j !== i))
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
                <textarea
                  className={`${inputCls} min-h-24`}
                  value={text}
                  onChange={(e) =>
                    setDefaultCommentTexts((prev) =>
                      prev.map((t, j) => (j === i ? e.target.value : t))
                    )
                  }
                  placeholder={DEFAULT_COMMENT_TEXT}
                />
              </div>
            ))}
            <button
              type="button"
              className={`${btnGhost} !py-1 text-xs`}
              disabled={defaultCommentTexts.length >= MAX_COMMENTS_PER_POST}
              onClick={() => setDefaultCommentTexts((prev) => [...prev, ""])}
            >
              + Comment add karein
            </button>
            <p className="mt-1 text-xs text-slate-500">{"{whatsapp}"} {"{messenger}"} {"{page}"} {"{location}"} · line breaks waisay hi rahenge, merge nahi honge</p>
          </div>
          <div>
            <label className={labelCls}>Timezone</label>
            <input className={inputCls} value={timezone} onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Karachi" list="tz-list" />
            <datalist id="tz-list">
              <option value="Asia/Karachi" />
              <option value="Europe/London" />
              <option value="UTC" />
            </datalist>
          </div>
        </div>
      </Card>

      <Card
        title={`Saved locations (${locations.length})`}
        action={
          <button className={btnGhost}
            onClick={() => setLocations((prev) => [...prev, { id: "", name: "", placeId: "" }])}>
            + Add location
          </button>
        }
      >
        {locations.length === 0 ? (
          <p className="text-sm text-slate-500">
            No saved locations yet.
          </p>
        ) : (
          <div className="space-y-2">
            {locations.map((loc, i) => (
              <div key={i} className="space-y-2 rounded-xl border border-slate-200 p-3">
               <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <LocationAutocomplete
                  value={{ name: loc.name, placeId: loc.placeId }}
                  placeholder="Location"
                  onChange={(next) =>
                    setLocations((prev) =>
                      prev.map((l, j) =>
                        j === i ? { ...l, name: next.name, placeId: next.placeId } : l
                      )
                    )
                  }
                />
                <input className={inputCls} value={loc.placeId} placeholder="Place ID"
                  onChange={(e) =>
                    setLocations((prev) => prev.map((l, j) => (j === i ? { ...l, placeId: e.target.value } : l)))
                  } />
                <button className={btnDanger}
                  onClick={() => setLocations((prev) => prev.filter((_, j) => j !== i))}>
                  Remove
                </button>
               </div>
               <PlaceSearch
                 initialQuery={loc.name}
                 onPick={(place) =>
                   setLocations((prev) =>
                     prev.map((l, j) => (j === i ? { ...l, name: place.name, placeId: place.id } : l))
                   )
                 }
               />
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500">Quick add:</span>
          {[
            "Camden Town", "Brixton", "Peckham", "Stratford", "Hackney Central",
            "Clapham", "Battersea", "Tottenham", "Wembley", "Ilford",
            "Bradford", "Birmingham", "Manchester", "Leeds", "Leicester",
          ]
            .filter((name) => !locations.some((l) => l.name.toLowerCase() === name.toLowerCase()))
            .map((name) => (
              <button
                key={name}
                type="button"
                className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-brand hover:text-brand"
                onClick={() =>
                  setLocations((prev) => [...prev, { id: "", name, placeId: "" }])
                }
              >
                + {name}
              </button>
            ))}
        </div>
      </Card>

      <Card
        title={`Caption templates (${templates.length})`}
        action={
          <button className={btnGhost}
            onClick={() => setTemplates((prev) => [...prev, { id: "", name: "", body: "" }])}>
            + Add template
          </button>
        }
      >
        {templates.length === 0 ? (
          <p className="text-sm text-slate-500">
            No templates yet.
          </p>
        ) : (
          <div className="space-y-4">
            {templates.map((tpl, i) => (
              <div key={i} className="rounded-xl border border-slate-200 p-4">
                <div className="mb-2 flex gap-2">
                  <input className={inputCls} value={tpl.name} placeholder="Template name, e.g. Sofa standard"
                    onChange={(e) =>
                      setTemplates((prev) => prev.map((t, j) => (j === i ? { ...t, name: e.target.value } : t)))
                    } />
                  <button className={btnDanger}
                    onClick={() => setTemplates((prev) => prev.filter((_, j) => j !== i))}>
                    Remove
                  </button>
                </div>
                <textarea className={`${inputCls} min-h-28`} value={tpl.body}
                  placeholder={"🛋️ … {location} …"}
                  onChange={(e) =>
                    setTemplates((prev) => prev.map((t, j) => (j === i ? { ...t, body: e.target.value } : t)))
                  } />
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="flex justify-end">
        <button className={btnPrimary} disabled={saving} onClick={save}>
          {saving && <Spinner />}
          {saving ? "Saving…" : "Save all settings"}
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<Shimmer />}>
      <SettingsInner />
    </Suspense>
  );
}

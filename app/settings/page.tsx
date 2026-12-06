"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  Badge, Card, Shimmer, api, btnDanger, btnGhost, btnPrimary, inputCls, labelCls,
} from "@/components/ui";
import GapSelector from "@/components/GapSelector";
import PlaceSearch from "@/components/PlaceSearch";
import LocationAutocomplete from "@/components/LocationAutocomplete";
import { DEFAULT_COMMENT_TEXT } from "@/lib/comment";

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
  const [defaultCommentText, setDefaultCommentText] = useState("");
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
        setDefaultCommentText(s.defaultCommentText ?? "");
      })
      .catch((e) => setNotice(e instanceof Error ? e.message : "Failed to load settings"));
  }, []);

  async function save() {
    setSaving(true);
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
          defaultCommentText,
        }),
      });
      setAppSecret("");
      const fresh = await api<SettingsData>("/api/settings");
      setData(fresh);
      setLocations(fresh.locations);
      setTemplates(fresh.templates);
      setDefaultCommentText(fresh.defaultCommentText ?? "");
      setNotice("Settings saved. App Secret is stored encrypted on the server only.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (!data) return <Shimmer rows={3} />;
  const redirectUri = `${data.appUrl.replace(/\/$/, "")}/api/auth/facebook/callback`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold lg:hidden">Settings</h1>
        <p className="text-sm text-slate-500">
          Meta app credentials, defaults, saved locations and caption templates.
        </p>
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
            <p className="mt-1 text-xs text-slate-500">
              Saved encrypted (AES-256-GCM) on the server. It is never shown again in the browser.
            </p>
          </div>
          <div>
            <label className={labelCls}>Graph API version</label>
            <input className={inputCls} value={graphVersion}
              onChange={(e) => setGraphVersion(e.target.value)} placeholder="v21.0" />
          </div>
          <div>
            <label className={labelCls}>OAuth redirect URI (add this in Meta app → Facebook Login → Settings)</label>
            <input className={inputCls} value={redirectUri} readOnly
              onFocus={(e) => e.target.select()} />
          </div>
        </div>
        <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>developers.facebook.com → My Apps → Create App (type: Business).</li>
          <li>Add the <strong>Facebook Login</strong> product; paste the redirect URI above into Valid OAuth Redirect URIs.</li>
          <li>Copy App ID + App Secret from App settings → Basic into the fields above and Save. Never paste the secret in chat.</li>
          <li>App roles → Roles: add every other ID you will connect as Tester, and accept the invite on that ID.</li>
          <li>Then connect IDs from Facebook Accounts (log out of Facebook between IDs). Full step-by-step keys guide (Roman Urdu) is in the project file <code>SETUP-KEYS.md</code>.</li>
        </ol>
      </Card>

      <Card title="Posting defaults">
        <div className="grid gap-4 md:grid-cols-2">
          <GapSelector
            label="Default gap between posts per Page (seconds)"
            value={gap}
            onChange={setGap}
            hint="Create Batch mein yehi gap pehle se select hoga, wahan badal bhi sakte hain"
          />
          <div className="md:col-span-2">
            <label className={labelCls}>
              Default comment text (sab posts par yehi comment hoga)
            </label>
            <textarea
              className={`${inputCls} min-h-24`}
              value={defaultCommentText}
              onChange={(e) => setDefaultCommentText(e.target.value)}
              placeholder={DEFAULT_COMMENT_TEXT}
            />
            <p className="mt-1 text-xs text-slate-500">
              Apna comment yahan likh kar Save kar dein, Create Batch mein yehi pehle se bhara
              milega aur har post par yehi comment lagega. Khaali chhor dein to default message
              lagega. {"{whatsapp}"} = WhatsApp link, {"{messenger}"} = Messenger link,{" "}
              {"{page}"} = Page ka naam, {"{location}"} = post ki location.
            </p>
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
        title={`Saved locations (${locations.length}) — rotated across posts in a batch`}
        action={
          <button className={btnGhost}
            onClick={() => setLocations((prev) => [...prev, { id: "", name: "", placeId: "" }])}>
            + Add location
          </button>
        }
      >
        {locations.length === 0 ? (
          <p className="text-sm text-slate-500">
            No saved locations yet. Add any worldwide location (Camden Town, Dubai, Karachi…)
            with its Facebook Place ID so posts can rotate location tags. Saved locations
            appear in suggestions everywhere.
          </p>
        ) : (
          <div className="space-y-2">
            {locations.map((loc, i) => (
              <div key={i} className="space-y-2 rounded-xl border border-slate-200 p-3">
               <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <LocationAutocomplete
                  value={{ name: loc.name, placeId: loc.placeId }}
                  placeholder="Location likhein, suggestions se select karein"
                  onChange={(next) =>
                    setLocations((prev) =>
                      prev.map((l, j) =>
                        j === i ? { ...l, name: next.name, placeId: next.placeId } : l
                      )
                    )
                  }
                />
                <input className={inputCls} value={loc.placeId} placeholder="Facebook Place ID (numeric, for the tag)"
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
        <p className="mt-2 text-xs text-slate-500">
          Location ka naam likhte hi worldwide suggestions aayengi (saved + built-in list +
          map). &quot;Tag ready&quot; wali select karein to naam aur Place ID dono bhar jayenge
          aur post par &quot;is at …&quot; wala tag lagega. Map wali suggestion se sirf naam
          bharta hai; tag ke liye Place ID haath se likh kar yahan ek dafa save kar dein,
          phir woh har jagah suggestion mein aayegi.
        </p>
        <p className="mt-3 text-xs text-slate-500">
          The name fills {"{location}"} in captions. The Place ID is what Facebook accepts as the
          location tag — free text alone cannot be tagged.
        </p>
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
            No templates yet. Save your standard sofa/wardrobe post text here with {"{location}"},
            {" {page}"} and {"{index}"} placeholders.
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

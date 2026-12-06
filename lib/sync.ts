import { encrypt } from "./crypto";
import { fetchUserPages, type GraphPage } from "./graph";
import { addLog, updateStore } from "./store";
import type { Store } from "./types";

/** Upsert fetched Pages for an account, preserving enable/defaults choices. */
export function upsertPages(store: Store, accountId: string, graphPages: GraphPage[]) {
  const now = new Date().toISOString();
  for (const gp of graphPages) {
    const existing = store.pages.find((p) => p.id === gp.id);
    if (existing) {
      existing.accountId = accountId;
      existing.name = gp.name;
      existing.category = gp.category;
      existing.pictureUrl = gp.pictureUrl;
      if (gp.accessToken) existing.pageTokenEnc = encrypt(gp.accessToken);
      existing.updatedAt = now;
    } else {
      store.pages.push({
        id: gp.id,
        accountId,
        name: gp.name,
        category: gp.category,
        pictureUrl: gp.pictureUrl,
        pageTokenEnc: encrypt(gp.accessToken),
        enabled: true,
        defaults: { locationName: "", placeId: "", whatsapp: "", captionTemplate: "" },
        updatedAt: now,
      });
    }
  }
}

/** Re-fetch Pages for a connected account using its stored user token. */
export async function syncAccountPages(accountId: string, userToken: string) {
  const graphPages = await fetchUserPages(userToken);
  await updateStore((store) => {
    upsertPages(store, accountId, graphPages);
    const account = store.accounts.find((a) => a.id === accountId);
    if (account) {
      account.lastSyncAt = new Date().toISOString();
      account.status = "connected";
      account.lastError = null;
    }
    addLog(
      store,
      "info",
      `Synced ${graphPages.length} Page(s) for ${account?.name ?? accountId}.`
    );
  });
  return graphPages.length;
}

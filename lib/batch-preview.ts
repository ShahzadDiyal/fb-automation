/**
 * Create Batch preview builder (pure, testable).
 *
 * Guarantees, no matter what the UI state looks like:
 * - Every selected Page appears exactly once in the page list
 *   (duplicate Page rows / duplicate selections are deduped by Page id),
 *   so a Page can never silently get 20 posts instead of 10, and a
 *   selected Page can never be skipped.
 * - Exactly postsPerPage posts per selected Page.
 * - Images: har post ki PEHLI image unique hoti hai — post 1 -> image 1,
 *   post 2 -> image 2, ... pool khatam honay tak koi repeat nahi
 *   (270 posts + 270 images = har post ki first image alag). Baqi
 *   images (2nd, 3rd, 4th...) har post par RANDOM aati hain, post ke
 *   andar alag-alag aur first image se mukhtalif, taake har post
 *   naya lage.
 */

export interface PreviewPage {
  id: string;
  name: string;
  defaults: {
    locationName: string;
    placeId: string;
    whatsapp: string;
    captionTemplate: string;
  };
}

export interface BatchPreviewPost {
  key: string;
  pageId: string;
  pageName: string;
  index: number;
  caption: string;
  imageIds: string[];
  locationName: string;
  placeId: string;
  whatsapp: string;
}

export interface BatchPreviewInput {
  pages: PreviewPage[];
  selectedPageIds: Iterable<string>;
  postsPerPage: number;
  imagesPerPost: number;
  /** Selected media ids, in pool order. */
  imagePool: string[];
  locations: { name: string; placeId: string }[];
  sameLocation: boolean;
  batchLocation: { name: string; placeId: string };
  template: string;
  rotateTemplates: boolean;
  savedTemplates: { body: string }[];
  /** Injectable for tests; defaults to Math.random. */
  random?: () => number;
}

export function buildBatchPreview(input: BatchPreviewInput): BatchPreviewPost[] {
  const selected = new Set(input.selectedPageIds);
  // Dedupe Pages by id: the same Facebook Page can appear twice in the
  // pages list (e.g. synced under two IDs before upsert merged them, or
  // stale state). Without this, filter() returns it twice and it gets
  // postsPerPage x 2 posts while the count still looks plausible.
  const seenPageIds = new Set<string>();
  const chosenPages: PreviewPage[] = [];
  for (const page of input.pages) {
    if (!selected.has(page.id) || seenPageIds.has(page.id)) continue;
    seenPageIds.add(page.id);
    chosenPages.push(page);
  }

  const postsPerPage = Math.max(1, Math.floor(input.postsPerPage) || 1);
  const imagesPerPost = Math.max(0, Math.floor(input.imagesPerPost) || 0);
  const imagePool = Array.from(new Set(input.imagePool));
  const posts: BatchPreviewPost[] = [];

  chosenPages.forEach((page, pageIdx) => {
    for (let i = 0; i < postsPerPage; i++) {
      const loc = input.sameLocation
        ? input.batchLocation
        : input.locations.length
          ? input.locations[(i + pageIdx) % input.locations.length]
          : { name: page.defaults.locationName, placeId: page.defaults.placeId };
      // Images: pehli image har post ki unique — global post number
      // ke hisaab se pool mein aagay barhti hai, pool khatam honay
      // tak repeat nahi. Baqi images random hain (post ke andar
      // alag, pehli se mukhtalif) taake har post naya lage.
      const imageIds: string[] = [];
      if (imagesPerPost > 0 && imagePool.length) {
        const postNumber = pageIdx * postsPerPage + i;
        const first = imagePool[postNumber % imagePool.length];
        imageIds.push(first);
        const wanted = Math.min(imagesPerPost, imagePool.length);
        const used = new Set(imageIds);
        const random = input.random ?? Math.random;
        let guard = 0;
        while (imageIds.length < wanted && guard++ < imagePool.length * 20) {
          const pick = imagePool[Math.floor(random() * imagePool.length)];
          if (!used.has(pick)) {
            used.add(pick);
            imageIds.push(pick);
          }
        }
        // Random guard kabhi khatam ho jaye (bohat chhota pool) to
        // baqi images tartib se bhar do — post adhoora na rahe.
        for (let k = 0; imageIds.length < wanted && k < imagePool.length; k++) {
          if (!used.has(imagePool[k])) {
            used.add(imagePool[k]);
            imageIds.push(imagePool[k]);
          }
        }
      }
      const body =
        input.rotateTemplates && input.savedTemplates.length
          ? input.savedTemplates[(pageIdx * postsPerPage + i) % input.savedTemplates.length]
              .body
          : input.template.trim() || page.defaults.captionTemplate || "";
      // Spintax: {option A|option B|option C} picks deterministically per
      // post, so one template yields many different captions.
      let spinN = 0;
      const caption = body
        .replace(/\{([^{}|]+(?:\|[^{}|]+)+)\}/g, (_m, group: string) => {
          const opts = group.split("|");
          let h = ((pageIdx * postsPerPage + i + 1) * 2654435761) >>> 0;
          h ^= h >>> 13;
          h = (h + (spinN++ + 1) * 40503) >>> 0;
          h ^= h >>> 16;
          return opts[h % opts.length];
        })
        .replaceAll("{location}", loc.name || "")
        .replaceAll("{page}", page.name)
        .replaceAll("{index}", String(i + 1));
      posts.push({
        key: `${page.id}-${i}`,
        pageId: page.id,
        pageName: page.name,
        index: i + 1,
        caption,
        imageIds,
        locationName: loc.name || "",
        placeId: loc.placeId || "",
        whatsapp: page.defaults.whatsapp || "",
      });
    }
  });

  // Hard invariant: never hand the queue a preview that does not match
  // the selection. If this ever trips, failing loudly beats silently
  // skipping Pages or doubling posts.
  if (posts.length !== chosenPages.length * postsPerPage) {
    throw new Error(
      `Preview count mismatch: ${posts.length} posts for ${chosenPages.length} Page(s) x ${postsPerPage}.`
    );
  }
  return posts;
}

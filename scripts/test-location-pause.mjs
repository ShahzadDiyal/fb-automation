// Test: pehli location warning par batch pause, Continue par resume,
// usi location par dobara pause nahi, worker paused batch claim nahi karta.
// Run: node scripts/test-location-pause.mjs
import {
  applyLocationPauseInStore,
  continueLocationPauseInStore,
  extractLocationWarning,
  isBatchLocationPaused,
  isLocationWarning,
  locationKey,
} from "../lib/location-pause.ts";

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
};

const PLACE_WARNING =
  "Location tag nahi laga, post baghair location publish ho gayi. Facebook error: (#100) Param place must be a valid place tag ID";
const RESOLVE_WARNING =
  'Location "Leeds" ki Place ID nahi mili, is liye post baghair location tag ke publish ho gayi.';
const CTA_WARNING =
  "Send message button Facebook API se post par nahi lagta, is liye post button ke baghair publish ho gayi.";

// Classifier
check("place fallback warning location hai", isLocationWarning(PLACE_WARNING));
check("resolve warning location hai", isLocationWarning(RESOLVE_WARNING));
check("verify warning location hai", isLocationWarning("Location tag post par verify nahi hua."));
check("cta warning location nahi", !isLocationWarning(CTA_WARNING));
check("extract pehli location warning", extractLocationWarning([CTA_WARNING, PLACE_WARNING]) === PLACE_WARNING);
check("extract none", extractLocationWarning([CTA_WARNING]) === null);
check("key normalized", locationKey("  Abbey   Wood ") === "abbey wood");

function makeStore() {
  return {
    batches: [
      { id: "b1", status: "running", total: 4 },
      { id: "b2", status: "running", total: 1 },
    ],
    jobs: [
      { id: "j1", batchId: "b1", status: "done", locationName: "Abbey Wood" },
      { id: "j2", batchId: "b1", status: "pending", locationName: "Abbey Wood" },
      { id: "j3", batchId: "b1", status: "pending", locationName: "Leeds" },
      { id: "j4", batchId: "b1", status: "pending", locationName: "London" },
      { id: "j5", batchId: "b2", status: "done", locationName: "Abbey Wood" },
    ],
  };
}

// Pehli warning: batch pause, notice mein location + warning
{
  const store = makeStore();
  const r = applyLocationPauseInStore(store, {
    batchId: "b1", jobId: "j1", locationName: "Abbey Wood", warning: PLACE_WARNING,
  });
  const batch = store.batches[0];
  check("batch pause ho gayi", r.paused && batch.status === "paused");
  check("notice location + warning", batch.locationPause.locationName === "Abbey Wood" && batch.locationPause.warning === PLACE_WARNING);
  check("worker claim guard on", isBatchLocationPaused(store, "b1"));
  check("doosri batch disturb nahi", store.batches[1].status === "running" && !isBatchLocationPaused(store, "b2"));
  check("warned post done hi rahi", store.jobs[0].status === "done");

  // Paused rehte hue doosri location warning pehla notice nahi badalti
  const r2 = applyLocationPauseInStore(store, {
    batchId: "b1", jobId: "j3", locationName: "Leeds", warning: RESOLVE_WARNING,
  });
  check("paused mein doosra pause nahi", !r2.paused && batch.locationPause.locationName === "Abbey Wood");

  // Continue: ack + resume
  const c = continueLocationPauseInStore(store, "b1");
  check("continue se resume", batch.status === "queued" && batch.locationPause === null);
  check("location acknowledged", batch.acknowledgedLocations.includes("abbey wood"));
  check("worker guard off", !isBatchLocationPaused(store, "b1"));
  check("continue reason clear", c.reason.includes("Continue ho gaya"));

  // Usi location par dobara warning: pause nahi
  batch.status = "running";
  const r3 = applyLocationPauseInStore(store, {
    batchId: "b1", jobId: "j2", locationName: "abbey wood", warning: PLACE_WARNING,
  });
  check("acknowledged location dobara pause nahi", !r3.paused && batch.status === "running");

  // Nayi location (Leeds) par warning: phir pause
  const r4 = applyLocationPauseInStore(store, {
    batchId: "b1", jobId: "j3", locationName: "Leeds", warning: RESOLVE_WARNING,
  });
  check("nayi location par phir pause", r4.paused && batch.locationPause.locationName === "Leeds");
}

// Akhri post par warning: pending nahi, pause nahi
{
  const store = makeStore();
  const r = applyLocationPauseInStore(store, {
    batchId: "b2", jobId: "j5", locationName: "Abbey Wood", warning: PLACE_WARNING,
  });
  check("pending na ho to pause nahi", !r.paused && store.batches[1].status === "running");
}

// Continue baghair pause ke: kuch nahi hota
{
  const store = makeStore();
  const c = continueLocationPauseInStore(store, "b1");
  check("baghair pause continue no-op", store.batches[0].status === "running" && c.reason.includes("paused nahi"));
}

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);

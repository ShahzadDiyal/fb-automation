export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { initStore } = await import("./lib/store");
    await initStore();
    const { ensureWorker } = await import("./lib/queue");
    ensureWorker();
  }
}

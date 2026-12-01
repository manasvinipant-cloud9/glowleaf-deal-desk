import { runWorker } from "../lib/engine";
runWorker()
  .then((r) => { console.log(JSON.stringify(r)); process.exit(0); })
  .catch((e) => { console.error("engine failed:", e.message); process.exit(1); });

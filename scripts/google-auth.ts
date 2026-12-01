/**
 * One-time local helper: signs in to the Gmail account that will send and receive the campaign emails
 * and prints a refresh token. Run it on your own machine:
 *   GOOGLE_CLIENT_ID=… GOOGLE_CLIENT_SECRET=… npm run google-auth
 * The OAuth client must be of type "Desktop app". The token is printed once; store it as GOOGLE_REFRESH_TOKEN.
 */
import { createServer } from "node:http";
import { GMAIL_SCOPE } from "../lib/gmail";

const id = process.env.GOOGLE_CLIENT_ID, secret = process.env.GOOGLE_CLIENT_SECRET;
if (!id || !secret) { console.error("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET first."); process.exit(1); }
const PORT = 53682, redirect = `http://127.0.0.1:${PORT}/callback`;
const url = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
  client_id: id, redirect_uri: redirect, response_type: "code", scope: GMAIL_SCOPE, access_type: "offline", prompt: "consent",
});
console.log("\nOpen this link in your browser and approve access:\n\n" + url + "\n");
const server = createServer(async (req, res) => {
  const u = new URL(req.url ?? "/", redirect);
  if (u.pathname !== "/callback") { res.writeHead(404).end(); return; }
  const code = u.searchParams.get("code");
  if (!code) { res.writeHead(400).end("No code received."); return; }
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: "authorization_code" }),
  });
  const j: any = await r.json();
  res.writeHead(200, { "content-type": "text/plain" }).end(j.refresh_token ? "Done. You can close this tab and go back to the terminal." : "Google did not return a refresh token.");
  console.log(j.refresh_token ? `GOOGLE_REFRESH_TOKEN=${j.refresh_token}\n` : `Failed: ${j.error_description ?? j.error}`);
  server.close(); process.exit(j.refresh_token ? 0 : 1);
});
server.listen(PORT, "127.0.0.1");

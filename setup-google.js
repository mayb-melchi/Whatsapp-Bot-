import { google } from "googleapis";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { createServer } from "http";
import open from "open";

const CREDS_PATH = "google-credentials.json";
const TOKEN_PATH = "google-token.json";
const PORT = 3000;

if (!existsSync(CREDS_PATH)) {
  console.log(`
  Missing ${CREDS_PATH}!

  Steps to get it:
  1. Go to https://console.cloud.google.com/
  2. Create a project (or select an existing one)
  3. Enable "Google Tasks API" and "Google Calendar API"
  4. Go to Credentials → Create Credentials → OAuth client ID
  5. Application type: Desktop app
  6. Download the JSON and save it as "${CREDS_PATH}" in this folder
  7. Run this script again: npm run auth-google
  `);
  process.exit(1);
}

const creds = JSON.parse(readFileSync(CREDS_PATH, "utf-8"));
const { client_id, client_secret } = creds.installed || creds.web;

const auth = new google.auth.OAuth2(
  client_id,
  client_secret,
  `http://localhost:${PORT}`
);

const authUrl = auth.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: [
    "https://www.googleapis.com/auth/tasks",
    "https://www.googleapis.com/auth/calendar.events",
  ],
});

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const code = url.searchParams.get("code");

  if (!code) {
    res.writeHead(400);
    res.end("No authorization code received.");
    return;
  }

  try {
    const { tokens } = await auth.getToken(code);
    writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<h1>Success!</h1><p>Google account linked. You can close this tab.</p>");
    console.log("\nGoogle token saved! You can now run: npm start");
  } catch (err) {
    res.writeHead(500);
    res.end("Error: " + err.message);
    console.error("Auth error:", err.message);
  }

  server.close();
  process.exit(0);
});

server.listen(PORT, () => {
  console.log("Opening browser for Google sign-in...");
  open(authUrl);
});

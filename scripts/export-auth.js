import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";
import { gzipSync } from "zlib";

const authDir = process.argv[2] || "auth";
const files = {};

for (const name of readdirSync(authDir)) {
  const fullPath = join(authDir, name);
  if (statSync(fullPath).isFile()) {
    files[name] = readFileSync(fullPath, "utf-8");
  }
}

const json = JSON.stringify(files);
const compressed = gzipSync(json);
const encoded = compressed.toString("base64");

console.log(`\nOriginal: ${json.length} chars → Compressed: ${encoded.length} chars\n`);

if (encoded.length > 32768) {
  const creds = { "creds.json": files["creds.json"] };
  const credsOnly = gzipSync(JSON.stringify(creds)).toString("base64");
  console.log(`Full auth too large. Using creds-only: ${credsOnly.length} chars\n`);
  console.log("Copy everything below this line and paste as WHATSAPP_AUTH in Railway:\n");
  console.log(credsOnly);
} else {
  console.log("Copy everything below this line and paste as WHATSAPP_AUTH in Railway:\n");
  console.log(encoded);
}

console.log("\n");

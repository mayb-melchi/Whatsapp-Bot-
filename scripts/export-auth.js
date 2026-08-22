import { readdirSync, readFileSync } from "fs";
import { join } from "path";

const authDir = process.argv[2] || "auth";
const files = {};

for (const name of readdirSync(authDir)) {
  files[name] = readFileSync(join(authDir, name), "utf-8");
}

const encoded = Buffer.from(JSON.stringify(files)).toString("base64");
console.log("\nCopy everything below this line and paste it as WHATSAPP_AUTH in Railway:\n");
console.log(encoded);
console.log("\n");

import { makeWASocket, useMultiFileAuthState, DisconnectReason } from "baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { gunzipSync } from "zlib";
import { extractTask } from "./gemini.js";
import { saveTask } from "./db.js";
import { addGoogleTask, addCalendarEvent } from "./google.js";

function restoreAuth(authDir) {
  if (!process.env.WHATSAPP_AUTH) return;
  mkdirSync(authDir, { recursive: true });
  const buf = Buffer.from(process.env.WHATSAPP_AUTH, "base64");
  const json = buf[0] === 0x1f ? gunzipSync(buf).toString() : buf.toString();
  const files = JSON.parse(json);
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(authDir, name), content);
  }
}

export async function startBot() {
  const authDir = process.env.AUTH_DIR || "auth";
  restoreAuth(authDir);
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  let selfChatId = null;

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log("Scan this QR code with WhatsApp:");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") {
      console.log("WhatsApp connected!");
      const myJid = sock.user?.id;
      const myNumber = myJid?.split(":")[0] || myJid?.split("@")[0];
      selfChatId = myNumber + "@s.whatsapp.net";
    }
    if (connection === "close") {
      const statusCode =
        lastDisconnect?.error?.output?.statusCode;
      if (statusCode === DisconnectReason.loggedOut) {
        console.log("Logged out. Delete the auth/ folder and restart to re-scan.");
        process.exit(1);
      }
      console.log("Reconnecting in 5s...");
      setTimeout(startBot, 5000);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      if (!msg.message || !msg.key.fromMe) continue;

      const chat = msg.key.remoteJid;
      if (chat.endsWith("@g.us") || chat.endsWith("@broadcast") || chat.endsWith("@newsletter")) continue;

      const isSelf =
        chat === selfChatId ||
        chat === sock.user?.lid ||
        (msg.key.fromMe && msg.key.participant === undefined && chat.endsWith("@lid"));

      if (!isSelf) continue;

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text;
      if (!text) continue;

      try {
        const task = await extractTask(text);

        if (task.is_task) {
          await saveTask(task.description, task.due_date, task.priority);

          try {
            await addGoogleTask(task.description, task.due_date);
            if (task.due_date) await addCalendarEvent(task.description, task.due_date);
          } catch (gErr) {
            console.error("Google sync failed:", gErr.message);
          }

          await sock.sendMessage(chat, { text: "✅" });
        }
      } catch (err) {
        console.error("Error processing message:", err.message);
      }
    }
  });
}

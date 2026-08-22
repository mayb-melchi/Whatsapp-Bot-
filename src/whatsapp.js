import { makeWASocket, useMultiFileAuthState, DisconnectReason } from "baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { extractTask } from "./gemini.js";
import { saveTask } from "./db.js";
import { addGoogleTask, addCalendarEvent } from "./google.js";

export async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");
  let selfChatJid = null;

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
      selfChatJid = myNumber + "@s.whatsapp.net";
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

    const myLid = sock.user?.lid;

    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe === false) continue;

      const chat = msg.key.remoteJid;
      const isSelfChat =
        chat === selfChatJid ||
        (myLid && chat === myLid);

      if (!isSelfChat) continue;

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

          await sock.sendMessage(chat, {
            react: { text: "✅", key: msg.key },
          });
        }
      } catch (err) {
        console.error("Error processing message:", err.message);
      }
    }
  });
}

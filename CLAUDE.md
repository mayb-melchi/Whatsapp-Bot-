# WhatsApp Todo Bot

A personal WhatsApp bot that listens to messages I send myself,
uses Gemini AI to detect if they're tasks, and saves them locally.

## Stack
- Node.js (ES modules)
- Baileys 6.17.16 (WhatsApp connection via QR code)
- @google/generative-ai (Gemini 2.5 Flash Lite, free tier)
- better-sqlite3 (local task storage, no cloud DB needed)
- qrcode-terminal (renders QR in terminal)
- dotenv

## Project Structure
index.js          → entry point, starts the bot
src/whatsapp.js   → Baileys connection + message listener
src/gemini.js     → sends message text to Gemini, returns task JSON
src/db.js         → SQLite setup, saveTask(), listOpenTasks()
auth/             → Baileys stores session here after QR scan
.env              → GEMINI_API_KEY=your_key_here

## How It Works
1. Bot connects to WhatsApp by scanning a QR code
2. It ONLY watches the "Message Yourself" chat (isSelfChat check)
3. Every message goes to Gemini with this extraction prompt:
   - Return ONLY JSON: { is_task, description, due_date, priority }
   - Resolve relative dates against today's date
   - is_task is false for greetings or casual chat
4. If is_task is true, save to SQLite and send a WhatsApp
   confirmation back: "✅ Logged: [description] (due [date])"

## Context
I am a graphic designer, software engineering student and do
admin/secretary work. Messages I forward to myself will be things
like "Send Hoista invoice by Friday" or "Submit assignment Monday".
The AI needs to understand informal Ghanaian English too.

## What To Build
Generate all files completely. Use ES module syntax (import/export).
Baileys default export is makeWASocket. Auth state uses
useMultiFileAuthState from baileys. Suppress Baileys internal
logs with pino at silent level.
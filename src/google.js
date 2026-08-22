import { google } from "googleapis";
import { readFileSync, existsSync } from "fs";

function getAuth() {
  let creds, token;

  if (process.env.GOOGLE_CREDENTIALS) {
    creds = JSON.parse(process.env.GOOGLE_CREDENTIALS);
    token = JSON.parse(process.env.GOOGLE_TOKEN);
  } else {
    if (!existsSync("google-credentials.json")) {
      throw new Error("Missing google-credentials.json — download it from Google Cloud Console");
    }
    if (!existsSync("google-token.json")) {
      throw new Error("Missing google-token.json — run: npm run auth-google");
    }
    creds = JSON.parse(readFileSync("google-credentials.json", "utf-8"));
    token = JSON.parse(readFileSync("google-token.json", "utf-8"));
  }

  const { client_id, client_secret, redirect_uris } =
    creds.installed || creds.web;
  const auth = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
  auth.setCredentials(token);
  return auth;
}

export async function addGoogleTask(description, dueDate) {
  const auth = getAuth();
  const tasks = google.tasks({ version: "v1", auth });

  const task = { title: description };
  if (dueDate) {
    task.due = new Date(dueDate + "T00:00:00Z").toISOString();
  }

  await tasks.tasks.insert({
    tasklist: "@default",
    requestBody: task,
  });
}

export async function addCalendarEvent(description, dueDate) {
  if (!dueDate) return;

  const auth = getAuth();
  const calendar = google.calendar({ version: "v3", auth });

  await calendar.events.insert({
    calendarId: "primary",
    requestBody: {
      summary: description,
      start: { date: dueDate },
      end: { date: dueDate },
      reminders: {
        useDefault: false,
        overrides: [{ method: "popup", minutes: 60 }],
      },
    },
  });
}

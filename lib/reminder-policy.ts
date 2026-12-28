import type {RecordItem} from "./fitness";

// Brisbane has a fixed UTC+10 offset; dates and times stored in Daystride are local.
export const LOOKAHEAD_MS = 20 * 60_000;
export const DEFAULT_PREFERENCES = {enabled: true, categories: ["event","work","activity","training","meal"], showTitle: false};
export type Preferences = typeof DEFAULT_PREFERENCES;
export function validatePreferences(input: unknown, old: Preferences = DEFAULT_PREFERENCES): Preferences {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Invalid notification preferences");
  const p = input as Partial<Preferences>;
  if (p.enabled !== undefined && typeof p.enabled !== "boolean") throw Error("enabled must be boolean");
  if (p.showTitle !== undefined && typeof p.showTitle !== "boolean") throw Error("showTitle must be boolean");
  if (p.categories !== undefined && (!Array.isArray(p.categories) || p.categories.some(x => !DEFAULT_PREFERENCES.categories.includes(x)))) throw Error("Invalid notification categories");
  return {enabled:p.enabled ?? old.enabled,showTitle:p.showTitle ?? old.showTitle,categories:p.categories === undefined ? old.categories : [...new Set(p.categories)]};
}
export function reminderFor(record: RecordItem, now: number, prefs: Preferences) {
  const d = record.details;
  if ((d.profileId!==undefined&&d.profileId!=="primary") || !prefs.enabled || record.kind !== "plan" || !["scheduled","planned"].includes(d.status) ||
      d.allDay || d.superseded || d.calendarId || d.notificationDisabled || !prefs.categories.includes(d.category)) return null;
  if (typeof d.startTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.startTime) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) return null;
  const start = Date.parse(record.date + "T" + d.startTime + ":00+10:00");
  if (!Number.isFinite(start)) return null;
  const due = start - LOOKAHEAD_MS;
  if (!Number.isFinite(now) || now < due || now >= start) return null;
  return {due: new Date(due).toISOString(), start, key: record.id + ":" + new Date(start).toISOString(),
    date: record.date, title: prefs.showTitle ? record.title.slice(0,120) : "Upcoming activity",
    body: "Scheduled for " + d.startTime + " (Brisbane time)."};
}

import { z } from "zod";

export const warScheduleSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(3).max(100),
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  kind: z.enum(["NODE_WAR", "SIEGE", "EVENT"]),
  tier: z.enum(["T1", "T2", "T3", "T4", "T5"]),
  capacity: z.number().int().min(1).max(100),
  shared: z.boolean(),
  leadHours: z.number().int().min(1).max(168),
  enabled: z.boolean(),
});
export type WarSchedule = z.infer<typeof warScheduleSchema>;
export const scheduleDays = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

// Schedules are explicitly Turkey time; no dependency on the deployment host's zone.
export function dueOccurrences(schedule: WarSchedule, now: number) {
  if (!schedule.enabled) return [];
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
  const midnight = Date.parse(`${date}T00:00:00+03:00`);
  const results: string[] = [];
  for (let day = 0; day <= 7; day++) {
    const localDate = new Date(midnight + day * 86400000 + 3 * 3600000).toISOString().slice(0, 10);
    const start = Date.parse(`${localDate}T${schedule.time}:00+03:00`);
    const weekday = new Date(`${localDate}T12:00:00Z`).getUTCDay();
    if (schedule.days.includes(weekday) && start > now && start - now <= schedule.leadHours * 3600000) results.push(new Date(start).toISOString());
  }
  return results;
}

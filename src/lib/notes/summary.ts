import { CONTACT_FIELDS, readContact, RELATIONSHIP_MAX } from "./contact";
import { feelings } from "./feelings";
import { unquote } from "./fields";
import { noteKind } from "./kind";
import { category, readPlace } from "../places/places";
import { readHobbies } from "../planner/items";
import type { Fixed, Plan } from "../planner/schedule";
import { projectTasks, readProjects } from "../projects/projects";
import { clockTime, isoDate } from "../vault/daily";
import { formatDuration, parseDuration } from "../vault/duration";
import { parseNote } from "../vault/frontmatter";
import { CLOSED_MARKS, diaryDay, findTasks } from "../vault/tasks";

export interface Around {
  notes: { path: string; content: string }[];
  plan: Plan | null;
  fixed: Fixed[];
}

/** Fields that say how a note looks or what it is, not something to read. */
export const QUIET_FIELDS = new Set(["type", "banner", "banner_icon", "icon", "date", "name"]);

/** What a note's fields say, short enough for one grey line under its title. */
export function noteSummary(path: string, content: string, around: Around): string[] {
  const { fields } = parseNote(content);
  const list = (...parts: (string | false | null | undefined)[]) =>
    parts.filter((p): p is string => !!p);
  switch (noteKind(path, content)) {
    case "day":
      return list(...daySummary(diaryDay(path)!, around), feelings(content).words.join(", "));
    case "person": {
      const c = readContact(path, content);
      const known = CONTACT_FIELDS.some((f) => f.key !== "name" && c[f.key]);
      return list(
        c.birthday && `Birthday ${shortDay(c.birthday)}`,
        c.instagram,
        c.phone,
        (known || !!fields.relationship) && `Closeness ${c.relationship} of ${RELATIONSHIP_MAX}`,
      );
    }
    case "place": {
      const p = readPlace(path, content);
      return list(category(p.category).label, p.address, unquote(fields.trip ?? ""));
    }
    case "project": {
      const [project] = readProjects([{ path, content }]);
      const open = projectTasks(project, around.notes).filter(
        (t) => !CLOSED_MARKS.includes(t.mark),
      ).length;
      const weekly = parseDuration(unquote(fields.weekly ?? ""));
      return list(
        project.status === "active"
          ? null
          : project.status[0].toUpperCase() + project.status.slice(1),
        count(open, "open task"),
        project.repo,
        !!weekly && `${formatDuration(weekly)} a week`,
      );
    }
    case "repo":
      return list(
        fields.language,
        count(Number(fields.stars) || 0, "star"),
        fields.release,
        fields.pushed && `Pushed ${shortDay(fields.pushed)}`,
      );
    case "hobbies":
      return [
        readHobbies(content).length === 1 ? "1 hobby" : `${readHobbies(content).length} hobbies`,
      ];
    default:
      return Object.entries(fields)
        .filter(([key, value]) => !QUIET_FIELDS.has(key) && unquote(value))
        .map(([key, value]) => `${key} ${unquote(value)}`);
  }
}

/** "2 events", "home by 12:45", "3h planned", "2 tasks due". */
function daySummary(iso: string, { notes, plan, fixed }: Around): string[] {
  const on = (start: string) => isoDate(new Date(start)) === iso;
  const events = fixed.filter((f) => !f.allDay && on(f.start));
  const blocks = (plan?.blocks ?? []).filter((b) => on(b.start));
  const trips = blocks.filter((b) => b.kind === "trip");
  const planned = blocks
    .filter((b) => b.item)
    .reduce((sum, b) => sum + (Date.parse(b.end) - Date.parse(b.start)) / 60_000, 0);
  const due = notes.flatMap(findTasks).filter((t) => t.due === iso && !t.done);
  const parts: string[] = [];
  if (events.length) parts.push(count(events.length, "event"));
  if (trips.length > 1) parts.push(`home by ${clockTime(new Date(trips.at(-1)!.end))}`);
  if (planned) parts.push(`${formatDuration(planned)} planned`);
  if (due.length) parts.push(`${count(due.length, "task")} due`);
  return parts;
}

function count(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** "1999-05-14" → "14 May"; anything else as written. */
function shortDay(text: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  return new Date(`${text}T12:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

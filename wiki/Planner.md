# Your calendar

The **Calendar** page has a **Week**, a **Month** and a **Year**. The arrows go as far back or ahead as you like, and clicking the title picks any day. Months and years show your Google calendars, tasks with a date, and a dot on days you wrote about; click a day to see its week, or its number in a month to open its diary.

## The week

It puts your **tasks**, **hobbies** and **projects** around your **timetable** (from Google Calendar) and the time it takes to **get ready and travel**. Once connected, the plan is also in a **LifeHQ** calendar in Google Calendar, so you can see it on your phone.

The plan covers this week and the next; other weeks show your events and dated tasks. It plans again by itself a few seconds after you change a note, when you change its settings, and every 15 minutes.

## Change the plan

- **Drag** a task, hobby or project to another time, or drag its bottom edge to make it longer. It stays there (a pin shows it), and everything else is planned around it. **Esc** while dragging puts it back.
- **Right-click** one to keep it at its time, let it move again, change its length, open its note or, for a hobby or project, **skip this week**.
- **Tasks without a day** (top right) lists what the plan leaves alone. Drag one onto the week to give it a time.
- **Delete**, or the bin in what opens when you click a block, takes it off. A hobby or project gets that much less time this week, a task is deleted from its note (it asks first), and an event of your timetable is only hidden here: it stays in Google Calendar. **Undo** brings any of them back.
- **Time for each thing** shows how much time each hobby and project got, and what doesn't fit. A skipped one can come back from there.

Your own choices are kept in `.lifehq/plan-choices.json` and sync, so every computer plans around them.

## The timer

When something in your week begins, LifeHQ asks **Are you doing it now?** The timer only starts if you say yes. **Timer**, at the bottom of the sidebar, starts one by hand for anything in today's plan or for something you type.

- **25 and 5** or **50 and 10** tell you when to take a break and when to go back, with a soft sound. Breaks don't count as time spent.
- It pauses by itself if the computer sleeps or LifeHQ is closed.
- **Finish** writes the time down and offers to tick the task. The time shows in **Time for each thing** and in the project's overview and chart. It's kept in `.lifehq/time.json`.

It asks inside LifeHQ's window: there are no system notifications.

## What it plans

### Tasks

Any task with a due date (📅) or a day to do it (⏳) gets time **before it's due**:

```markdown
- [ ] Research project proposal 📅 2026-12-20 ⏫ ⏱ 3h
- [ ] Book train tickets 📅 2026-12-19 ⏱ 30m #skippable
- [ ] Call the bank ⏳ 2026-12-17
```

- **⏱ 3h**: how long it takes (without it: the _Task length_ setting, 1 hour). Long tasks are split into blocks of up to 2 hours.
- **Priority**: 🔺 highest, ⏫ high, 🔼 medium, nothing = normal, 🔽 low, ⏬ lowest (the same signs as Obsidian's Tasks plugin).
- **#skippable**: if there's no room, leave it out instead of squeezing it in.
- Tasks are never planned on the day they're due if the days before have room.

### Hobbies

All your hobbies live in one note with `type: hobbies` (**Ctrl+K → Hobbies** makes `Hobbies.md` for you). Each hobby is a heading, a line or two about it, and its settings:

```markdown
## Guitar

Fingerstyle: the songs from the book, then my own.

- weekly: 3h
- session: 45m-1h30
- priority: high
- skippable: no
- when: evenings
- days: weekdays
- place: [[Montilivi sports centre]]
- project: [[Band demo]]
```

| Line        | What it does                                                                             |
| ----------- | ---------------------------------------------------------------------------------------- |
| `weekly`    | Time each week. Without it, the hobby isn't planned.                                     |
| `session`   | Shortest and longest block, like `45m-1h30`.                                             |
| `priority`  | `highest`, `high`, `medium`, `normal`, `low` or `lowest`.                                |
| `skippable` | `yes` (the default): left out when the week is full. `no`: always gets its time.         |
| `when`      | `mornings`, `afternoons` and/or `evenings`: preferred, not required.                     |
| `days`      | `weekdays`, `weekends`, or days like `mon, wed, fri`.                                    |
| `place`     | A place note: the trip there and back is planned too (from the place's _getting there_). |
| `project`   | A project it's part of: the calendar event lists the project's next tasks.               |

**Ctrl+K → Hobbies** lists them with how much time each one got this week. Click one to edit it.

### Projects

A project is a folder of notes ([more](GitHub#projects-and-their-repository)). Its tasks are the ones in those notes, plus tasks anywhere that link to it (`[[Band demo]]`). To give a project time every week, add the same lines as a hobby to its frontmatter:

```yaml
---
type: project
weekly: 4h
session: 1h-2h
priority: medium
---
```

Its tasks with due dates are planned like any task; the weekly blocks list its next open tasks.

## How it decides

1. **Your timetable** comes first: the events of the calendars you picked (all-day events and events marked _free_ don't block time).
2. **Getting ready and trips** go around them. Settings → Calendar → **Trips** lists kinds of events: _Uni_ (get ready 30 min, bus 45 min there and back), _Church_ (get ready 20 min, car 15 min)… An event is a kind when it's in that kind's calendar or its title has one of its words. If the event's location names a **place note**, the place's own _getting there_ is used. Classes close together share one trip: the time between them is "away", used for tasks but not hobbies.
3. **What must happen** (tasks, and hobbies or projects with `skippable: no`) is planned next, highest priority first. If it doesn't fit your usual day, it's **squeezed in**: up to an hour before your day starts or after it ends, or in shorter blocks.
4. **Skippable things** fill what's left, by priority. What doesn't fit is listed at the top of the page.
5. **The week stays steady**: blocks planned earlier keep their time while it's still free, so planning again only moves what clashes. Things that already happened count towards this week's hobby time.

Settings → Calendar → **Your day** sets when your day starts and ends, the break kept between blocks, and the length of tasks that don't say.

## Connect Google Calendar

LifeHQ talks to Google Calendar with **your own** Google sign-in client, so nobody else's app is involved. It's free and takes about 10 minutes, once.

1. Open [Google Cloud console](https://console.cloud.google.com/) and create a project called **LifeHQ**.
2. **APIs & Services → Library**: find **Google Calendar API** and **Enable** it.
3. **Google Auth Platform** (formerly _OAuth consent screen_) → **Get started**: app name _LifeHQ_, your email, audience **External**, then finish.
4. **Audience**: add your own Gmail address under **Test users**. Then press **Publish app** (_In production_). Without this, Google signs LifeHQ out every 7 days. Google will show an "unverified app" warning when you sign in: it's your own app, so choose **Advanced → Go to LifeHQ**.
5. **Clients → Create client**: type **Desktop app**, name _LifeHQ_. Copy the **Client ID** and **Client secret**.
6. In LifeHQ: **Settings → Calendar**, paste both, **Save client**, then **Connect**. Your browser opens Google's page; pick your account and allow access. LifeHQ makes a calendar called **LifeHQ**.
7. Tick the calendars to **plan around** (your uni timetable, your personal calendar).

What LifeHQ may do with your Google account: **see your list of calendars**, **read their events**, and **manage only calendars it created** (the LifeHQ one). It can't change or delete anything in your other calendars. The client secret and sign-in stay on that computer (in the app's config folder), never in the vault.

- **Two computers?** Connect on each if you like, but turn on **This computer writes the plan** on only one of them, so they don't take turns changing the LifeHQ calendar.
- **Disconnect** signs out; the LifeHQ calendar stays in Google until you delete it there.
- Changes you make to LifeHQ events in Google are replaced at the next plan: move things in the week instead.

## Colours

In the week and in Google Calendar: tasks are blue (_Blueberry_), hobbies green (_Basil_), projects yellow (_Banana_), getting ready and trips grey (_Graphite_).

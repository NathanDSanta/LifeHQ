# Dashboard

A dashboard is a grid of widgets. The grid always fills the window, so widgets grow and shrink with it. You can have several dashboards (one for your desk, one for a kitchen screen…) and pop any of them out into its own window.

## Several dashboards

Click the dashboard's **name** (top left) to switch to another dashboard, or to make a **new** one, **duplicate**, **rename**, reorder or **delete** this one. Each dashboard tab shows one dashboard; switching changes what that tab shows, so you never pile up dashboard tabs. The **Dashboard** button in the top bar goes back to the dashboard tab you have open.

## Edit a dashboard

1. Click **Edit** (top right) or press **E** in a pop-out. Dashed cells show the grid.
2. **Move** a widget: drag its title bar. A teal outline shows where it will land; red means it would overlap another widget.
3. **Resize** a widget: drag the purple corner at its bottom right.
4. **Columns and rows**: change the numbers at the top (1 to 24 each). Widgets that no longer fit are moved to free space.
5. **Add** a widget with **Add widget**; remove one with the **×** on its title bar.
6. Click **Done**.

Your dashboards are saved in your vault at `.lifehq/dashboards.json`, so they follow your vault (and sync) to other computers. The single dashboard of older versions becomes the one called **Home**.

## Pop out to another screen

**Pop out** (top right) opens the dashboard in its own window. Put it on another monitor and make it fullscreen:

- **Fullscreen**: the button, or **F11**. **Esc** leaves fullscreen.
- **Screen**: moves the window to another monitor (Windows, macOS and X11).
- **E** edits the dashboard right there; changes show in every window at once.
- The controls and the pointer hide after a few seconds; move the mouse to bring them back.
- Clicking a note or a task's note opens it in the main LifeHQ window and brings that window forward.

Each pop-out remembers, on this computer, its size, position and whether it was fullscreen. If it was still open when you quit LifeHQ, it opens again at the next start. Closing it with **×** means it stays closed.

### Wayland (niri, Hyprland, GNOME, KDE)

On Wayland the window manager places windows, so LifeHQ can't move one to a screen itself. Drag the window there and press **F11**, or let a window rule do it every time. The window title is `<dashboard name> · LifeHQ dashboard`. For niri, in `~/.config/niri/config.kdl`:

```kdl
window-rule {
    match title="^Kitchen screen · LifeHQ dashboard$"
    open-on-output "HDMI-A-1"
    open-fullscreen true
}
```

(`niri msg outputs` lists your screens' names.) Hyprland: `windowrulev2 = monitor HDMI-A-1, title:^(Kitchen screen · LifeHQ dashboard)$` and the same with `fullscreen`. KDE: **System Settings → Window Rules**.

## Widgets

| Widget        | What it does                                                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Clock         | Time and date                                                                                                                            |
| Today's diary | Today's entries; type and press Enter to add a stamped entry                                                                             |
| Tasks         | Open tasks from all notes; tick to complete                                                                                              |
| Calendar      | Switch between month, week, work week (no weekend) and day. Diary time stamps show on the timetable; tasks due that day show at the top. |
| Music         | Now playing and controls                                                                                                                 |
| Notes         | Your notes (outside the diary)                                                                                                           |
| Quick note    | Capture a line into `Inbox.md`                                                                                                           |
| Graph         | A small graph of your notes; click a dot to open it                                                                                      |

/** The windows that open over the app, one at a time. */
export type SheetId = "settings" | "hobbies" | "graph" | "keys";

/** Small bits of on-screen state that do not need saving. */
class Ui {
  sheet = $state<SheetId | null>(null);
  /** The settings category on screen. */
  settingsCategory = $state("general");
  /** "Find or do", with the text it starts with. */
  palette = $state<string | null>(null);
  /** The quick-add window, with the text it starts with. */
  quickAdd = $state<string | null>(null);
  music = $state(false);
  /** A note just made: its title is ready to be typed over. */
  naming = $state<string | null>(null);

  openSettings(category?: string) {
    if (category) this.settingsCategory = category;
    this.sheet = "settings";
  }
}

export const ui = new Ui();

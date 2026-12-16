/** Small bits of on-screen state that do not need saving. */
class Ui {
  profileOpen = $state(false);
  /** The full keymap list, like which-key's <leader>? view. */
  helpOpen = $state(false);
  /** Current Vim mode of the focused note, shown in the top bar. */
  vimMode = $state("normal");
  /** Settings float over the app, like Obsidian's, instead of being a tab. */
  settingsOpen = $state(false);
  /** The settings category on screen. */
  settingsCategory = $state("general");

  openSettings(category?: string) {
    if (category) this.settingsCategory = category;
    this.settingsOpen = true;
  }
}

export const ui = new Ui();

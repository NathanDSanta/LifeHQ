/** Small bits of on-screen state that do not need saving. */
class Ui {
  profileOpen = $state(false);
  /** The full keymap list, like which-key's <leader>? view. */
  helpOpen = $state(false);
  /** Current Vim mode of the focused note, shown in the top bar. */
  vimMode = $state("normal");
  /** The settings category on screen. */
  settingsCategory = $state("general");
}

export const ui = new Ui();

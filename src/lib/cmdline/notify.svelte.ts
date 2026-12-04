export type Level = "info" | "warn" | "error";

export interface Message {
  id: number;
  text: string;
  level: Level;
}

/** Small messages in the corner, like noice.nvim's notifications. <C-k> dismisses them. */
class Notify {
  messages = $state<Message[]>([]);
  private next = 1;

  show(text: string, level: Level = "info", ms = 3000) {
    const id = this.next++;
    this.messages = [...this.messages.slice(-4), { id, text, level }];
    setTimeout(() => this.dismiss(id), level === "error" ? ms * 2 : ms);
  }

  dismiss(id?: number) {
    this.messages = id === undefined ? [] : this.messages.filter((m) => m.id !== id);
  }
}

export const notify = new Notify();

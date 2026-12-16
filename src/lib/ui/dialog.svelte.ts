interface Ask {
  title: string;
  body?: string;
  /** Text of the confirm button. */
  confirm: string;
  danger?: boolean;
  /** GitHub-style safety: the button only works once this exact text is typed. */
  typeToConfirm?: string;
  /** Show a text field (a prompt) starting with this value. */
  input?: string;
  placeholder?: string;
  /** Hide what is typed, for passphrases. */
  secret?: boolean;
  /** Something to read or copy exactly, like a pairing code, in a monospace box. */
  code?: string;
  finish: (answer: string | null) => void;
}

export type AskOptions = Omit<Ask, "finish" | "input">;

/** A small modal for "are you sure?" and "what name?" questions, styled like the app. */
class Dialog {
  current = $state<Ask | null>(null);

  /** Resolves true when confirmed. */
  confirm(options: AskOptions): Promise<boolean> {
    return this.open({ ...options }).then((answer) => answer !== null);
  }

  /** Resolves the typed text, or null when cancelled. */
  prompt(options: AskOptions & { value?: string }): Promise<string | null> {
    return this.open({ ...options, input: options.value ?? "" });
  }

  answer(value: string | null) {
    const ask = this.current;
    this.current = null;
    ask?.finish(value);
  }

  private open(options: Omit<Ask, "finish">): Promise<string | null> {
    this.current?.finish(null);
    return new Promise((finish) => (this.current = { ...options, finish }));
  }
}

export const dialog = new Dialog();

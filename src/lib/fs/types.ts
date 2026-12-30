/** A file or folder inside the vault. Paths always use "/" and are relative to the vault root. */
export interface Entry {
  path: string;
  name: string;
  isDir: boolean;
}

/** The small set of file operations the app needs. Desktop and browser each provide one. */
export interface FileStore {
  list(dir: string): Promise<Entry[]>;
  read(path: string): Promise<string>;
  write(path: string, content: string): Promise<void>;
  remove(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  /** Moves a file or folder; fails if something already has the new name. */
  rename(from: string, to: string): Promise<void>;
  /** Creates an empty folder (and its parents). */
  mkdir(path: string): Promise<void>;
  /** When notes were made, in milliseconds, as far as the store knows. */
  times(): Promise<Record<string, number>>;
  /** Binary files, such as pictures. */
  readBytes(path: string): Promise<Uint8Array>;
  writeBytes(path: string, bytes: Uint8Array): Promise<void>;
}

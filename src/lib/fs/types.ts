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
  /** Binary files, such as 3D models (.glb). */
  readBytes(path: string): Promise<Uint8Array>;
  writeBytes(path: string, bytes: Uint8Array): Promise<void>;
}

/**
 * An in-memory stand-in for the parts of expo-file-system's `File`, `Directory`
 * and `Paths` that the backup code uses. Tests only: `vi.mock('expo-file-system', () => import('./fakeFileSystem'))`.
 */
const files = new Map<string, string>();
const folders = new Set<string>(['file:///documents/', 'file:///cache/']);

export function resetFakeFileSystem(): void {
  files.clear();
  folders.clear();
  folders.add('file:///documents/');
  folders.add('file:///cache/');
}

type PathPart = string | { uri: string };

function join(parts: PathPart[]): string {
  const [first, ...rest] = parts.map((part) => (typeof part === 'string' ? part : part.uri));
  return [first.replace(/\/+$/, ''), ...rest].join('/');
}

export const Paths = { document: { uri: 'file:///documents/' }, cache: { uri: 'file:///cache/' } };
export const FileMode = { ReadOnly: 'r', Truncate: 'w' } as const;

export class File {
  readonly uri: string;
  constructor(...parts: PathPart[]) {
    this.uri = join(parts);
  }
  get name(): string {
    return this.uri.slice(this.uri.lastIndexOf('/') + 1);
  }
  get exists(): boolean {
    return files.has(this.uri);
  }
  get size(): number {
    return new TextEncoder().encode(files.get(this.uri) ?? '').length;
  }
  create(): void {
    if (!files.has(this.uri)) files.set(this.uri, '');
  }
  write(text: string): void {
    files.set(this.uri, text);
  }
  textSync(): string {
    const text = files.get(this.uri);
    if (text === undefined) throw new Error(`no such file: ${this.uri}`);
    return text;
  }
  async base64(): Promise<string> {
    return this.textSync();
  }
  delete(): void {
    files.delete(this.uri);
  }
  rename(name: string): void {
    const target = `${this.uri.slice(0, this.uri.lastIndexOf('/') + 1)}${name}`;
    files.set(target, this.textSync());
    files.delete(this.uri);
  }
  moveSync(destination: File, options?: { overwrite?: boolean }): void {
    if (destination.exists && !options?.overwrite) throw new Error(`destination exists: ${destination.uri}`);
    files.set(destination.uri, this.textSync());
    files.delete(this.uri);
  }
  copy(destination: File): void {
    files.set(destination.uri, this.textSync());
  }
  open() {
    const bytes = new TextEncoder().encode(this.textSync());
    return { size: bytes.length, offset: 0, readBytes: (count: number) => bytes.slice(0, count), close: () => undefined };
  }
}

export class Directory {
  readonly uri: string;
  constructor(...parts: PathPart[]) {
    this.uri = `${join(parts)}/`;
  }
  get exists(): boolean {
    return folders.has(this.uri);
  }
  create(): void {
    folders.add(this.uri);
  }
  list(): Array<File | Directory> {
    return [...files.keys()]
      .filter((uri) => uri.startsWith(this.uri) && !uri.slice(this.uri.length).includes('/'))
      .map((uri) => new File(uri));
  }
  delete(): void {
    for (const uri of [...files.keys()]) if (uri.startsWith(this.uri)) files.delete(uri);
    folders.delete(this.uri);
  }
}

/** Test helpers: what is on the fake disk. */
export const readFakeFile = (uri: string): string | undefined => files.get(uri);
export const writeFakeFile = (uri: string, text: string): void => {
  files.set(uri, text);
};
export const listFakeFiles = (folderUri: string): string[] => [...files.keys()].filter((uri) => uri.startsWith(folderUri)).sort();

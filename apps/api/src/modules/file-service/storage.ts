import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface StoredFileMeta {
  storageKey: string;
  sizeBytes: number;
}

export interface FileStorage {
  put(buffer: Buffer, extension: string): Promise<StoredFileMeta>;
  get(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
}

export class LocalDiskFileStorage implements FileStorage {
  private readonly rootDir: string;

  constructor(uploadDir: string) {
    this.rootDir = path.resolve(uploadDir);
  }

  private resolveSafePath(storageKey: string): string {
    const cleanKey = path.basename(storageKey);
    if (cleanKey !== storageKey || cleanKey.includes('..') || !cleanKey) {
      throw new Error('Invalid storage key');
    }
    const target = path.resolve(this.rootDir, cleanKey);
    if (!target.startsWith(this.rootDir + path.sep) && target !== this.rootDir) {
      throw new Error('Path traversal rejected');
    }
    return target;
  }

  async put(buffer: Buffer, extension: string): Promise<StoredFileMeta> {
    await fs.mkdir(this.rootDir, { recursive: true });
    const safeExt = extension.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const storageKey = safeExt ? `${crypto.randomUUID()}.${safeExt}` : crypto.randomUUID();
    const fullPath = this.resolveSafePath(storageKey);
    await fs.writeFile(fullPath, buffer);
    return { storageKey, sizeBytes: buffer.byteLength };
  }

  async get(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(storageKey);
    return fs.readFile(fullPath);
  }

  async delete(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    await fs.rm(fullPath, { force: true });
  }
}

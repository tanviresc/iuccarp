import { ERROR_CODES } from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { MalwareScanner } from './malware-scanner.js';
import {
  detectMimeByMagicBytes,
  extensionForMime,
  type PermittedMimeType,
} from './mime-validator.js';
import type { FileStorage } from './storage.js';

export interface StoreFileResult {
  storageKey: string;
  mimeType: PermittedMimeType;
  sizeBytes: number;
  scanStatus: 'clean';
}

export class FileService {
  constructor(
    private readonly storage: FileStorage,
    private readonly scanner: MalwareScanner,
    private readonly defaultMaxBytes = 25 * 1024 * 1024
  ) {}

  async validateScanAndStore(input: {
    buffer: Buffer;
    originalName: string;
    allowedMimeTypes: PermittedMimeType[];
    maxBytes?: number;
  }): Promise<StoreFileResult> {
    const maxBytes = input.maxBytes ?? this.defaultMaxBytes;
    if (input.buffer.byteLength === 0 || input.buffer.byteLength > maxBytes) {
      throw new AppError(
        400,
        ERROR_CODES.FILE_TOO_LARGE,
        `File size must be between 1 byte and ${maxBytes} bytes`
      );
    }

    const detectedMime = detectMimeByMagicBytes(input.buffer);
    if (!detectedMime || !input.allowedMimeTypes.includes(detectedMime)) {
      throw new AppError(
        400,
        ERROR_CODES.FILE_INVALID_TYPE,
        `Unsupported or spoofed file content for "${input.originalName}"`
      );
    }

    const scanResult = await this.scanner.scan(input.buffer);
    if (!scanResult.clean) {
      throw new AppError(
        422,
        ERROR_CODES.FILE_MALWARE_DETECTED,
        `Malware detected: ${scanResult.threatName ?? 'unknown threat'}`
      );
    }

    const stored = await this.storage.put(input.buffer, extensionForMime(detectedMime));
    return {
      storageKey: stored.storageKey,
      mimeType: detectedMime,
      sizeBytes: stored.sizeBytes,
      scanStatus: 'clean',
    };
  }
}

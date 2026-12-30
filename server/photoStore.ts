import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";

/**
 * Homework photos, kept as plain files on this machine's disk.
 *
 * A photo's address ("/objects/uploads/<id>") is both where the browser
 * uploads it and where it is read back from. Ids are random, and only an id
 * this server handed out in the last few minutes can be written to, once.
 */

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const TICKET_LIFETIME_MS = 15 * 60 * 1000;
const PHOTO_PATH = /^\/objects\/uploads\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

export type PhotoSaveResult = "saved" | "not-expected" | "not-a-photo" | "too-big";

/** The kinds of picture the tutor's model can read. Decided from the file's first bytes, never its name. */
export function detectImageType(bytes: Uint8Array): string | null {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, Math.min(bytes.byteLength, 12));
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length >= 6 && (b.subarray(0, 6).toString("latin1") === "GIF87a" || b.subarray(0, 6).toString("latin1") === "GIF89a")) return "image/gif";
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

/** "/objects/uploads/<id>" from a path or a full URL; null for anything else. */
export function photoPathFrom(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 500) return null;
  let pathname = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      pathname = new URL(raw).pathname;
    } catch {
      return null;
    }
  }
  return PHOTO_PATH.test(pathname) ? pathname : null;
}

export function createPhotoStore(dir: string, now: () => number = Date.now) {
  /** Ids handed out and not yet used, with when each stops being accepted. */
  const tickets = new Map<string, number>();

  const fileFor = (photoPath: string): string | null => {
    const match = PHOTO_PATH.exec(photoPath);
    return match ? path.join(dir, match[1]) : null;
  };

  return {
    /** Hands out the address a new photo may be uploaded to. */
    newUploadPath(): string {
      tickets.forEach((expires, id) => {
        if (expires <= now()) tickets.delete(id);
      });
      const id = randomUUID();
      tickets.set(id, now() + TICKET_LIFETIME_MS);
      return `/objects/uploads/${id}`;
    },

    async save(photoPath: string, bytes: Buffer): Promise<PhotoSaveResult> {
      const match = PHOTO_PATH.exec(photoPath);
      const expires = match && tickets.get(match[1]);
      if (!match || !expires || expires <= now()) return "not-expected";
      if (bytes.length > MAX_PHOTO_BYTES) return "too-big";
      if (!detectImageType(bytes)) return "not-a-photo";
      tickets.delete(match[1]);
      await fs.mkdir(dir, { recursive: true });
      // "wx": never write over a photo that is already there.
      await fs.writeFile(path.join(dir, match[1]), bytes, { flag: "wx" });
      return "saved";
    },

    /** The stored photo, or null when there is none at that address. */
    async read(photoPath: string): Promise<{ bytes: Buffer; type: string } | null> {
      const file = fileFor(photoPath);
      if (!file) return null;
      let bytes: Buffer;
      try {
        bytes = await fs.readFile(file);
      } catch {
        return null;
      }
      const type = detectImageType(bytes);
      return type ? { bytes, type } : null;
    },

    /** Deletes a stored photo. Quietly does nothing if there is none. */
    async remove(photoPath: string): Promise<void> {
      const file = fileFor(photoPath);
      if (file) await fs.rm(file, { force: true });
    },

    /** The photo as a data URL, which is how it is handed to the tutor's model. */
    async asDataUrl(photoPath: string): Promise<string | null> {
      const photo = await this.read(photoPath);
      return photo ? `data:${photo.type};base64,${photo.bytes.toString("base64")}` : null;
    },
  };
}

export const photoStore = createPhotoStore(path.resolve(process.env.UPLOAD_DIR || "uploads"));

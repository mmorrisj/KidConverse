import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPhotoStore, detectImageType, MAX_PHOTO_BYTES, photoPathFrom } from "./photoStore";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);

describe("detectImageType", () => {
  it("knows the picture kinds the tutor can read", () => {
    expect(detectImageType(PNG)).toBe("image/png");
    expect(detectImageType(JPEG)).toBe("image/jpeg");
    expect(detectImageType(Buffer.from("GIF89a......"))).toBe("image/gif");
    expect(detectImageType(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
  });

  it("turns away everything else, whatever it is called", () => {
    expect(detectImageType(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImageType(Buffer.from("<!doctype html><script>"))).toBeNull();
    expect(detectImageType(Buffer.from("\0\0\0\x18ftypheic"))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});

describe("photoPathFrom", () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";

  it("accepts a photo address as a path or a full URL", () => {
    expect(photoPathFrom(`/objects/uploads/${id}`)).toBe(`/objects/uploads/${id}`);
    expect(photoPathFrom(`http://studybuddy.home/objects/uploads/${id}?x=1`)).toBe(`/objects/uploads/${id}`);
  });

  it("refuses anything that is not a photo address", () => {
    for (const bad of [
      "/objects/uploads/../../etc/passwd",
      `/objects/uploads/${id}/../x`,
      `/objects/uploads/${id}.png`,
      "https://evil.example/tracker.png",
      "file:///etc/passwd",
      "",
      null,
      42,
    ]) {
      expect(photoPathFrom(bad), String(bad)).toBeNull();
    }
  });
});

describe("photo store", () => {
  let dir: string;
  let clock: number;
  let store: ReturnType<typeof createPhotoStore>;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "photos-"));
    clock = 1_000_000;
    store = createPhotoStore(dir, () => clock);
  });
  afterEach(() => fs.rm(dir, { recursive: true, force: true }));

  it("saves a photo at the address it handed out and reads it back", async () => {
    const where = store.newUploadPath();
    expect(await store.save(where, PNG)).toBe("saved");
    const photo = await store.read(where);
    expect(photo?.type).toBe("image/png");
    expect(photo?.bytes.equals(PNG)).toBe(true);
    expect(await store.asDataUrl(where)).toBe(`data:image/png;base64,${PNG.toString("base64")}`);
  });

  it("takes a photo only once per address, so nobody can swap a saved one", async () => {
    const where = store.newUploadPath();
    await store.save(where, PNG);
    expect(await store.save(where, JPEG)).toBe("not-expected");
    expect((await store.read(where))?.type).toBe("image/png");
  });

  it("refuses an address it never handed out", async () => {
    expect(await store.save("/objects/uploads/123e4567-e89b-42d3-a456-426614174000", PNG)).toBe("not-expected");
    expect(await store.save("/objects/uploads/../escape", PNG)).toBe("not-expected");
    expect(await fs.readdir(dir)).toEqual([]);
  });

  it("refuses an address that was handed out too long ago", async () => {
    const where = store.newUploadPath();
    clock += 16 * 60 * 1000;
    expect(await store.save(where, PNG)).toBe("not-expected");
  });

  it("refuses files that are not pictures, and keeps the address usable", async () => {
    const where = store.newUploadPath();
    expect(await store.save(where, Buffer.from("<svg onload=alert(1)>"))).toBe("not-a-photo");
    expect(await store.save(where, PNG)).toBe("saved");
  });

  it("refuses a photo over the size limit", async () => {
    const big = Buffer.concat([JPEG, Buffer.alloc(MAX_PHOTO_BYTES)]);
    expect(await store.save(store.newUploadPath(), big)).toBe("too-big");
  });

  it("removes a photo, and only a photo", async () => {
    const where = store.newUploadPath();
    await store.save(where, PNG);
    const outside = path.join(dir, "..", `keep-${path.basename(dir)}.txt`);
    await fs.writeFile(outside, "keep me");

    await store.remove(where);
    await store.remove(where); // already gone: no error
    await store.remove(`/objects/uploads/../keep-${path.basename(dir)}.txt`);

    expect(await store.read(where)).toBeNull();
    expect(await fs.readFile(outside, "utf8")).toBe("keep me");
    await fs.rm(outside);
  });

  it("has nothing to read where no photo was saved", async () => {
    expect(await store.read(store.newUploadPath())).toBeNull();
    expect(await store.read("/objects/uploads/../../etc/passwd")).toBeNull();
    expect(await store.asDataUrl("/etc/passwd")).toBeNull();
  });
});

import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// openai.ts constructs its client at import time, which requires a key.
let openai: typeof import("./openai");

beforeAll(async () => {
  process.env.OPENAI_API_KEY ??= "test-key";
  openai = await import("./openai");
});
afterEach(() => vi.restoreAllMocks());

describe("checkConfiguredModels", () => {
  it("reports a model OpenAI no longer has", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const missing = await openai.checkConfiguredModels(async () => {
      throw Object.assign(new Error("not found"), { status: 404 });
    });
    expect(missing).toContain(openai.UTILITY_MODEL);
    expect(error).toHaveBeenCalled();
  });

  it("does not call a model missing because the network is down", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await openai.checkConfiguredModels(async () => { throw new Error("offline"); })).toEqual([]);
  });

  it("reports nothing when every model is available", async () => {
    expect(await openai.checkConfiguredModels(async () => ({}))).toEqual([]);
  });
});

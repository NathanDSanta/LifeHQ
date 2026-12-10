import { describe, expect, it } from "vitest";
import { ago, formatBytes, syncApi } from "./api";

describe("sync helpers", () => {
  it("says sizes the short way", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(48_213)).toBe("47 KB");
    expect(formatBytes(3_500_000)).toBe("3.3 MB");
  });

  it("says times the short way", () => {
    const now = 1_000_000_000;
    expect(ago(null, now)).toBe("never");
    expect(ago(now - 10_000, now)).toBe("just now");
    expect(ago(now - 5 * 60_000, now)).toBe("5 min ago");
    expect(ago(now - 3 * 3_600_000, now)).toBe("3 h ago");
    expect(ago(now - 86_400_000, now)).toBe("yesterday");
    expect(ago(now - 4 * 86_400_000, now)).toBe("4 days ago");
  });
});

describe("the browser preview's pretend sync", () => {
  it("pairs, shows example devices and refuses to back up without a passphrase", async () => {
    expect((await syncApi.overview()).paired).toBe(false);
    expect(await syncApi.pairNew()).toMatch(/^LHQ1-/);
    expect((await syncApi.status()).peers.length).toBeGreaterThan(0);
    await expect(syncApi.backupNow()).rejects.toMatch(/passphrase/);
    await syncApi.setPassphrase("correct horse battery");
    const done = await syncApi.backupNow();
    expect(done.path).toMatch(/\.lhqbackup$/);
    expect((await syncApi.backups()).local).toHaveLength(1);
  });
});

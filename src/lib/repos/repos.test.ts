import { describeRepo, repoNews, type LocalRepo } from "./repos";

const repo = (over: Partial<LocalRepo>): LocalRepo => ({
  path: `/code/${over.name ?? "app"}`,
  name: "app",
  repo: "me/app",
  branch: "main",
  behind: 0,
  ahead: 0,
  dirty: false,
  moved: 0,
  error: null,
  ...over,
});

describe("local repositories", () => {
  it("says nothing when all is well, and why when it isn't", () => {
    expect(describeRepo(repo({})).short).toBe("");
    expect(describeRepo(repo({ behind: 2, dirty: true }))).toMatchObject({ warn: true });
    expect(describeRepo(repo({ ahead: 1 })).long).toBe("1 commit to push");
  });
  it("only tells news", () => {
    const stuck = repo({ behind: 2, dirty: true });
    expect(repoNews([], [repo({ moved: 3 })])).toBe("Updated app");
    expect(repoNews([], [stuck])).toContain("left alone");
    expect(repoNews([stuck], [stuck])).toBeNull();
    expect(repoNews([], [repo({}), repo({ name: "b", error: "offline" })])).toBeNull();
  });
});

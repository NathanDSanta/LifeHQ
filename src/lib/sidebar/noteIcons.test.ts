import { defaultFolderIcon, defaultNoteIcon, filterIcons, parseIcons } from "./noteIcons";

describe("folder and note icons", () => {
  it("guesses folder icons from their names", () => {
    expect(defaultFolderIcon("Diary")).toBe("notebook-pen");
    expect(defaultFolderIcon("People")).toBe("users");
    expect(defaultFolderIcon("Random")).toBe("folder");
  });
  it("picks note icons from what the note is", () => {
    expect(defaultNoteIcon("Diary/2026/12 December/2026-12-04.md")).toBe("calendar-days");
    expect(defaultNoteIcon("People/Ana.md", "person")).toBe("user-round");
    expect(defaultNoteIcon("Notes/a.md")).toBe("file-text");
  });
  it("keeps only known icons from the saved file", () => {
    expect(parseIcons('{"a.md":"heart","b.md":"nope","c":3}')).toEqual({ "a.md": "heart" });
    expect(parseIcons("broken")).toEqual({});
  });
  it("searches icon names", () => {
    expect(filterIcons(["book-open", "book-heart", "heart"], "heart")).toEqual([
      "book-heart",
      "heart",
    ]);
    expect(filterIcons(["book-open", "heart"], "open book")).toEqual(["book-open"]);
  });
});

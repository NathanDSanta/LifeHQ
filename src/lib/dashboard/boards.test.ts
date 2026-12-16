import { describe, expect, it } from "vitest";
import { DEFAULT_LAYOUT, type Layout } from "./grid";
import {
  addBoard,
  boardId,
  findBoard,
  moveBoard,
  nextName,
  parseBoards,
  removeBoard,
  renameBoard,
  serializeBoards,
  setLayout,
} from "./boards";

const small: Layout = {
  cols: 2,
  rows: 2,
  widgets: [{ id: "c", kind: "clock", x: 0, y: 0, w: 2, h: 1 }],
};

describe("dashboard boards", () => {
  it("turns the old single dashboard into Home", () => {
    const boards = parseBoards(null, small);
    expect(boards).toHaveLength(1);
    expect(boards[0]).toMatchObject({ id: "home", name: "Home", layout: small });
  });

  it("starts from the default dashboard when nothing was saved", () => {
    expect(parseBoards(null, null)[0].layout).toEqual(DEFAULT_LAYOUT);
    expect(parseBoards("not json", null)[0].id).toBe("home");
  });

  it("saves and reads back, dropping broken entries and repeated ids", () => {
    const boards = addBoard(parseBoards(null, small), "Work screen");
    const text = serializeBoards(boards);
    const parsed = JSON.parse(text);
    parsed.boards.push({ id: "home", name: "Dup", layout: small }, { name: "no id" });
    const again = parseBoards(JSON.stringify(parsed), null);
    expect(again.map((b) => b.id)).toEqual(["home", "work-screen"]);
    expect(again[1].layout.widgets).toEqual([]);
  });

  it("puts widgets that fall outside a saved grid back inside", () => {
    const broken = {
      boards: [
        {
          id: "x",
          name: "X",
          layout: {
            cols: 2,
            rows: 2,
            widgets: [{ id: "w", kind: "clock", x: 5, y: 5, w: 1, h: 1 }],
          },
        },
      ],
    };
    const [board] = parseBoards(JSON.stringify(broken), null);
    const [widget] = board.layout.widgets;
    expect(widget.x).toBeLessThan(2);
    expect(widget.y).toBeLessThan(2);
  });

  it("makes unique ids and names", () => {
    const boards = addBoard(parseBoards(null, small), "Home");
    expect(boards.map((b) => b.id)).toEqual(["home", "home-2"]);
    expect(boardId("Écran de travail!", boards)).toBe("ecran-de-travail");
    expect(boardId("***", boards)).toBe("dashboard");
    expect(nextName(boards, "Home")).toBe("Home 2");
    expect(nextName(boards)).toBe("Dashboard");
  });

  it("renames, reorders, edits and removes, but always keeps one", () => {
    let boards = addBoard(parseBoards(null, small), "Wall");
    boards = renameBoard(boards, "wall", "  Kitchen wall ");
    expect(findBoard(boards, "wall").name).toBe("Kitchen wall");
    expect(renameBoard(boards, "wall", "   ")).toEqual(boards);
    boards = moveBoard(boards, "wall", -1);
    expect(boards[0].id).toBe("wall");
    expect(moveBoard(boards, "wall", -1)).toBe(boards);
    boards = setLayout(boards, "wall", small);
    expect(findBoard(boards, "wall").layout).toEqual(small);
    boards = removeBoard(boards, "wall");
    expect(boards.map((b) => b.id)).toEqual(["home"]);
    expect(removeBoard(boards, "home")).toHaveLength(1);
    expect(findBoard(boards, "gone").id).toBe("home");
  });
});

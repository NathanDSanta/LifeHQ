import {
  clampLevel,
  contactTemplate,
  galleryOrder,
  instagramUrl,
  isContact,
  photoDate,
  photoFolder,
  photoName,
  readContact,
} from "./contact";
import { wantsPicture } from "./instagram";

describe("contact notes", () => {
  it("recognises people", () => {
    expect(isContact("---\ntype: person\n---\n")).toBe(true);
    expect(isContact("---\ntype: book\n---\n")).toBe(false);
    expect(isContact("# Plain")).toBe(false);
  });
  it("reads the card, falling back to the note title", () => {
    const c = readContact(
      "People/Ana Ruiz.md",
      "---\ntype: person\nphone: 600\nrelationship: 14\nphoto: a.jpg\n---\n",
    );
    expect(c).toMatchObject({ name: "Ana Ruiz", phone: "600", relationship: 10, photo: "a.jpg" });
  });
  it("keeps the level between 0 and 10", () => {
    expect(clampLevel(-3)).toBe(0);
    expect(clampLevel(6.6)).toBe(7);
  });
  it("names and orders pictures by when they were added", () => {
    expect(photoFolder("People/Ana Ruiz.md")).toBe("Attachments/People/Ana Ruiz");
    expect(photoName(new Date(2026, 11, 4, 15, 30, 12), "IMG.JPEG")).toBe("2026-12-04 153012.jpeg");
    const sorted = galleryOrder([
      "x/2026-01-02 100000.jpg",
      "x/notes.txt",
      "x/2026-12-04 090000.png",
    ]);
    expect(sorted).toEqual(["x/2026-12-04 090000.png", "x/2026-01-02 100000.jpg"]);
    expect(photoDate("x/2026-12-04 090000.png")).toBe("2026-12-04");
  });
  it("links to their Instagram", () => {
    expect(instagramUrl("@ana.ruiz")).toBe("https://www.instagram.com/ana.ruiz/");
    expect(instagramUrl("not a handle")).toBe(null);
  });
  it("starts new contacts with every field", () => {
    expect(isContact(contactTemplate("Bo"))).toBe(true);
    expect(readContact("People/Bo.md", contactTemplate("Bo")).relationship).toBe(5);
  });
});

describe("Instagram pictures", () => {
  const now = Date.parse("2026-12-23");
  const auto = "Attachments/People/Ana/2026-12-01 instagram.jpg";
  it("never replace one of your own, and are asked for once a week", () => {
    const ask = (photo: string | null, asked?: string) =>
      wantsPicture({ instagram: "@ana", photo }, asked, now);
    expect(ask(null)).toBe(true);
    expect(ask(auto, "2026-12-01")).toBe(true);
    expect(ask(auto, "2026-12-20")).toBe(false);
    expect(ask("Attachments/People/Ana/2026-12-04 153012.jpg")).toBe(false);
    expect(wantsPicture({ instagram: "", photo: null }, undefined, now)).toBe(false);
  });
});

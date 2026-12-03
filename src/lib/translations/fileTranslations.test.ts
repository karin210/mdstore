import { describe, expect, it } from "vitest";
import { pick_file_translation, read_file_translations } from "./fileTranslations";

describe("read_file_translations", () => {
  it("keeps the site languages that have a file", () => {
    expect(read_file_translations({ es: "# Alineador", fr: "# Aligneur", en: "  " })).toEqual({ es: "# Alineador" });
  });

  it("treats anything but an object as none", () => {
    expect(read_file_translations(null)).toEqual({});
    expect(read_file_translations(["# Alineador"])).toEqual({});
    expect(read_file_translations({ es: 3 })).toEqual({});
  });
});

describe("pick_file_translation", () => {
  it("returns the file in the reader's language, or null for the original", () => {
    expect(pick_file_translation({ es: "# Alineador" }, "es")).toBe("# Alineador");
    expect(pick_file_translation({ es: "# Alineador" }, "en")).toBeNull();
    expect(pick_file_translation({}, "es")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import {
  fits_listing,
  listing_from_segments,
  listing_segments,
  pick_listing_translation,
  read_listing_translations,
  type ListingText,
} from "./listingTranslations";

const spanish: ListingText = {
  title: "Alineador de identidad visual",
  tagline: "Alinea tu sitio con tu marca",
  summary: "Revisa colores, tipografía y tono.",
  highlights: ["Uno", "Dos"],
  usage_steps: ["Ejecútalo en tu repo"],
  captions: ["Antes", ""],
};

const english: ListingText = {
  title: "Visual identity aligner",
  tagline: "Align your site with your brand",
  summary: "Reviews colours, type and tone.",
  highlights: ["One", "Two"],
  usage_steps: ["Run it in your repo"],
  captions: ["Before", ""],
};

const stored = { source_locale: "es", locales: { en: english } };

describe("read_listing_translations", () => {
  it("reads a stored translation", () => {
    expect(read_listing_translations(stored)).toEqual(stored);
  });

  it("treats an empty or malformed value as no translation", () => {
    expect(read_listing_translations({})).toBeNull();
    expect(read_listing_translations(null)).toBeNull();
    expect(read_listing_translations({ source_locale: "fr", locales: {} })).toBeNull();
    expect(read_listing_translations({ source_locale: "es", locales: { en: { title: "x" } } })).toBeNull();
  });

  it("drops languages the site doesn't have and the source language itself", () => {
    expect(
      read_listing_translations({ source_locale: "es", locales: { en: english, es: spanish, fr: english } }),
    ).toEqual(stored);
  });
});

describe("pick_listing_translation", () => {
  it("returns the translation for another language, with its source", () => {
    expect(pick_listing_translation(stored, "en")).toEqual({ text: english, source_locale: "es" });
  });

  it("shows the original in the source language or when nothing is stored", () => {
    expect(pick_listing_translation(stored, "es")).toBeNull();
    expect(pick_listing_translation({}, "en")).toBeNull();
    expect(pick_listing_translation({ source_locale: "es", locales: {} }, "en")).toBeNull();
  });
});

describe("fits_listing", () => {
  it("accepts a translation with the same items, empty where the original is empty", () => {
    expect(fits_listing(spanish, english)).toBe(true);
  });

  it("refuses missing text, a different number of items or a filled-in empty caption", () => {
    expect(fits_listing(spanish, { ...english, title: " " })).toBe(false);
    expect(fits_listing(spanish, { ...english, highlights: ["One"] })).toBe(false);
    expect(fits_listing(spanish, { ...english, captions: ["Before", "After"] })).toBe(false);
  });
});

describe("listing_segments / listing_from_segments", () => {
  it("flattens a listing and puts translated segments back in the same places", () => {
    const segments = listing_segments(spanish);
    expect(segments).toEqual([
      "Alineador de identidad visual",
      "Alinea tu sitio con tu marca",
      "Revisa colores, tipografía y tono.",
      "Uno",
      "Dos",
      "Ejecútalo en tu repo",
      "Antes",
      "",
    ]);
    expect(listing_from_segments(spanish, listing_segments(english))).toEqual(english);
  });
});

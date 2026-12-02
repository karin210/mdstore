import { describe, expect, it } from "vitest";
import { compare_versions, is_version, read_version } from "./version.js";

describe("is_version", () => {
  it("accepts one to three numbers", () => {
    for (const value of ["1", "0", "3.1", "10.0.2"]) expect(is_version(value)).toBe(true);
  });

  it("refuses a prefix, leading zeros, four parts and other values", () => {
    for (const value of ["v3.1", "3.01", "1.2.3.4", "", "3.", ".1", 3, null]) expect(is_version(value)).toBe(false);
  });
});

describe("read_version", () => {
  it("reads whole numbers from older servers and lockfiles as text", () => {
    expect(read_version(2)).toBe("2");
    expect(read_version("3.1")).toBe("3.1");
  });

  it("gives null for anything else", () => {
    for (const value of [1.5, -1, "v1", undefined]) expect(read_version(value)).toBeNull();
  });
});

describe("compare_versions", () => {
  it("compares part by part as numbers", () => {
    expect(compare_versions("3.10", "3.9")).toBeGreaterThan(0);
    expect(compare_versions("3.1", "4")).toBeLessThan(0);
    expect(compare_versions("1", "3.1")).toBeLessThan(0);
    expect(compare_versions("3.1", "3.1")).toBe(0);
  });

  it("puts a missing part first", () => {
    expect(compare_versions("3.1", "3.1.0")).toBeLessThan(0);
    expect(compare_versions("3.1.2", "3.1")).toBeGreaterThan(0);
  });
});

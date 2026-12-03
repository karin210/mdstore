import { describe, expect, it } from "vitest";
import { from_translator_html, to_translator_html } from "./translatorMarkup";

describe("to_translator_html", () => {
  it("escapes the text and marks code, URLs and @usernames as not to translate", () => {
    expect(to_translator_html("Run `npm test` & see <b> at https://x.dev/a, thanks @ana_b")).toBe(
      'Run <span class="notranslate">`npm test`</span> &amp; see &lt;b&gt; at ' +
        '<span class="notranslate">https://x.dev/a</span>, thanks <span class="notranslate">@ana_b</span>',
    );
  });

  it("keeps file names, but not abbreviations or decimals", () => {
    expect(to_translator_html("Creates brand-brief.md for Next.js, e.g. 2.5 times")).toBe(
      'Creates <span class="notranslate">brand-brief.md</span> for <span class="notranslate">Next.js</span>, e.g. 2.5 times',
    );
  });

  it("leaves email addresses alone and sends line breaks as <br/>", () => {
    expect(to_translator_html("Write to a@b.co\nthen wait")).toBe("Write to a@b.co<br/>then wait");
  });
});

describe("from_translator_html", () => {
  it("drops the markup, restores line breaks and decodes entities", () => {
    expect(
      from_translator_html(
        'Ejecuta <span class="notranslate">`npm test`</span> &amp; mira &lt;b&gt;<br/>y &#233;l &#x2014; fin ',
      ),
    ).toBe("Ejecuta `npm test` & mira <b>\ny él — fin");
  });

  it("round-trips text that needs no translation", () => {
    const text = "Use `a < b && c` with @team_1\nat https://example.com/x?y=1&z=2";
    expect(from_translator_html(to_translator_html(text))).toBe(text);
  });
});

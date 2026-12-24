import { describe, expect, test } from "bun:test";

import { jsonToXml, xmlName, xmlToJson } from "./xml-json";

const parse = (xml: string) => JSON.parse(xmlToJson(xml).json);

describe("xmlToJson", () => {
  test("attributes become @ keys, repeated elements a list, single ones a value", () => {
    const xml = `<?xml version="1.0"?>
<library city="Pune">
  <book id="1"><title>Dune</title><year>1965</year></book>
  <book id="2"><title>Emma</title><year>007</year></book>
  <owner>Asha</owner>
</library>`;
    expect(parse(xml)).toEqual({
      library: {
        "@city": "Pune",
        book: [
          { "@id": "1", title: "Dune", year: "1965" },
          { "@id": "2", title: "Emma", year: "007" },
        ],
        owner: "Asha",
      },
    });
    expect(xmlToJson(xml).root).toBe("library");
  });

  test("text beside attributes is #text; CDATA and entities are read; comments are dropped", () => {
    expect(parse(`<p lang="en">Fish &amp; chips <!-- note --><![CDATA[<b>raw</b>]]></p>`)).toEqual({
      p: { "@lang": "en", "#text": "Fish & chips <b>raw</b>" },
    });
  });

  test("empty elements are empty text, and spaces inside text-only elements are kept", () => {
    expect(parse(`<a><b/><c> padded </c></a>`)).toEqual({ a: { b: "", c: " padded " } });
  });

  test("namespaced names are kept as written", () => {
    expect(parse(`<s:Envelope xmlns:s="urn:x"><s:Body>1</s:Body></s:Envelope>`)).toEqual({
      "s:Envelope": { "@xmlns:s": "urn:x", "s:Body": "1" },
    });
  });

  test("broken XML names the line and column", () => {
    expect(() => xmlToJson("<a>\n  <b>1</b>\n  <c>\n</a>")).toThrow(/not valid XML at line 3, column \d+/);
    expect(() => xmlToJson("just words")).toThrow(/not valid XML/);
  });
});

describe("jsonToXml", () => {
  test("one top-level key is the root; @ keys are attributes; lists repeat the element", () => {
    const { xml } = jsonToXml(JSON.stringify({ order: { "@id": "7", item: ["tea", "cake"], note: null, paid: true, total: 12.5 } }));
    expect(xml).toBe(`<?xml version="1.0" encoding="UTF-8"?>
<order id="7">
  <item>tea</item>
  <item>cake</item>
  <note/>
  <paid>true</paid>
  <total>12.5</total>
</order>
`);
  });

  test("special characters are escaped so the XML stays valid", () => {
    const { xml } = jsonToXml(JSON.stringify({ a: { "@q": `say "hi" & <go>`, "#text": "1 < 2 & 3 > 2" } }));
    expect(xml).toContain(`<a q="say &quot;hi&quot; &amp; &lt;go&gt;">1 &lt; 2 &amp; 3 &gt; 2</a>`);
    expect(parse(xml)).toEqual({ a: { "@q": `say "hi" & <go>`, "#text": "1 < 2 & 3 > 2" } });
  });

  test("several top-level keys or a list go inside <root>", () => {
    expect(parse(jsonToXml(`{"a":1,"b":2}`).xml)).toEqual({ root: { a: "1", b: "2" } });
    expect(parse(jsonToXml(`[1,2]`).xml)).toEqual({ root: { item: ["1", "2"] } });
  });

  test("keys that cannot be XML names are made safe and reported", () => {
    const { xml, renamed } = jsonToXml(`{"data":{"first name":"A","2nd":"B"}}`);
    expect(parse(xml)).toEqual({ data: { first_name: "A", _2nd: "B" } });
    expect(renamed.sort()).toEqual(["2nd", "first name"]);
    expect(xmlName("ok-name.v2")).toBe("ok-name.v2");
  });

  test("XML read into JSON and written back gives the same data", () => {
    const xml = `<feed version="2"><entry id="a"><t>One</t></entry><entry id="b"><t>Two &amp; more</t></entry><empty/></feed>`;
    const once = xmlToJson(xml).json;
    expect(xmlToJson(jsonToXml(once).xml).json).toBe(once);
  });

  test("broken JSON names the line", () => {
    expect(() => jsonToXml(`{\n  "a": 1,\n  "b": \n}`)).toThrow(/not valid JSON at line \d+/);
  });
});

import { parseAllDocuments, stringify } from "yaml";

import { jsonErrorAt } from "./json-where";

/** YAML to JSON. Several documents (split by ---) become one JSON list. */
export function yamlToJson(text: string): { json: string; documents: number } {
  const docs = parseAllDocuments(text.replace(/^\uFEFF/, ""), { merge: true });
  const list = Array.isArray(docs) ? docs : [docs];
  for (const doc of list) {
    const error = doc.errors[0];
    if (error) {
      const at = error.linePos?.[0];
      throw new Error(`is not valid YAML${at ? ` at line ${at.line}, column ${at.col}` : ""}: ${error.message.split("\n")[0].replace(/ at line \d+, column \d+:?$/, "")}`);
    }
  }
  const values = list.filter((doc) => doc.contents !== null).map((doc) => doc.toJS());
  if (values.length === 0) throw new Error("is empty");
  const value = values.length === 1 ? values[0] : values;
  return { json: `${JSON.stringify(value, null, 2)}\n`, documents: values.length };
}

/**
 * JSON to YAML, written by YAML 1.1 rules: strings like yes, on, n and 2024-01-01 are quoted, so
 * every reader (old PyYAML, Kubernetes, Rails, Ansible) gets back exactly what the JSON said.
 */
export function jsonToYaml(text: string): { yaml: string } {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    const at = jsonErrorAt(text);
    throw new Error(`is not valid JSON${at ? ` at line ${at.line}, column ${at.column}` : ""}`);
  }
  return { yaml: stringify(value, { lineWidth: 0, version: "1.1" }) };
}

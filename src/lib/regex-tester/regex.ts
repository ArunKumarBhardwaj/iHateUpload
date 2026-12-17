export type RegexInput = {
  pattern: string;
  flags: string;
  text: string;
  replacement: string | null;
};

type Match = {
  start: number;
  end: number;
  captures: [string, string | undefined][];
};

export type RegexResult =
  | { error: string }
  | { matches: Match[]; output: string | null };

export const maxDetails = 200;
const maxMatches = 5000;
const maxOutput = 500_000;

// Account for each substitution before joining it. A single $' can copy almost the entire input.
function expand(template: string, match: RegExpExecArray, remaining: number) {
  const tokens = match.groups ? /\$(\$|&|`|'|\d{1,2}|<[^>]*>)/g : /\$(\$|&|`|'|\d{1,2})/g;
  return template.replace(tokens, (token, key: string) => {
    let value = token;
    if (key === "$") value = "$";
    else if (key === "&") value = match[0];
    else if (key === "`") value = match.input.slice(0, match.index);
    else if (key === "'") value = match.input.slice(match.index + match[0].length);
    else if (key.startsWith("<") && match.groups) value = match.groups[key.slice(1, -1)] ?? "";
    else if (+key > 0 && +key < match.length) value = match[+key] ?? "";
    else if (key.length === 2 && +key[0] > 0 && +key[0] < match.length) {
      value = (match[+key[0]] ?? "") + key[1];
    }
    remaining -= value.length;
    if (remaining < 0) throw new Error("Replacement exceeds 500,000 characters.");
    return value;
  });
}

export function evaluateRegex({ pattern, flags, text, replacement }: RegexInput): RegexResult {
  if (!pattern) return { error: "Enter a pattern to start matching." };
  if (text.length > 200_000) return { error: "Use up to 200,000 characters of test text." };
  if (pattern.length > 4096 || (replacement?.length ?? 0) > 4096) {
    return { error: "Use up to 4,096 characters per pattern or replacement." };
  }
  try {
    const regex = new RegExp(pattern, flags);
    const matches: Match[] = [];
    let cursor = 0;
    let output = "";
    let captureSize = 0;
    for (let match = regex.exec(text); match; match = regex.exec(text)) {
      if (matches.length === maxMatches) return { error: "Over 5,000 matches. Narrow the pattern or shorten the text." };
      const start = match.index;
      const end = start + match[0].length;
      const captures: Match["captures"] = [];
      if (matches.length < maxDetails) {
        for (let i = 1; i < match.length; i++) captures.push(["$" + i, match[i]]);
        for (const [name, value] of Object.entries(match.groups ?? {})) captures.push(["$<" + name + ">", value]);
        for (const [key, value] of captures) captureSize += 64 + key.length + (value?.length ?? 0);
        if (captureSize > maxOutput) return { error: "Too much capture data. Use fewer groups or shorter text." };
      }
      matches.push({ start, end, captures });
      if (replacement !== null) {
        output += text.slice(cursor, start);
        output += expand(replacement, match, maxOutput - output.length);
        if (output.length > maxOutput) return { error: "Replacement exceeds 500,000 characters." };
        cursor = end;
      }
      if (!regex.global) break;
      if (start === end) {
        regex.lastIndex += regex.unicode && (text.codePointAt(end) ?? 0) > 0xffff ? 2 : 1;
      }
    }
    if (replacement !== null) output += text.slice(cursor);
    if (output.length > maxOutput) return { error: "Replacement exceeds 500,000 characters." };
    return { matches, output: replacement === null ? null : output };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Invalid regular expression." };
  }
}

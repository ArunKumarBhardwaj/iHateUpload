import { evaluateRegex, type RegexInput } from "./regex";

self.onmessage = ({ data }: MessageEvent<RegexInput>) => {
  self.postMessage(evaluateRegex(data));
};

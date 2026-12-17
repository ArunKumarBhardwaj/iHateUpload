"use client";

import { useEffect, useState } from "react";
import { Copy, Eye, EyeOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckRow, Slider } from "@/components/workbench/controls";
import { generatePassword, passwordGroups } from "@/lib/generators";

const defaults = { length: 20, groups: Object.values(passwordGroups), avoidSimilar: false };

export function PasswordGenerator() {
  const [settings, setSettings] = useState(defaults);
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(true);
  const [message, setMessage] = useState("");

  function refresh(next: typeof defaults) {
    setSettings(next);
    setPassword(generatePassword(next.length, next.groups, next.avoidSimilar));
    setMessage("");
  }

  useEffect(() => {
    // Generate the first secret only after hydration, never in page HTML.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh(defaults);
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setMessage("Copied to clipboard.");
    } catch {
      setVisible(true);
      setMessage("Select the password above and copy it manually.");
    }
  }

  return (
    <div className="float grid gap-6 rounded-[1.75rem] p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
      <div className="flex min-w-0 flex-col justify-center rounded-2xl bg-surface p-5 sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-ink">Your password</h2>
          <Button variant="ghost" size="icon" aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</Button>
        </div>
        <output className="my-6 block min-h-20 font-mono text-2xl leading-relaxed font-semibold wrap-anywhere text-ink select-all sm:text-3xl">
          {visible ? password : "•".repeat(password.length)}
        </output>
        <div className="flex flex-wrap gap-3">
          <Button className="glossy h-12 rounded-full px-6" onClick={copy} disabled={!password}>
            <Copy />Copy password
          </Button>
          <Button className="h-12 rounded-full" variant="outline" onClick={() => refresh(settings)}>
            <RefreshCw />Generate again
          </Button>
        </div>
        <p role="status" className="mt-4 text-sm text-muted-foreground">{message || "Generated in this tab. Save it in your password manager."}</p>
      </div>
      <div className="space-y-5 py-2">
        <Slider label="Length" min={8} max={128} unit="" value={settings.length} disabled={false}
          onChange={length => refresh({ ...settings, length })} />
        <fieldset className="space-y-4">
          <legend className="mb-3 font-semibold text-ink">Include characters</legend>
          {Object.entries(passwordGroups).map(([label, chars]) => {
            const enabled = settings.groups.includes(chars);
            return <CheckRow key={label} label={label + " (" + chars.slice(0, 3) + ")"}
              disabled={enabled && settings.groups.length === 1} checked={enabled}
              onChange={checked => refresh({ ...settings, groups: checked
                ? [...settings.groups, chars] : settings.groups.filter(g => g !== chars) })} />;
          })}
        </fieldset>
        <div className="border-t border-ink/10 pt-4">
          <CheckRow label="Avoid similar characters" note="Exclude 0, O, 1, I and l." checked={settings.avoidSimilar}
            disabled={false} onChange={avoidSimilar => refresh({ ...settings, avoidSimilar })} />
        </div>
      </div>
    </div>
  );
}

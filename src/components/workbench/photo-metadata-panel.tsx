"use client";

import { useEffect, useState } from "react";
import { MapPin, ShieldCheck } from "lucide-react";

import type { FileItem } from "@/lib/job";
import { photoKind, readPhotoMetadata, type PhotoFinding } from "@/lib/image-tools/photo-metadata";

/** A long batch lists the first few; every file is still cleaned. */
const SHOWN = 12;

type Read = { findings: PhotoFinding[]; heic: boolean } | "unreadable";

/** What each photo gives away, before it is cleaned. */
export function PhotoMetadataPanel({ files }: { files: FileItem[] }) {
  const [read, setRead] = useState<ReadonlyMap<string, Read>>(new Map());
  const shown = files.slice(0, SHOWN);
  const key = shown.map((f) => f.id).join("|");

  useEffect(() => {
    let live = true;
    void (async () => {
      const next = new Map<string, Read>();
      for (const item of shown) {
        try {
          const bytes = new Uint8Array(await item.file.arrayBuffer());
          const heic = String.fromCharCode(...bytes.subarray(4, 8)) === "ftyp";
          if (!heic && photoKind(bytes) === "other") throw new Error("Not a photo.");
          next.set(item.id, { findings: heic ? [] : readPhotoMetadata(bytes), heic });
        } catch {
          next.set(item.id, "unreadable");
        }
      }
      if (live) setRead(next);
    })();
    return () => {
      live = false;
    };
    // `key` names the files; the array itself is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <ul className="space-y-3">
      {shown.map((item) => {
        const entry = read.get(item.id);
        return (
          <li key={item.id} className="rounded-xl border border-ink/10 bg-card p-3">
            <p className="truncate text-sm font-medium text-ink" title={item.name}>
              {item.name}
            </p>
            {!entry ? (
              <p className="text-sm text-muted-foreground">Reading…</p>
            ) : entry === "unreadable" ? (
              <p className="text-sm text-destructive">This photo is damaged and cannot be read.</p>
            ) : entry.heic ? (
              <p className="text-sm text-muted-foreground">
                HEIC hides its details deeper. The clean copy is a JPG with none of them.
              </p>
            ) : entry.findings.length === 0 ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <ShieldCheck className="size-4 text-signal" aria-hidden />
                Nothing hidden in this one.
              </p>
            ) : (
              <dl className="mt-1 space-y-1 text-sm">
                {entry.findings.map((finding) => (
                  <div key={finding.label} className="flex gap-2">
                    <dt className="flex w-28 shrink-0 items-start gap-1 text-muted-foreground">
                      {finding.sensitive ? (
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-label="Personal" />
                      ) : null}
                      {finding.label}
                    </dt>
                    <dd className="min-w-0 break-words text-ink">{finding.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        );
      })}
      {files.length > SHOWN ? (
        <li className="text-xs text-muted-foreground">
          And {files.length - SHOWN} more. Every photo is cleaned.
        </li>
      ) : null}
    </ul>
  );
}

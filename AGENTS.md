<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# iHateUpload

Privacy-first file tools: every tool runs in the browser tab. Nothing is uploaded.

Use Poteto Mode for all work in this project. Read `pstack/skills/poteto-mode/SKILL.md` from `cursor/plugins` using the command below. For new tools, check JellyKit’s most-used list and prioritize popular features that iHateUpload lacks. Skip a feature that people already get in one step from their browser, operating system or a common extension, such as screen recording or screenshots. Build what needs a real file tool.

## Starting a feature

Before writing code, do both of these and say what you chose:

1. **Use pstack** and add a specialist skill when useful. None are installed locally, so read the SKILL.md from GitHub with `gh api repos/<repo>/contents/<path>/SKILL.md --jq .content | base64 -d`. If `gh` is refused for that repository, `git clone --depth 1 https://github.com/<repo>` and read the file there:
   - **pstack** by Lauren Tan (poteto), `cursor/plugins`, path `pstack/skills/<name>`. Good for features: `figure-it-out`, `architect`, `tdd`, `principle-prove-it-works`, `show-me-your-work`, `blast-radius`, `unslop`.
   - **Matt Pocock's skills**, `mattpocock/skills`, path `skills/engineering/<name>`. Good for features: `research`, `to-spec`, `implement-spec`, `tdd`, `diagnosing-bugs`, `code-review`.
   - **Anthropic agent skills**, `anthropics/skills`, path `skills/<name>`. Use for file formats and testing: `pdf`, `docx`, `xlsx`, `pptx`, `webapp-testing`, `frontend-design`.
2. **Pick the language.** Use TypeScript unless Rust/WASM or a C/C++ library built with Emscripten would be much faster or more accurate. Name the library and the reason. It must run client-side, with no GPL/AGPL licences.

## Commands

- Dev server: `bun run dev` (port 43127)
- Tests: `bun test <file>` (bun's runner, not vitest). Add each new test file to the `test` script in `package.json`.
- Typecheck: `npx tsc --noEmit`. Lint: `npx eslint <files>`.

## Brand

The brand is fixed. Do not change or offer to change any of it unless the owner asks.

- **Logo:** the i and U drawn in one line, in `src/components/logo.tsx`. Use `<Logo />` so the mark and the name stay together. Do not redraw, recolour, tilt or outline it.
- **Name:** always written iHateUpload, in Gabarito bold.
- **Colours:** near-black `#1f1d26`, lilac `#d9ceff` and violet `#5a45d6`. On dark, the logo is `#f6f4fa` with a `#c4b5ff` dot. The rest of the palette is in `src/app/globals.css`.
- **Icons:** `src/app/icon.svg`, both `favicon.ico` files, `apple-icon.png`, `public/icon-*.png` and `public/vercel-project-icon.png` are the same drawing on lilac. Change them together.

## Rules

- Test data must be synthetic: generate PDFs and images in code. Never use the user's personal files.
- When matching a competitor's feature (iLovePDF, ihatepdf.cv), check their real behaviour first and match their defaults unless ours is clearly better for users.
- Verify UI changes in the browser before calling them done. Reuse one test tab when possible and close test tabs and browser sessions in a finally block to release memory. Leave the user’s tabs alone.
- Commit as the repository owner, never as Claude, and add Claude only as a `Co-Authored-By` line. Cloud sessions start with Claude's git identity, so before the first commit run: `git config user.name arunbhardwaj && git config user.email "$(git log --author=arunbhardwaj -1 --format=%ae)"`.

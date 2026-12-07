// A run's tool calls read into something a person can look at (a file with its lines, matches by file, a file list, a command and
// its output, a diff, a link) instead of raw JSON: the transcript's reading (run-transcript.tsx). Ported as it is from the real
// app's lib/toolViews.ts (apps/frontend, unit-tested there in tests/toolViews.test.ts), so real entries read the same here.

export type ToolView =
  | { type: "read"; file: string; path: string; from: number | null; to: number | null; code: string }
  | { type: "search"; pattern: string; where: string; matches: { file: string; line: number | null; text: string }[]; files: string[] }
  | { type: "files"; pattern: string; where: string; files: string[] }
  | { type: "command"; command: string; description: string; output: string }
  | { type: "edit"; file: string; path: string; before: string; after: string }
  | { type: "write"; file: string; path: string; code: string }
  | { type: "web"; url: string; query: string; output: string }
  | { type: "other"; tool: string; input: string; output: string };

const BOX_CHECKOUT = /^\/home\/[^/]+\/project\/[^/]+\/(.*)$/;

/** A path inside the box's checkout, from the repository's root ("/home/coder/project/atlas/apps/x.py" -> "apps/x.py"). */
export function relPath(p: string): string {
  const s = String(p || "").trim();
  const m = BOX_CHECKOUT.exec(s.endsWith("/") ? s : `${s}/`);
  if (!m) return s;
  if (!m[1]) return "the repository";
  return s.endsWith("/") ? m[1] : m[1].replace(/\/$/, "");
}

/** The last part of a path. */
export function baseName(p: string): string {
  const parts = String(p || "").replace(/\/+$/, "").split("/");
  return parts[parts.length - 1] || p;
}

/** The view of one tool call and its result: the first parser that recognises it, or the raw call. */
export function toolView(tool: string, input: string, result: string): ToolView {
  const t = tool || "";
  const r = result || "";
  // A call the tool refused ("No such tool available", a bad argument): not a read, a search or a list at all.
  if (toolError(r)) return { type: "other", tool: t, input: input || "", output: r };
  return parseRead(t, input, r) ?? parseSearch(t, input, r) ?? parseFiles(t, input, r) ?? parseCommand(t, input, r)
    ?? parseWeb(t, input, r) ?? parseEdit(t, input, r) ?? { type: "other", tool: t, input: input || "", output: r };
}

/** A one-line title for a view ("Read live.py · lines 20–70", "Searched for def .*run in live.py · 2 matches"). */
export function toolTitle(v: ToolView): string {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  switch (v.type) {
    case "read":
      return `Read ${v.file}${v.from !== null && v.to !== null ? ` · lines ${v.from}–${v.to}` : ""}`;
    case "search":
      return `Searched for ${v.pattern} in ${v.where} · ${v.matches.length ? n(v.matches.length, "match", "matches") : n(v.files.length, "file", "files")}`;
    case "files":
      return `${v.pattern ? `Listed ${v.pattern}` : "Listed"} in ${v.where} · ${n(v.files.length, "file", "files")}`;
    case "command":
      return v.description ? `Ran: ${v.description}` : "Ran a command";
    case "edit":
      return `Edited ${v.file}`;
    case "write":
      return `Wrote ${v.file} · ${n(v.code ? v.code.replace(/\n$/, "").split("\n").length : 0, "line", "lines")}`;
    case "web":
      return v.url ? `Opened ${hostOf(v.url)}` : `Searched the web for ${v.query}`;
    default:
      return `Called ${v.tool}`;
  }
}

function hostOf(url: string): string {
  const m = /^https?:\/\/([^/]+)/.exec(url);
  return m ? m[1] : url;
}

const PREAMBLE = /^(You are an assistant doing one job[^\n]*)\n+([\s\S]*)$/;

/** The job as the agent wrote it, with the box's fixed preamble taken off ("You are an assistant doing one job …"). */
export function jobText(text: string): { preamble: string; job: string } {
  const s = String(text || "").replace(/^"|"$/g, "");
  const m = PREAMBLE.exec(s);
  return m ? { preamble: m[1], job: m[2] } : { preamble: "", job: s };
}

// Parses a Read/read call and its numbered output into a read view; returns null on any unexpected shape.
export function parseRead(tool: string, input: string, result: string): ToolView | null {
  if (tool !== "Read" && tool !== "read") return null;
  if (typeof result !== "string") return null;
  let args: unknown;
  try {
    args = JSON.parse(input);
  } catch {
    return null;
  }
  if (typeof args !== "object" || args === null || Array.isArray(args)) return null;
  const rec = args as Record<string, unknown>;
  const p =
    typeof rec.file_path === "string" ? rec.file_path
    : typeof rec.filePath === "string" ? rec.filePath
    : null;
  if (p === null || p === "") return null;

  const claudeLine = /^\s*(\d+)(?:\t|→)(.*)$/;
  const openCodeLine = /^\s*(\d+)\| ?(.*)$/;
  const codeLines: string[] = [];
  let from: number | null = null;
  let to: number | null = null;
  for (const raw of result.replace(/\r/g, "").split("\n")) {
    const m = claudeLine.exec(raw) ?? openCodeLine.exec(raw);
    if (!m) continue;
    const n = Number(m[1]);
    if (from === null) from = n;
    to = n;
    codeLines.push(m[2] ?? "");
  }


  return {
    type: "read",
    file: baseName(p),
    path: relPath(p),
    from,
    to,
    code: codeLines.join("\n"),
  };
}

// Parses a Grep/grep call and its result into a search view; returns null on unexpected input.
export function parseSearch(tool: string, input: string, result: string): ToolView | null {
  if (tool !== "Grep" && tool !== "grep") return null;
  let args: unknown;
  try {
    args = JSON.parse(input);
  } catch {
    return null;
  }
  if (typeof args !== "object" || args === null) return null;
  const a = args as Record<string, unknown>;
  if (typeof a.pattern !== "string") return null;
  const path = typeof a.path === "string" && a.path !== "" ? a.path : null;
  const where = path !== null ? relPath(path) : "the repository";
  const mode = typeof a.output_mode === "string" ? a.output_mode : "files_with_matches";

  const matches: { file: string; line: number | null; text: string }[] = [];
  const files: string[] = [];
  const seen = new Set<string>();
  // Adds a file once, stored relative to the repository.
  const addFile = (abs: string): string => {
    const rel = relPath(abs);
    if (!seen.has(rel)) {
      seen.add(rel);
      files.push(rel);
    }
    return rel;
  };

  const trimmed = result.trim();
  const empty = trimmed === "" || trimmed === "No files found" || trimmed === "No matches found";

  if (!empty) {
    const rows = result
      .split("\n")
      .map((l) => l.replace(/\r$/, ""))
      .filter((l) => l.trim() !== "");
    if (rows.length > 0 && /^Found \d+ /.test(rows[0])) rows.shift();

    if (tool === "grep") {
      // OpenCode: a "path:" header followed by indented "Line N: text" rows.
      let current: string | null = null;
      for (const raw of rows) {
        const m = /^ {2}Line (\d+): ?(.*)$/.exec(raw);
        if (m) {
          if (current === null) return null;
          matches.push({ file: relPath(current), line: Number(m[1]), text: m[2].trim() });
          continue;
        }
        const h = /^(.+):$/.exec(raw);
        if (h) {
          current = addFile(h[1]);
          continue;
        }
        return null;
      }
    } else if (mode === "content") {
      // Claude Code content mode: "file:line:text", or "line:text" when one file was searched.
      for (const raw of rows) {
        // Context lines ("a.py-12-text") and "--" separators from -A/-B/-C carry no match.
        if (raw === "--" || /^.+?-\d+-/.test(raw) || /^\d+-/.test(raw)) continue;
        const withFile = /^(.+?):(\d+):(.*)$/.exec(raw);
        if (withFile) {
          const file = addFile(withFile[1]);
          matches.push({ file, line: Number(withFile[2]), text: withFile[3].trim() });
          continue;
        }
        const bare = /^(\d+):(.*)$/.exec(raw);
        if (bare && path !== null) {
          const file = addFile(path);
          matches.push({ file, line: Number(bare[1]), text: bare[2].trim() });
          continue;
        }
        return null;
      }
    } else if (mode === "count") {
      // Claude Code count mode: "file:count" rows, so only the files are kept.
      for (const raw of rows) {
        const m = /^(.+):(\d+)$/.exec(raw);
        if (!m) return null;
        addFile(m[1]);
      }
    } else {
      // Claude Code files_with_matches mode: one absolute path per row.
      for (const raw of rows) addFile(raw.trim());
    }
  }

  return { type: "search", pattern: a.pattern, where, matches, files };
}

// Parses Glob/glob and OpenCode list calls into a "files" view; returns null for other tools or bad input.
export function parseFiles(tool: string, input: string, result: string): ToolView | null {
  try {
    const args: unknown = JSON.parse(input);
    if (typeof args !== "object" || args === null) return null;
    const { pattern, path } = args as { pattern?: unknown; path?: unknown };
    const where = typeof path === "string" && path !== "" ? relPath(path) : "the repository";
    const lines = result.split("\n").filter((line) => line.trim() !== "");

    if (tool === "Glob" || tool === "glob") {
      if (typeof pattern !== "string") return null;
      const none = ["No files found", "No matches found"].includes(result.trim());
      const files = none ? [] : lines.map((line) => relPath(line.trim()));
      return { type: "files", pattern, where, files };
    }

    if (tool === "list") {
      const files: string[] = [];
      // prefixes[d] is the relative path of the directory at depth d; depth 0 is the repository root
      const prefixes = [""];
      for (const [i, line] of lines.entries()) {
        const indent = line.length - line.trimStart().length;
        // The first line is the listed directory itself
        if (i === 0) continue;
        const depth = Math.floor(indent / 2);
        const name = line.trim();
        const rel = (prefixes[depth - 1] ?? "") + name;
        files.push(rel);
        if (name.endsWith("/")) {
          prefixes[depth] = rel;
          prefixes.length = depth + 1;
        }
      }
      return { type: "files", pattern: "", where, files };
    }

    return null;
  } catch {
    return null;
  }
}

// Parses a Bash/bash tool call into a command view; the result string is kept as-is.
export function parseCommand(tool: string, input: string, result: string): ToolView | null {
  if (tool !== "Bash" && tool !== "bash") return null;
  try {
    const args: unknown = JSON.parse(input);
    if (typeof args !== "object" || args === null) return null;
    const { command, description } = args as { command?: unknown; description?: unknown };
    if (typeof command !== "string") return null;
    return {
      type: "command",
      command,
      description: typeof description === "string" ? description : "",
      output: result,
    };
  } catch {
    return null;
  }
}

// Parses a WebFetch/webfetch or WebSearch tool call into a web view; the result string is kept as-is.
export function parseWeb(tool: string, input: string, result: string): ToolView | null {
  const isFetch = tool === "WebFetch" || tool === "webfetch";
  const isSearch = tool === "WebSearch";
  if (!isFetch && !isSearch) return null;
  try {
    const args: unknown = JSON.parse(input);
    if (typeof args !== "object" || args === null) return null;
    const { url, query, prompt, format } = args as {
      url?: unknown;
      query?: unknown;
      prompt?: unknown;
      format?: unknown;
    };
    if (isFetch) {
      if (typeof url !== "string") return null;
      void format; // "markdown" and the like say how to fetch, not what was asked
      const text = typeof prompt === "string" ? prompt : "";
      return { type: "web", url, query: text, output: result };
    }
    if (typeof query !== "string") return null;
    return { type: "web", url: "", query, output: result };
  } catch {
    return null;
  }
}

// Turns an Edit, MultiEdit or Write call into an edit or write view; null when the shape is unexpected
export function parseEdit(tool: string, input: string, _result: string): ToolView | null {
  let args: unknown;
  try {
    args = JSON.parse(input);
  } catch {
    return null;
  }
  if (typeof args !== "object" || args === null || Array.isArray(args)) return null;
  const a = args as Record<string, unknown>;
  const name = tool.toLowerCase();
  const fileValue = a.file_path ?? a.filePath;
  if (typeof fileValue !== "string" || fileValue === "") return null;
  const file = fileValue;

  if (name === "write") {
    const content = a.content;
    if (typeof content !== "string") return null;
    return { type: "write", file: baseName(file), path: relPath(file), code: content };
  }

  if (name === "edit") {
    const before = a.old_string ?? a.oldString;
    const after = a.new_string ?? a.newString;
    if (typeof before !== "string" || typeof after !== "string") return null;
    return { type: "edit", file: baseName(file), path: relPath(file), before, after };
  }

  if (name === "multiedit") {
    const edits = a.edits;
    if (!Array.isArray(edits) || edits.length === 0) return null;
    const befores: string[] = [];
    const afters: string[] = [];
    for (const edit of edits) {
      if (typeof edit !== "object" || edit === null) return null;
      const e = edit as Record<string, unknown>;
      const b = e.old_string ?? e.oldString;
      const af = e.new_string ?? e.newString;
      if (typeof b !== "string" || typeof af !== "string") return null;
      befores.push(b);
      afters.push(af);
    }
    return {
      type: "edit",
      file: baseName(file),
      path: relPath(file),
      before: befores.join("\n…\n"),
      after: afters.join("\n…\n"),
    };
  }

  return null;
}

// Builds a single-hunk unified diff with every before line removed and every after line added
export function unifiedDiff(file: string, before: string, after: string): string {
  const oldLines = before === "" ? [] : before.split("\n");
  const newLines = after === "" ? [] : after.split("\n");
  const out = [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@ -${oldLines.length ? 1 : 0},${oldLines.length} +${newLines.length ? 1 : 0},${newLines.length} @@`,
    ...oldLines.map((line) => `-${line}`),
    ...newLines.map((line) => `+${line}`),
  ];
  return out.join("\n");
}

const TOOL_ERROR = /<tool_use_error>([\s\S]*?)<\/tool_use_error>/;

/** The refusal in a tool's result (Claude Code wraps them in <tool_use_error>), or "". */
export function toolError(result: string): string {
  const m = TOOL_ERROR.exec(result || "");
  return m ? m[1].trim() : "";
}

/** A short place for a row: a file's name, or the last folder of a directory, or "the repository". */
function shortPlace(where: string): string {
  if (!where || where === "the repository") return "the repository";
  return baseName(where);
}

/**
 * One line for a tool call in the transcript's timeline: what it did, kept short enough for a narrow panel, and the
 * count or range that goes on the right ("Searched gateway.py for “def ”" · "12 matches").
 */
export function toolSummary(v: ToolView): { title: string; meta: string } {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  switch (v.type) {
    case "read":
      return { title: `Read ${v.file}`, meta: v.from !== null && v.to !== null ? `lines ${v.from}–${v.to}` : "" };
    case "search": {
      const count = v.matches.length ? n(v.matches.length, "match", "matches") : n(v.files.length, "file", "files");
      return { title: `Searched ${shortPlace(v.where)} for “${v.pattern}”`, meta: count };
    }
    case "files":
      return { title: v.pattern ? `Listed ${v.pattern}` : `Listed ${shortPlace(v.where)}`, meta: n(v.files.length, "file", "files") };
    case "command":
      return { title: v.description || v.command.split("\n")[0].slice(0, 80), meta: "command" };
    case "edit": {
      const lines = (x: string) => (x ? x.split("\n").length : 0);
      return { title: `Edited ${v.file}`, meta: `+${lines(v.after)} −${lines(v.before)}` };
    }
    case "write":
      return { title: `Wrote ${v.file}`, meta: n(v.code ? v.code.replace(/\n$/, "").split("\n").length : 0, "line", "lines") };
    case "web":
      return v.url ? { title: `Opened ${hostOf(v.url)}`, meta: "web" } : { title: `Searched the web for “${v.query}”`, meta: "web" };
    default:
      return { title: `Used ${v.tool || "a tool"}`, meta: "" };
  }
}

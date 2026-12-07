// Syntax: a file's text cut into coloured pieces by its language, known from its name. It only reads the text with
// regular expressions and hands back strings, which are drawn as text: nothing in the file is ever run, evaluated or
// put into the page as HTML. A language it does not know comes back as one plain piece per line.
//
//   const lines = highlight(text, languageOf('retention.ts'));   // [[{ text: 'export', kind: 'keyword' }, …], …]

export type SyntaxKind = 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'function' | 'constant' | 'tag' | 'attr' | 'key' | 'meta'
  | 'added' | 'removed' | 'hunk' | 'error' | 'warning';
export type SyntaxPiece = { text: string; kind?: SyntaxKind };
export type Language = 'js' | 'clike' | 'python' | 'ruby' | 'rust' | 'go' | 'shell' | 'sql' | 'css' | 'markup' | 'json' | 'yaml' | 'ini' | 'lua'
  | 'diff' | 'log' | 'plain';

const BY_EXT: Record<string, Language> = {
  ts: 'js', tsx: 'js', js: 'js', jsx: 'js', mjs: 'js', cjs: 'js',
  java: 'clike', kt: 'clike', swift: 'clike', c: 'clike', h: 'clike', cpp: 'clike', hpp: 'clike', cs: 'clike', dart: 'clike', php: 'clike', graphql: 'clike', proto: 'clike',
  py: 'python', r: 'python', rb: 'ruby', rs: 'rust', go: 'go',
  sh: 'shell', bash: 'shell', zsh: 'shell', env: 'shell', dockerfile: 'shell',
  sql: 'sql', css: 'css', scss: 'css', html: 'markup', xml: 'markup', vue: 'markup', svelte: 'markup', svg: 'markup',
  json: 'json', jsonl: 'json', geojson: 'json', yaml: 'yaml', yml: 'yaml', toml: 'ini', ini: 'ini', lua: 'lua',
  diff: 'diff', patch: 'diff', log: 'log',
};

/** The language a file is written in, by its extension (or its whole name: Dockerfile, Makefile). */
export function languageOf(name: string): Language {
  if (/^(dockerfile|makefile)$/i.test(name)) return 'shell';
  return BY_EXT[/\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? ''] ?? 'plain';
}

const words = (list: string) => new RegExp(`^(?:${list.trim().split(/\s+/).join('|')})$`);
const KEYWORDS: Partial<Record<Language, RegExp>> = {
  js: words(`abstract as async await break case catch class const continue debugger declare default delete do else enum export extends finally for from
    function get if implements import in instanceof interface keyof let namespace new of private protected public readonly return satisfies set static
    super switch this throw try type typeof var void while with yield`),
  clike: words(`abstract break case catch class const continue default do else enum extends final finally for fun func if implements import in interface
    internal let namespace new override package private protected public return static struct super switch this throw throws try typedef union using val
    var virtual void volatile while guard defer where echo function query mutation fragment message service rpc returns syntax option`),
  python: words(`and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not
    or pass raise return try while with yield match case function`),
  ruby: words(`alias and begin break case class def defined do else elsif end ensure for if in module next not or redo rescue retry return self
    super then unless until when while yield require attr_accessor`),
  rust: words(`as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self
    static struct super trait type unsafe use where while`),
  go: words(`break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct
    switch type var`),
  shell: words(`if then else elif fi for while until do done case esac in function return local export source alias set unset readonly shift exit
    FROM RUN CMD ENTRYPOINT COPY ADD ENV ARG WORKDIR EXPOSE USER VOLUME LABEL`),
  sql: /^(?:select|from|where|and|or|not|insert|into|values|update|set|delete|create|table|index|view|drop|alter|add|column|primary|key|foreign|references|join|left|right|inner|outer|full|on|as|group|by|order|having|limit|offset|union|all|distinct|case|when|then|else|end|is|null|in|exists|between|like|default|unique|constraint|if|returning|with|begin|commit|rollback|asc|desc)$/i,
  lua: words(`and break do else elseif end for function goto if in local not or repeat return then until while`),
};
const CONSTANTS = /^(?:true|false|null|undefined|None|True|False|nil|NaN|Infinity|TRUE|FALSE|NULL)$/;

type Rule = [SyntaxKind | 'word', RegExp];
const NUM: Rule = ['number', /0[xX][\da-fA-F_]+|0[bB][01_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?[a-zA-Z%]*/];
const WORD: Rule = ['word', /[A-Za-z_$][\w$]*!?/];
const DQ = /"(?:[^"\\\n]|\\.)*"?/, SQ = /'(?:[^'\\\n]|\\.)*'?/;
const BLOCK = /\/\*[\s\S]*?(?:\*\/|(?![\s\S]))/, LINE = /\/\/.*/, HASH = /#.*/;

const RULES: Record<Exclude<Language, 'plain'>, Rule[]> = {
  js: [['comment', BLOCK], ['comment', LINE], ['string', /`(?:[^`\\]|\\[\s\S])*`?/], ['string', DQ], ['string', SQ], ['meta', /@[\w.]+/], NUM, WORD],
  clike: [['comment', BLOCK], ['comment', LINE], ['meta', /#\s*\w+/], ['string', /"""[\s\S]*?(?:"""|(?![\s\S]))/], ['string', DQ], ['string', SQ], ['meta', /@[\w.]+/], NUM, WORD],
  rust: [['comment', BLOCK], ['comment', LINE], ['meta', /#!?\[[^\]\n]*\]/], ['string', /r#*"[\s\S]*?"#*/], ['string', DQ], ['string', /'(?:[^'\\\n]|\\.)'/], ['meta', /'[a-z_]\w*/], NUM, WORD],
  go: [['comment', BLOCK], ['comment', LINE], ['string', /`[^`]*`?/], ['string', DQ], ['string', SQ], NUM, WORD],
  python: [['string', /[rRbBfFuU]{0,2}("""|''')[\s\S]*?(?:\1|(?![\s\S]))/], ['comment', HASH], ['string', /[rRbBfFuU]{0,2}(?:"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)/], ['meta', /@[\w.]+/], NUM, WORD],
  ruby: [['comment', HASH], ['string', DQ], ['string', SQ], ['constant', /:[A-Za-z_]\w*/], ['attr', /@{1,2}\w+/], NUM, WORD],
  shell: [['comment', /(?:^|(?<=\s))#.*/], ['string', DQ], ['string', SQ], ['attr', /\$(?:\{[^}\n]*\}|\w+|[@*#?$!0-9])/], ['attr', /(?<=\s)--?[A-Za-z][\w-]*/], NUM, WORD],
  sql: [['comment', /--.*/], ['comment', BLOCK], ['string', SQ], ['key', /"(?:[^"\n])*"/], NUM, WORD],
  lua: [['comment', /--\[\[[\s\S]*?(?:\]\]|(?![\s\S]))/], ['comment', /--.*/], ['string', DQ], ['string', SQ], NUM, WORD],
  css: [['comment', BLOCK], ['comment', LINE], ['string', DQ], ['string', SQ], ['keyword', /@[\w-]+/], ['number', /#[\da-fA-F]{3,8}\b/],
    ['key', /[\w-]+(?=\s*:(?!:)[^{;\n]*[;}\n])/], ['number', /-?(?:\d+\.?\d*|\.\d+)(?:[a-z%]+)?/], ['function', /[\w-]+(?=\()/], ['tag', /[.#][A-Za-z_][\w-]*/]],
  markup: [['comment', /<!--[\s\S]*?(?:-->|(?![\s\S]))/], ['meta', /<!\w[^>]*>|<\?[\s\S]*?\?>/], ['tag', /<\/?[\w:.-]+|\/?>/], ['attr', /[\w:@.-]+(?==)/], ['string', DQ], ['string', SQ], ['meta', /&#?\w+;/]],
  json: [['key', /"(?:[^"\\\n]|\\.)*"(?=\s*:)/], ['string', DQ], NUM, ['constant', /\b(?:true|false|null)\b/]],
  yaml: [['comment', /(?:^|(?<=\s))#.*/], ['meta', /^---$|^\.\.\.$/m], ['key', /[\w.-][\w .-]*(?=:(?:\s|(?![\s\S])))/], ['string', DQ], ['string', SQ], ['meta', /[&*][\w-]+/], NUM, WORD],
  ini: [['comment', /^\s*[#;].*/m], ['tag', /^\s*\[[^\]\n]*\]/m], ['key', /^\s*[\w.-]+(?=\s*=)/m], ['string', /"""[\s\S]*?(?:"""|(?![\s\S]))/], ['string', DQ], ['string', SQ], NUM, WORD],
  diff: [['meta', /^(?:diff |index |--- |\+\+\+ ).*/m], ['hunk', /^@@.*/m], ['added', /^\+.*/m], ['removed', /^-.*/m]],
  log: [['comment', /\b\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:[.,]\d+)?)?(?:Z|[+-]\d\d:?\d\d)?/], ['error', /\b(?:ERROR|ERR|FATAL|FAIL(?:ED|URE)?|PANIC|CRITICAL|Exception|Traceback)\b.*/],
    ['warning', /\b(?:WARN(?:ING)?|DEPRECATED)\b/], ['keyword', /\b(?:INFO|DEBUG|TRACE|NOTICE)\b/], ['string', DQ], NUM],
};

const COMBINED = new Map<Language, RegExp>();
const combined = (lang: Exclude<Language, 'plain'>) => {
  let re = COMBINED.get(lang);
  if (!re) {
    // Each rule's own groups (a back-reference, as in Python's """) are renumbered so they still point at themselves.
    let groups = 0;
    const parts = RULES[lang].map(([, r]) => {
      const base = groups + 1;
      const src = r.source.replace(/\\(\d)/g, (_, n) => `\\${base + Number(n)}`);
      groups += 1 + (new RegExp(`${r.source}|`).exec('')!.length - 1);
      return `(${src})`;
    });
    re = new RegExp(parts.join('|'), 'gm');
    COMBINED.set(lang, re);
  }
  return re;
};

function wordKind(lang: Language, word: string, text: string, end: number): SyntaxKind | undefined {
  if (lang === 'json' || lang === 'markup' || lang === 'diff' || lang === 'log') return undefined;
  if (KEYWORDS[lang]?.test(word)) return 'keyword';
  if (CONSTANTS.test(word)) return 'constant';
  if (lang === 'rust' && word.endsWith('!')) return 'function';
  if (/^[A-Z][A-Z0-9_]{2,}$/.test(word)) return 'constant';
  if (/^[A-Z]/.test(word) && lang !== 'sql' && lang !== 'yaml' && lang !== 'ini') return 'type';
  if (/^\s*\(/.test(text.slice(end, end + 40))) return 'function';
  return undefined;
}

/** The text in pieces, line by line: each piece a run of text and what it is (none: plain). Pieces never cross a line. */
export function highlight(text: string, lang: Language): SyntaxPiece[][] {
  const lines: SyntaxPiece[][] = [[]];
  const push = (piece: string, kind?: SyntaxKind) => {
    piece.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (!part) return;
      const line = lines[lines.length - 1];
      const last = line[line.length - 1];
      if (last && last.kind === kind) last.text += part; else line.push(kind ? { text: part, kind } : { text: part });
    });
  };
  if (lang === 'plain') { push(text); return lines; }
  const rules = RULES[lang];
  const re = combined(lang);
  // Group numbers where each rule starts, to know which one matched.
  const starts: number[] = [];
  let g = 1;
  for (const [, r] of rules) { starts.push(g); g += 1 + (new RegExp(`${r.source}|`).exec('')!.length - 1); }
  re.lastIndex = 0;
  let at = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0] === '') { re.lastIndex++; continue; }
    if (m.index > at) push(text.slice(at, m.index));
    const i = starts.findIndex((s) => m![s] !== undefined);
    const kind = rules[i][0];
    push(m[0], kind === 'word' ? wordKind(lang, m[0], text, m.index + m[0].length) : kind);
    at = m.index + m[0].length;
  }
  if (at < text.length) push(text.slice(at));
  return lines;
}

/** Each kind's colour, from the kit's own tokens (they hold in light and dark). */
export const SYNTAX_CLASS: Record<SyntaxKind, string> = {
  comment: 'text-muted-foreground italic',
  string: 'text-ok',
  number: 'text-warn',
  constant: 'text-warn',
  keyword: 'text-thm',
  type: 'text-info',
  function: 'text-info',
  tag: 'text-bad',
  attr: 'text-thm',
  key: 'text-info',
  meta: 'text-muted-foreground',
  added: 'text-ok bg-ok-soft',
  removed: 'text-bad bg-bad-soft',
  hunk: 'text-info',
  error: 'text-bad',
  warning: 'text-warn',
};

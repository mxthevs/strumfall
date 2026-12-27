// Validates repository documentation. Uses only Node.js built-in modules.
// What it checks is described in docs/development/automation.md.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ignoredDirs = new Set([".git", "node_modules", "dist", "coverage", "local-content"]);
const problems = [];

const markdownFiles = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
  .map((entry) => join(entry.parentPath, entry.name))
  .filter((file) => {
    return !relative(root, file)
      .split(/[\\/]/)
      .some((part) => ignoredDirs.has(part));
  })
  .sort();

const report = (file, message) => problems.push(`${relative(root, file)}: ${message}`);

// Code is blanked because it may contain example links and placeholder IDs.
const withoutFences = (text) => text.replace(/^(```|~~~)[\s\S]*?^\1/gm, "");
const withoutCode = (text) => withoutFences(text).replace(/`[^`\n]*`/g, "");

// Approximates GitHub's heading anchors.
function anchorsOf(text) {
  const seen = new Map();
  return new Set(
    [...withoutFences(text).matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map(([, heading]) => {
      const slug = heading
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, "")
        .replace(/\s/g, "-");
      const count = seen.get(slug) ?? 0;
      seen.set(slug, count + 1);
      return count ? `${slug}-${count}` : slug;
    }),
  );
}

const contents = new Map(markdownFiles.map((file) => [file, readFileSync(file, "utf8")]));
const linksFrom = new Map();
let linkCount = 0;

for (const [file, text] of contents) {
  const targets = new Set();
  linksFrom.set(file, targets);
  const body = withoutCode(text);
  const inline = [...body.matchAll(/\]\(([^)\s]+)\)/g)];
  const definitions = [...body.matchAll(/^\[[^\]]+\]:\s+(\S+)/gm)];

  for (const [, link] of [...inline, ...definitions]) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(link)) continue;
    linkCount += 1;
    const [path, anchor] = link.split("#");
    const target = path ? resolve(dirname(file), decodeURIComponent(path)) : file;
    if (!existsSync(target)) {
      report(file, `broken link: ${link}`);
      continue;
    }
    targets.add(target);
    if (anchor && contents.has(target) && !anchorsOf(contents.get(target)).has(anchor)) {
      report(file, `missing anchor: ${link}`);
    }
  }
}

// Every document must be reachable from the documentation map.
const map = join(root, "docs", "README.md");
const reachable = new Set([map]);
for (const file of reachable) {
  for (const target of linksFrom.get(file) ?? []) reachable.add(target);
}
for (const file of markdownFiles) {
  if (relative(root, file).startsWith("docs") && !reachable.has(file)) {
    report(file, "not reachable from docs/README.md");
  }
}

// IDs are defined by the first cell of a table row in their canonical document.
const idSources = [
  [/\bN?FR-\d{3}\b/g, join(root, "docs", "vision", "requirements.md")],
  [/\bRQ-\d{3}\b/g, join(root, "docs", "research", "research-backlog.md")],
];
let idCount = 0;
for (const [pattern, source] of idSources) {
  const defined = new Set();
  for (const [, id] of (contents.get(source) ?? "").matchAll(/^\|\s*([A-Z]+-\d{3})\s*\|/gm)) {
    if (defined.has(id)) report(source, `${id} is defined more than once`);
    defined.add(id);
  }
  idCount += defined.size;
  for (const [file, text] of contents) {
    for (const id of new Set(withoutCode(text).match(pattern) ?? [])) {
      if (!defined.has(id)) report(file, `undefined ID: ${id}`);
    }
  }
}

const frontmatterOf = (text) => text.match(/^---\n([\s\S]*?)\n---\n/)?.[1];

const skillsDir = join(root, ".claude", "skills");
for (const name of existsSync(skillsDir) ? readdirSync(skillsDir) : []) {
  if (!statSync(join(skillsDir, name)).isDirectory()) continue;
  const file = join(skillsDir, name, "SKILL.md");
  const frontmatter = frontmatterOf(contents.get(file) ?? "");
  if (!frontmatter) {
    report(file, "missing file or frontmatter");
    continue;
  }
  if (!new RegExp(`^name: ${name}$`, "m").test(frontmatter)) {
    report(file, "name does not match its directory");
  }
  if (!/^description: \S/m.test(frontmatter)) report(file, "missing description");
}

const rulesDir = join(root, ".claude", "rules");
for (const [file, text] of contents) {
  if (!file.startsWith(rulesDir) || !text.startsWith("---")) continue;
  if (!/^paths:\n(\s+- ".+"\n?)+$/.test(frontmatterOf(text) ?? "")) {
    report(file, "frontmatter must contain only a paths list");
  }
}

for (const problem of problems) console.error(problem);
console.log(
  `Checked ${markdownFiles.length} Markdown files, ${linkCount} local links, ` +
    `${idCount} defined IDs: ${problems.length} problem(s).`,
);
process.exitCode = problems.length ? 1 : 0;

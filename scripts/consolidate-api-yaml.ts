#!/usr/bin/env node
/**
 * consolidate-api-yaml.ts
 * -----------------------
 * Produces a single DocFX-like YAML with only:
 *
 * items:
 *   - <type containers, namespace-free>
 *   - <members with exactly one set of parentheses in ids/uids>
 *
 * Key behaviors:
 *  - Strips all CRMScript.* prefixes (no namespaces in output).
 *  - Ensures syntax.return exists ("" if unknown).
 *  - Fixes double-parentheses by stripping parens from source names/ids before formatting.
 *  - Robust owner resolution (uses parent OR infers container from member uid).
 *  - Synthesizes type containers if missing (so children are never silently dropped).
 *  - Groups global functions under a "methods" container.
 */

import * as fs from "fs";
import * as path from "path";
import * as yaml from "js-yaml";

/* ------------------------------
 * Types (loose subset)
 * ------------------------------ */

type ItemType =
  | "Namespace" | "Class" | "Struct" | "Interface" | "Enum" | "Delegate"
  | "Method" | "Property" | "Field" | "Event" | string;

interface ManagedReferenceSyntax {
  content?: string;
  parameters?: Array<{ id: string; type?: string; description?: string }>;
  return?: { type?: string; description?: string } | string;
  [k: string]: any;
}

interface ManagedReferenceItem {
  uid: string;
  id?: string;
  parent?: string;
  children?: string[];
  type?: ItemType;
  name?: string;
  nameWithType?: string;
  fullName?: string;
  summary?: string | string[];
  remarks?: string | string[];
  syntax?: ManagedReferenceSyntax;
  example?: Array<string> | string;
  [k: string]: any;
}

interface ManagedReferenceDoc {
  YamlMime?: string;
  items?: ManagedReferenceItem[];
  [k: string]: any;
}

/* ------------------------------
 * CLI
 * ------------------------------ */

const DEFAULT_DIR = "assets/";
const DEFAULT_INPUT_DIR = path.resolve(process.cwd(), DEFAULT_DIR, "crmscript-language/api-reference");
const DEFAULT_OUTPUT_FILE = path.resolve(DEFAULT_DIR, "api-reference.yaml");

function parseCli() {
  const args = process.argv.slice(2);
  const get = (flag: string, dflt: string) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? path.resolve(process.cwd(), args[i + 1]) : dflt;
  };
  const inDir = get("--in", DEFAULT_INPUT_DIR);
  const outFile = get("--out", DEFAULT_OUTPUT_FILE);
  const verbose = args.includes("--verbose");
  const report = args.includes("--report");
  return { inDir, outFile, verbose, report };
}

/* ------------------------------
 * Utilities
 * ------------------------------ */

function listYamlFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) throw new Error(`Input directory does not exist: ${dir}`);
  return fs
    .readdirSync(dir)
    .filter((f) => /\.ya?ml$/i.test(f))
    .map((f) => path.join(dir, f))
    .filter((f) => path.basename(f).toLowerCase() !== "api-reference.yaml");
}

function loadDoc(file: string): ManagedReferenceDoc | null {
  try {
    const raw = fs.readFileSync(file, "utf8");
    const doc = yaml.load(raw) as ManagedReferenceDoc;
    return doc && typeof doc === "object" ? doc : null;
  } catch (e) {
    console.warn(`⚠️  Failed to read ${file}: ${String(e)}`);
    return null;
  }
}

function ensureArray<T>(x: T | T[] | undefined): T[] {
  if (!x) return [];
  return Array.isArray(x) ? x : [x];
}

function toSimpleName(s?: string): string {
  if (!s) return "";
  const parts = s.split(".");
  return parts[parts.length - 1];
}

/** remove a trailing "(...)" once (including empty "()" ) */
function stripParensSuffix(s: string): string {
  return s.replace(/\s*\([^()]*\)\s*$/, "");
}

/** If there is no parent, infer the container by stripping the last ".member" from the uid */
function inferContainerUidFromUid(memberUid: string | undefined): string | undefined {
  if (!memberUid) return undefined;
  const i = memberUid.lastIndexOf(".");
  if (i <= 0) return undefined;
  return memberUid.substring(0, i);
}

function isTypeKind(t?: string): boolean {
  return t === "Class" || t === "Struct" || t === "Interface" || t === "Enum";
}

function familyFromUid(uid: string): "Global" | "Native" | "NetServer" | "DataStructure" | "Other" {
  const m = /^CRMScript\.([^.]+)/.exec(uid);
  switch (m?.[1]) {
    case "Global":
    case "Native":
    case "NetServer":
    case "DataStructure":
      return m[1];
    default:
      return "Other";
  }
}

// Map CLR-ish → CRMScript display names you want in signatures (extend as needed)
function displayType(t?: string): string | undefined {
  if (!t) return t;
  // If already a CRMScript-ish alias, keep it (e.g., "String", "Integer")
  const simp = toSimpleName(t);
  switch (simp) {
    case "String": return "String";
    case "Integer":
    case "Int32":  return "Integer";
    case "Int64":  return "Long";
    case "Boolean":return "Boolean";
    case "Double": return "Double";
    case "Single":
    case "Float":  return "Float";
    case "Void":   return "Void";
  }
  switch (t) {
    case "System.String":    return "String";
    case "System.Int32":     return "Integer";
    case "System.Int64":     return "Long";
    case "System.Boolean":   return "Boolean";
    case "System.Double":    return "Double";
    case "System.Single":    return "Float";
    case "System.Void":      return "Void";
    default: return simp;
  }
}

// Normalize examples → array of strings (keep HTML as-is)
function normalizeExamples(ex?: string | string[]): string[] | undefined {
  if (!ex) return undefined;
  return Array.isArray(ex) ? ex : [ex];
}

// Remove any accidental "so.intellisense" properties
function deepStripIntellisense(o: any) {
  if (o && typeof o === "object") {
    if (Object.prototype.hasOwnProperty.call(o, "so.intellisense")) {
      delete o["so.intellisense"];
    }
    for (const k of Object.keys(o)) deepStripIntellisense(o[k]);
  }
}

function joinSummary(s?: string | string[]) {
  if (!s) return undefined;
  return Array.isArray(s) ? s.join("\n") : s;
}

/* ------------------------------
 * Owner resolution
 * ------------------------------ */

function findOwnerType(
  byUid: Map<string, ManagedReferenceItem>,
  startUid?: string,
  fallbackMemberUid?: string
): ManagedReferenceItem | undefined {
  // Try explicit parent chain first
  let cur = startUid ? byUid.get(startUid) : undefined;

  // If missing, infer container from the member's own uid
  if (!cur && fallbackMemberUid) {
    const inferred = inferContainerUidFromUid(fallbackMemberUid);
    if (inferred) cur = byUid.get(inferred);
  }

  // Walk up to the first type
  while (cur) {
    if (isTypeKind(cur.type)) return cur;
    cur = cur.parent ? byUid.get(cur.parent) : undefined;
  }
  return undefined;
}

/* ------------------------------
 * Member shaping
 * ------------------------------ */

function buildMemberItem(src: ManagedReferenceItem, parentSimple: string): ManagedReferenceItem {
  const rawName = toSimpleName(src.name || src.id || src.uid) || src.uid;
  const baseName = stripParensSuffix(rawName); // avoid "()()"

  const kind = src.type || "Method";
  const params = src.syntax?.parameters || [];
  const retType =
    typeof src.syntax?.return === "string"
      ? (src.syntax?.return as string)
      : (src.syntax?.return as any)?.type;

  const paramTypesOnly = params.map((p) => displayType(p.type) || "{type}");
  const paramDisplayForId = paramTypesOnly.join(","); // "String,Integer" etc.

  // Exactly ONE pair of parentheses for callables
  const displayId =
    (kind === "Method" || kind === "Delegate")
      ? `${baseName}(${paramDisplayForId})`
      : baseName;

  // syntax.content: "ReturnType {parent}.name(Type p1, Type p2)"
  const paramWithNames = params.map((p) => `${displayType(p.type) || "{type}"} ${p.id}`).join(", ");
  const displayReturn = displayType(retType) ?? ""; // ensure we also emit syntax.return ("" if unknown)

  const syntaxContent =
    (kind === "Method" || kind === "Delegate")
      ? `${displayReturn} {parent}.${baseName}(${paramWithNames})`.trim()
      : `${displayReturn} {parent}.${baseName}`.trim();

  const syntax: ManagedReferenceSyntax = {
    content: syntaxContent,
    return: displayReturn || "",
  };

  const examples = normalizeExamples(src.example);

  const out: ManagedReferenceItem = {
    uid: `${parentSimple}.${displayId}`,
    id: displayId,
    parent: parentSimple,
    name: baseName,
    type: kind,
    summary: joinSummary(src.summary),
    syntax,
  };

  if (examples && examples.length) out.example = examples;
  return out;
}

/* ------------------------------
 * Main consolidation
 * ------------------------------ */

function main() {
  const { inDir, outFile, verbose, report } = parseCli();

  const files = listYamlFiles(inDir);
  const allItems: ManagedReferenceItem[] = [];
  const byUid = new Map<string, ManagedReferenceItem>();

  for (const f of files) {
    const doc = loadDoc(f);
    if (!doc?.items) continue;
    for (const it of doc.items) {
      if (!it?.uid) continue;
      byUid.set(it.uid, it);
      allItems.push(it);
    }
  }

  const outputItems: ManagedReferenceItem[] = [];
  const childrenByContainer: Record<string, Set<string>> = {}; // parentSimple -> set(child uid)

  function addChild(container: string, childUid: string) {
    (childrenByContainer[container] ||= new Set()).add(childUid);
  }

  // 1) Emit type containers (namespace-free)
  for (const it of allItems) {
    if (!isTypeKind(it.type)) continue;

    const simpleTypeNameRaw = toSimpleName(it.name || it.id || it.uid) || it.uid;
    const simpleTypeName = stripParensSuffix(simpleTypeNameRaw);

    // Avoid duplicates if repeated across files
    if (outputItems.some((x) => x.uid === simpleTypeName && isTypeKind(x.type))) continue;

    const typeItem: ManagedReferenceItem = {
      uid: simpleTypeName,
      name: simpleTypeName,
      type: it.type,
      children: [], // filled later
      summary: joinSummary(it.summary),
    };

    outputItems.push(typeItem);
  }

  // 2) Synthetic container for global functions (CRMScript.Global)
  const methodsContainerUid = "methods";
  const hasGlobalFunctions = allItems.some((it) => {
    if ((it.type === "Method" || it.type === "Delegate") && familyFromUid(it.uid) === "Global") {
      const ownerType = findOwnerType(byUid, it.parent, it.uid);
      return !ownerType;
    }
    return false;
  });
  if (hasGlobalFunctions) {
    outputItems.push({
      uid: methodsContainerUid,
      name: methodsContainerUid,
      type: "GlobalMethods",
      children: [],
      summary: "Global CRMScript functions.",
    });
  }

  // Helper to ensure a container exists (for synthesized owners)
  function ensureContainer(simpleName: string, kind: ItemType = "Class") {
    if (!outputItems.some((x) => x.uid === simpleName && isTypeKind(x.type))) {
      outputItems.push({
        uid: simpleName,
        name: simpleName,
        type: kind,
        children: [],
        summary: undefined,
      });
    }
  }

  // 3) Members & enum values (as fields)
  for (const it of allItems) {
    if (!it.type) continue;

    if (["Method", "Property", "Field", "Event", "Delegate"].includes(it.type)) {
      const ownerType = findOwnerType(byUid, it.parent, it.uid);

      const isGlobal =
        (it.type === "Method" || it.type === "Delegate") &&
        familyFromUid(it.uid) === "Global" &&
        !ownerType;

      if (isGlobal) {
        const member = buildMemberItem(it, methodsContainerUid);
        outputItems.push(member);
        addChild(methodsContainerUid, member.uid);
      } else {
        let parentSimple: string | undefined;

        if (ownerType) {
          parentSimple = stripParensSuffix(
            toSimpleName(ownerType.name || ownerType.id || ownerType.uid) || ownerType.uid
          );
        } else {
          // Synthesize from inferred container
          const inferred = inferContainerUidFromUid(it.uid);
          if (inferred) {
            parentSimple = stripParensSuffix(toSimpleName(inferred) || inferred);
            ensureContainer(parentSimple, "Class"); // best-effort
          }
        }

        if (parentSimple) {
          const member = buildMemberItem(it, parentSimple);
          outputItems.push(member);
          addChild(parentSimple, member.uid);
        }
      }
    }
    // Enum values generally arrive as Field under the Enum and are handled above.
  }

  // 4) Populate children arrays on containers (sorted)
  for (const item of outputItems) {
    if (!item.type) continue;
    if (isTypeKind(item.type) || item.type === "GlobalMethods") {
      const kids = Array.from(childrenByContainer[item.uid] || []);
      kids.sort();
      item.children = kids;
    }
  }

  // 5) Strip any lingering so.intellisense properties
  deepStripIntellisense(outputItems);

  // Final doc with only items
  const finalDoc = { items: outputItems };

  // Write file
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const content = yaml.dump(finalDoc, { indent: 2, lineWidth: 120, noRefs: true });
  fs.writeFileSync(outFile, content, "utf8");

  if (verbose) {
    const typeCount = outputItems.filter((x) => isTypeKind(x.type)).length;
    const memberCount = outputItems.filter((x) =>
      ["Method", "Property", "Field", "Event", "Delegate"].includes(String(x.type))
    ).length;
    console.log(`Types: ${typeCount}, Members: ${memberCount}`);
  }

  if (report) {
    const containers = outputItems.filter((x) => isTypeKind(x.type));
    for (const c of containers) {
      const kids = (c.children || []).length;
      if (kids === 0) console.warn(`⚠️  Container has no children: ${c.uid}`);
    }
  }

  console.log(`✅ Wrote consolidated items to: ${outFile}`);
}

/* ------------------------------ */

if (require.main === module) {
  main();
}

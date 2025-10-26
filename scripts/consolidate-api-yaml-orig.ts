#!/usr/bin/env node
/**
 * Consolidate API YAML files
 * 
 * Reads all individual YAML files from assets/crmscript-language/api-reference/
 * and consolidates them into a single api-reference.yaml file with a methods array.
 * 
 * The consolidated file is used by the API cache for IntelliSense.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

interface YamlMethod {
  uid: string;
  name: string;
  nameWithType?: string;
  fullName?: string;
  type?: string;
  summary?: string;
  syntax?: {
    content?: string;
    parameters?: Array<{
      id: string;
      type: string;
      description?: string;
    }>;
    return?: {
      type: string;
    };
  };
  parent?: string;
  'so.intellisense'?: string;
}

interface YamlDocument {
  items?: YamlMethod[];
}

interface ConsolidatedMethod {
  name: string;
  namespace: string;
  description: string;
  returnType: string;
  parameters: Array<{
    name: string;
    type: string;
    description: string;
    optional?: boolean;
  }>;
}

const DEFAULT_DIR = "assets";
const DEFAULT_INPUT_DIR = path.join(process.cwd(), DEFAULT_DIR, 'crmscript-language', 'api-reference');
const DEFAULT_OUTPUT_FILE = path.join(process.cwd(), DEFAULT_DIR, 'api-reference.yaml');

function extractNamespace(fullName: string): string {
  // CRMScript.Native.Vector.pushBack -> Vector
  // CRMScript.Global.String -> Global
  const parts = fullName.split('.');
  if (parts.length >= 3) {
    // Return the second-to-last part (class/type name)
    return parts[parts.length - 2];
  }
  return 'Global';
}

function extractMethodName(uid: string, name: string): string {
  // Prefer so.intellisense if available, otherwise use name
  // Vector.pushBack -> pushBack
  const parts = name.split('.');
  return parts[parts.length - 1];
}

function parseYamlFile(filepath: string): ConsolidatedMethod[] {
  try {
    const content = fs.readFileSync(filepath, 'utf8');
    const doc = yaml.load(content) as YamlDocument;
    
    if (!doc || !doc.items || !Array.isArray(doc.items)) {
      return [];
    }

    const methods: ConsolidatedMethod[] = [];

    for (const item of doc.items) {
      // Skip constructors and non-method items
      if (!item.uid || item.type === 'Class' || item.type === 'Constructor') {
        continue;
      }

      // Only process items with Method or method-like signatures
      if (item.uid.includes('#ctor') || !item.syntax) {
        continue;
      }

      const methodName = extractMethodName(item.uid, item.name);
      const namespace = extractNamespace(item.uid);
      const description = item.summary?.trim().replace(/\\n/g, ' ') || '';
      const returnType = item.syntax.return?.type || 'Void';

      const parameters = (item.syntax.parameters || []).map(param => ({
        name: param.id,
        type: param.type.replace('CRMScript.Global.', '').replace('CRMScript.Native.', ''),
        description: param.description?.trim() || '',
        optional: false, // YAML doesn't specify, assume required
      }));

      methods.push({
        name: methodName,
        namespace,
        description,
        returnType: returnType.replace('CRMScript.Global.', '').replace('CRMScript.Native.', ''),
        parameters,
      });
    }

    return methods;
  } catch (error) {
    console.error(`Error parsing ${filepath}:`, error);
    return [];
  }
}

function consolidateYamlFiles(): void {
  console.log(`Consolidating YAML files from ${DEFAULT_INPUT_DIR}...`);

  if (!fs.existsSync(DEFAULT_INPUT_DIR)) {
    console.error(`API directory not found: ${DEFAULT_INPUT_DIR}`);
    process.exit(1);
  }

  const files = fs.readdirSync(DEFAULT_INPUT_DIR)
    .filter(f => f.endsWith('.yml') && !f.startsWith('toc'))
    .map(f => path.join(DEFAULT_INPUT_DIR, f));

  console.log(`Found ${files.length} YAML files`);

  const allMethods: ConsolidatedMethod[] = [];

  for (const file of files) {
    const methods = parseYamlFile(file);
    allMethods.push(...methods);
    if (methods.length > 0) {
      console.log(`  ${path.basename(file)}: ${methods.length} methods`);
    }
  }

  console.log(`\nTotal methods extracted: ${allMethods.length}`);

  // Create consolidated YAML
  const consolidated = {
    methods: allMethods,
  };

  const yamlContent = yaml.dump(consolidated, {
    indent: 2,
    lineWidth: 120,
    noRefs: true,
  });

  fs.writeFileSync(DEFAULT_OUTPUT_FILE, yamlContent, 'utf8');
  console.log(`\nConsolidated API reference written to: ${DEFAULT_OUTPUT_FILE}`);
  console.log(`File size: ${(fs.statSync(DEFAULT_OUTPUT_FILE).size / 1024).toFixed(2)} KB`);
}

// Run consolidation
consolidateYamlFiles();

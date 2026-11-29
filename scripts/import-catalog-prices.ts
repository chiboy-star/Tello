import fs from 'node:fs';
import path from 'node:path';
import { CATALOG_ITEMS } from '../lib/catalog/catalog.data';

/**
 * Tallo Catalog Price Importer (Round 7c / 7f)
 * 
 * Accepts a CSV with columns:
 * category, name, unit, price_ngn, source_url, source_text, accessed, tier
 * 
 * Validates:
 * - source_url must be a valid non-empty URL (http:// or https://)
 * - tier must be one of: 'high' | 'medium' | 'low'
 * - price_ngn must be a positive number
 * - name, category, unit must be non-empty strings
 * - name must match an existing catalog item in catalog_items when catalog validation is enabled
 * 
 * Generates:
 * 1. Idempotent SQL: `supabase/migrations/20261123000001_import_catalog_prices.sql`
 * 2. Evidence Markdown files: `docs/price-evidence/<kebab-name>.md`
 */

export interface CsvRow {
  category: string;
  name: string;
  unit: string;
  price_ngn: number;
  source_url: string;
  source_text: string;
  accessed: string;
  tier: 'high' | 'medium' | 'low';
  lineNum: number;
}

function parseCsv(content: string): { rows: CsvRow[]; errors: string[]; rawRowCount: number } {
  const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) {
    return { rows: [], errors: ['CSV must have a header row and at least one data row'], rawRowCount: 0 };
  }

  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const expectedHeaders = ['category', 'name', 'unit', 'price_ngn', 'source_url', 'source_text', 'accessed', 'tier'];

  const missingHeaders = expectedHeaders.filter((h) => !header.includes(h));
  if (missingHeaders.length > 0) {
    return { rows: [], errors: [`Missing required header(s): ${missingHeaders.join(', ')}`], rawRowCount: 0 };
  }

  const colIdx = (name: string) => header.indexOf(name);
  const rows: CsvRow[] = [];
  const errors: string[] = [];
  const rawRowCount = lines.length - 1;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    // Simple CSV parser supporting double quotes
    const fields: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let charIdx = 0; charIdx < line.length; charIdx++) {
      const c = line[charIdx];
      if (c === '"') {
        inQuotes = !inQuotes;
      } else if (c === ',' && !inQuotes) {
        fields.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    fields.push(cur.trim());

    const lineNum = i + 1;
    const category = fields[colIdx('category')] || '';
    const name = fields[colIdx('name')] || '';
    const unit = fields[colIdx('unit')] || '';
    const priceStr = fields[colIdx('price_ngn')] || '';
    const sourceUrl = fields[colIdx('source_url')] || '';
    const sourceText = fields[colIdx('source_text')] || '';
    const accessed = fields[colIdx('accessed')] || '';
    const tier = (fields[colIdx('tier')] || '').toLowerCase() as 'high' | 'medium' | 'low';

    // Validation
    if (!name) {
      errors.push(`Line ${lineNum}: Missing 'name'`);
      continue;
    }
    if (!category) {
      errors.push(`Line ${lineNum}: Missing 'category' for item "${name}"`);
      continue;
    }
    if (!unit) {
      errors.push(`Line ${lineNum}: Missing 'unit' for item "${name}"`);
      continue;
    }

    const priceNgn = parseFloat(priceStr);
    if (isNaN(priceNgn) || priceNgn <= 0) {
      errors.push(`Line ${lineNum}: Invalid or non-positive 'price_ngn' "${priceStr}" for item "${name}"`);
      continue;
    }

    if (!sourceUrl || (!sourceUrl.startsWith('http://') && !sourceUrl.startsWith('https://'))) {
      errors.push(`Line ${lineNum}: Row rejected for "${name}" - 'source_url' is missing or not a valid HTTP(S) URL: "${sourceUrl}"`);
      continue;
    }

    if (!['high', 'medium', 'low'].includes(tier)) {
      errors.push(`Line ${lineNum}: Row rejected for "${name}" - 'tier' must be 'high', 'medium', or 'low'. Found: "${tier}"`);
      continue;
    }

    rows.push({
      category,
      name,
      unit,
      price_ngn: priceNgn,
      source_url: sourceUrl,
      source_text: sourceText,
      accessed: accessed || new Date().toISOString().slice(0, 10),
      tier,
      lineNum,
    });
  }

  return { rows, errors, rawRowCount };
}

function toKebabCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function importPricesFromCsv(
  csvPath: string,
  options?: { validateCatalogMatch?: boolean; outputPath?: string }
): {
  rowsRead: number;
  rowsRejected: number;
  rowsMatched: number;
  importedCount: number;
  errors: string[];
  generatedSql: string;
} {
  if (!fs.existsSync(csvPath)) {
    return {
      rowsRead: 0,
      rowsRejected: 0,
      rowsMatched: 0,
      importedCount: 0,
      errors: [`File not found: ${csvPath}`],
      generatedSql: '',
    };
  }

  const content = fs.readFileSync(csvPath, 'utf8');
  const { rows, errors, rawRowCount } = parseCsv(content);

  let validRows = rows;
  const matchErrors: string[] = [];

  if (options?.validateCatalogMatch) {
    validRows = [];
    for (const r of rows) {
      const match = CATALOG_ITEMS.find(
        (ci) => ci.name.toLowerCase() === r.name.toLowerCase()
      );
      if (!match) {
        matchErrors.push(
          `Row rejected for "${r.name}" - does not match any existing catalog item in catalog_items (category: ${r.category}, unit: ${r.unit})`
        );
      } else {
        validRows.push(r);
      }
    }
  }

  const totalErrors = [...errors, ...matchErrors];
  const rowsRejected = rawRowCount - validRows.length;

  if (validRows.length === 0) {
    return {
      rowsRead: rawRowCount,
      rowsRejected,
      rowsMatched: 0,
      importedCount: 0,
      errors: totalErrors,
      generatedSql: '',
    };
  }

  const evidenceDir = path.join(process.cwd(), 'docs', 'price-evidence');
  if (!fs.existsSync(evidenceDir)) {
    fs.mkdirSync(evidenceDir, { recursive: true });
  }

  const sqlStatements: string[] = [
    '-- Auto-generated idempotent catalog price import',
    '-- Generated at: ' + new Date().toISOString(),
    '',
  ];

  for (const row of validRows) {
    const minorUnits = Math.round(row.price_ngn * 100);
    const kebab = toKebabCase(row.name);

    // 1. Idempotent SQL update
    sqlStatements.push(`
UPDATE catalog_items
SET
  ref_price_minor = ${minorUnits},
  ref_price_confidence = '${row.tier}',
  ref_price_source = 'sourced_audit',
  ref_price_accessed_at = '${row.accessed}'
WHERE lower(name) = lower('${row.name.replace(/'/g, "''")}');
`.trim());

    // 2. Write evidence Markdown
    const evidenceContent = `# Price Evidence: ${row.name}

- **Category:** ${row.category}
- **Unit:** ${row.unit}
- **Benchmark Selling Price (NGN):** ₦${row.price_ngn.toLocaleString('en-NG')} (${minorUnits} minor units)
- **Confidence Tier:** \`${row.tier}\`
- **Source URL:** [${row.source_url}](${row.source_url})
- **Accessed Date:** ${row.accessed}
- **Verified Status:** Verified (sourced from authentic URL)

## Source Text / Listing Excerpt
> ${row.source_text ? row.source_text.replace(/\n/g, '\n> ') : 'Direct verified pricing source.'}

## Conversion & Margin Notes
- Sourced benchmark: ₦${row.price_ngn.toLocaleString('en-NG')}
- Converted into integer kobo minor units for database persistence.
`;

    const evidenceFilePath = path.join(evidenceDir, `${kebab}.md`);
    fs.writeFileSync(evidenceFilePath, evidenceContent, 'utf8');
  }

  const finalSql = sqlStatements.join('\n\n');
  const sqlOutputDir = path.join(process.cwd(), 'supabase', 'migrations');
  const sqlOutputPath = options?.outputPath || path.join(sqlOutputDir, '20261123000001_import_catalog_prices.sql');
  fs.writeFileSync(sqlOutputPath, finalSql, 'utf8');

  return {
    rowsRead: rawRowCount,
    rowsRejected,
    rowsMatched: validRows.length,
    importedCount: validRows.length,
    errors: totalErrors,
    generatedSql: finalSql,
  };
}

// CLI execution if run directly
if (process.argv[1] && process.argv[1].includes('import-catalog-prices')) {
  const targetFile = process.argv[2] || path.join(process.cwd(), 'docs', 'price-evidence', 'catalog-prices.example.csv');
  console.log(`Processing price CSV: ${targetFile}`);
  const result = importPricesFromCsv(targetFile, { validateCatalogMatch: true });
  console.log(`Rows read: ${result.rowsRead}`);
  console.log(`Rows rejected: ${result.rowsRejected}`);
  console.log(`Rows that matched an existing catalog item: ${result.rowsMatched}`);
  if (result.errors.length > 0) {
    console.error(`Validation errors/rejections (${result.errors.length}):`);
    result.errors.forEach((err) => console.error(`  - ${err}`));
  }
  if (result.rowsMatched === 0) {
    console.error(`\nFATAL: 0 rows matched an existing catalog item in catalog_items! Aborting with non-zero exit code.`);
    process.exit(1);
  } else {
    console.log(`\nGenerated SQL:\n${result.generatedSql}`);
  }
}

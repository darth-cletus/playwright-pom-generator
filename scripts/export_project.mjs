// Export a project file with the product's exporter (src/core/library), for CI and local checks.
//
//     node scripts/export_project.mjs PROJECT.json OUTPUT_DIR
//
// Prints the export report as JSON. Exits 1 and prints the errors when validation stops the export.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const [source, target] = process.argv.slice(2);
if (!source || !target) {
  console.error('Usage: node scripts/export_project.mjs PROJECT.json OUTPUT_DIR');
  process.exit(2);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bundle = await build({
  entryPoints: [join(root, 'src/core/library/index.ts')],
  bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'warning',
});
const library = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

const parsed = library.parseProjectText(readFileSync(source, 'utf8'));
if (!parsed.ok) {
  console.error(`Cannot read ${source}:\n- ${parsed.errors.join('\n- ')}`);
  process.exit(1);
}
const result = library.exportProject(parsed.project);
if (!result.ok) {
  console.error(`Cannot export:\n- ${result.errors.join('\n- ')}`);
  process.exit(1);
}
for (const [name, contents] of Object.entries(result.files)) {
  const path = join(target, name);
  mkdirSync(dirname(path), {recursive: true});
  writeFileSync(path, contents, 'utf8');
}
console.log(JSON.stringify(result.report, null, 2));

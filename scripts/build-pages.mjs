// Build the static site for Cloudflare Pages / GitHub Pages.
// Copies only public files into dist/, so internal notes, SQL and tooling never
// ship. Run with: npm run build
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'dist');

// Skipped anywhere in the tree.
const FILE_SKIP = [
  /\.md$/i,
  /^_rec_.*\.html$/i,
  /^CNAME$/i,
  /^\.nojekyll$/i,
  /^package(-lock)?\.json$/i,
  /^\.gitignore$/i,
  /^wrangler\..*$/i,
];

// Skipped only at the top level.
const TOP_SKIP = new Set(['.git', '.github', 'node_modules', 'dist', 'supabase', 'scripts']);

let files = 0;
let bytes = 0;

async function copyTree(srcDir, destDir, depth) {
  const entries = await readdir(srcDir, { withFileTypes: true });
  await mkdir(destDir, { recursive: true });
  for (const entry of entries) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      if (depth === 0 && TOP_SKIP.has(entry.name)) continue;
      await copyTree(src, dest, depth + 1);
      continue;
    }
    if (FILE_SKIP.some((re) => re.test(entry.name))) continue;
    const info = await stat(src);
    await cp(src, dest);
    files += 1;
    bytes += info.size;
  }
}

await rm(outDir, { recursive: true, force: true });
await copyTree(root, outDir, 0);

const mb = (bytes / (1024 * 1024)).toFixed(2);
console.log(`dist ready: ${files} files, ${mb} MB`);

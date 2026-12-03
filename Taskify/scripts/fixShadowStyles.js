// fixShadowStyles.js – replace legacy React Native shadow props with `boxShadow`
// Run with: node scripts/fixShadowStyles.js
const fs = require('fs');
const path = require('path');

// Approximation of a cross‑platform boxShadow. Adjust manually if needed.
const replacement = "boxShadow: '0 2px 4px rgba(0,0,0,0.1)', // TODO: adjust for visual match";

// Recursively collect all *.styles.tsx files
function collectFiles(dir, results = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, results);
    } else if (entry.isFile() && fullPath.endsWith('.styles.tsx')) {
      results.push(fullPath);
    }
  }
  return results;
}

const cwd = process.cwd();
const files = collectFiles(cwd);

const shadowRegex = /shadowColor\s*:\s*['\"][^'\"]+['\"],?\s*shadowOffset\s*:\s*\{[^}]*\},?\s*shadowOpacity\s*:\s*[^,]+,?\s*shadowRadius\s*:\s*[^,]+,?\s*elevation\s*:\s*[^,]+,?/gs;

files.forEach((file) => {
  let content = fs.readFileSync(file, 'utf8');
  if (shadowRegex.test(content)) {
    const updated = content.replace(shadowRegex, replacement);
    fs.writeFileSync(file, updated, 'utf8');
    console.log('Updated', path.relative(cwd, file));
  }
});

console.log('Shadow style replacement complete');

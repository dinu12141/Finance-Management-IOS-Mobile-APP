/* eslint-env node */
const fs = require('fs');
const path = require('path');

function replaceInFile(filePath, search, replace) {
  if (!fs.existsSync(filePath)) return;
  let content = fs.readFileSync(filePath, 'utf8');
  if (content.includes(search)) {
    content = content.split(search).join(replace);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated references in: ${path.basename(filePath)}`);
  }
}

function processDir(dir, search, replace) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      processDir(filePath, search, replace);
    } else if (file.endsWith('.js') || file.endsWith('.html') || file.endsWith('.css') || file.endsWith('.json')) {
      replaceInFile(filePath, search, replace);
    }
  }
}

const distPath = path.resolve('./dist');
const oldAssetsPath = path.join(distPath, 'assets/node_modules');
const newAssetsPath = path.join(distPath, 'assets/vendor');

if (fs.existsSync(oldAssetsPath)) {
  // 1. Copy folder recursively and then delete the old one to avoid Windows EPERM locking issues
  try {
    fs.cpSync(oldAssetsPath, newAssetsPath, { recursive: true });
    fs.rmSync(oldAssetsPath, { recursive: true, force: true });
    console.log('Successfully copied assets/node_modules to assets/vendor and removed original');
  } catch (err) {
    console.error('Failed copying folder, attempting fallback rename:', err);
    fs.renameSync(oldAssetsPath, newAssetsPath);
  }

  // 2. Replace references
  processDir(distPath, 'assets/node_modules', 'assets/vendor');
  console.log('Post-export references replacement completed successfully!');
} else {
  console.log('assets/node_modules not found. Skipping reference replacement.');
}

// 3. Create _redirects file for Netlify/SPA client-side routing
try {
  const redirectsPath = path.join(distPath, '_redirects');
  fs.writeFileSync(redirectsPath, '/* /index.html 200\n', 'utf8');
  console.log('Created _redirects file inside dist directory successfully!');
} catch (err) {
  console.error('Failed to create _redirects file:', err);
}

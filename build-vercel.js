const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = __dirname;
const outDir = path.join(root, "dist");
const appOutDir = path.join(outDir, "app");

function run(cmd, cwd) {
  console.log(`\n> [${path.basename(cwd)}] ${cmd}`);
  execSync(cmd, { cwd, stdio: "inherit" });
}

if (fs.existsSync(outDir)) {
  fs.rmSync(outDir, { recursive: true, force: true });
}
fs.mkdirSync(outDir, { recursive: true });

// 1. Build Web System -> dist/
const webDir = path.join(root, "web-system");
run("npm install", webDir);
run("npm run build", webDir);
fs.cpSync(path.join(webDir, "dist"), outDir, { recursive: true });

// 2. Build Mobile App Web -> dist/app/
const frontDir = path.join(root, "frontend");
run("npm install --legacy-peer-deps", frontDir);
run("npm run build:web", frontDir);
fs.mkdirSync(appOutDir, { recursive: true });
fs.cpSync(path.join(frontDir, "dist"), appOutDir, { recursive: true });

console.log("\nUnified Vercel build complete: dist/ (Web System) + dist/app/ (Mobile App)");

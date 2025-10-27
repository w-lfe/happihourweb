const fs = require("fs/promises");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const directoriesToCopy = ["assets", "data", "scripts"];
const fileExtensionsToCopy = new Set([".html", ".csv"]);
const directoryIgnoreMap = {
  scripts: new Set(["build-static.js"])
};

async function ensureCleanDirectory(target) {
  await fs.rm(target, { recursive: true, force: true });
  await fs.mkdir(target, { recursive: true });
}

async function copyFile(source, destination) {
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(source, destination);
}

async function copyDirectory(source, destination, ignoredNames = new Set()) {
  await fs.mkdir(destination, { recursive: true });
  const entries = await fs.readdir(source, { withFileTypes: true });

  for (const entry of entries) {
    if (ignoredNames.has(entry.name)) {
      continue;
    }

    const sourcePath = path.join(source, entry.name);
    const destinationPath = path.join(destination, entry.name);

    if (entry.isDirectory()) {
      await copyDirectory(sourcePath, destinationPath, ignoredNames);
    } else if (entry.isFile()) {
      await fs.copyFile(sourcePath, destinationPath);
    }
  }
}

async function build() {
  await ensureCleanDirectory(distDir);

  const rootEntries = await fs.readdir(rootDir, { withFileTypes: true });

  for (const entry of rootEntries) {
    const sourcePath = path.join(rootDir, entry.name);
    const destinationPath = path.join(distDir, entry.name);

    if (entry.isDirectory() && directoriesToCopy.includes(entry.name)) {
      const ignoredNames = directoryIgnoreMap[entry.name] || new Set();
      await copyDirectory(sourcePath, destinationPath, ignoredNames);
      continue;
    }

    if (entry.isFile() && fileExtensionsToCopy.has(path.extname(entry.name))) {
      await copyFile(sourcePath, destinationPath);
    }
  }

  console.log(`Build completed. Assets are available in ${distDir}`);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

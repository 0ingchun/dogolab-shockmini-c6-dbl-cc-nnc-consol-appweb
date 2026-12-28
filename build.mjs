import {copyFile, mkdir, readdir, lstat} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

export const root = path.dirname(fileURLToPath(import.meta.url));
export const assets = Object.freeze([
  "index.html",
  "help.html",
  "PROTOCOL.md",
  "style.css",
  "app.mjs",
  "current-model.mjs",
  "clock-planner.mjs",
  "extended-ui.mjs",
  "board-panel.mjs",
  "board-status.css",
  "channel-model.mjs",
  "fixed-model.mjs",
  "imu-chart.css",
  "imu-chart.mjs",
  "lead-model.mjs",
  "lead-ui.mjs",
  "legacy-fixed-ui.mjs",
  "messages.mjs",
  "model.mjs",
  "schema.mjs",
  "transport.mjs",
  "wave-math.mjs",
  "wave-tools.css",
  "wave-tools.mjs"
]);

// Never delete user files or accidentally publish local keys/logs.
async function inspect(directory, prefix = '') {
  const stat = await lstat(directory).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!stat) return;
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw Error(`Not a plain directory: ${directory}`);
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const relative = prefix + entry.name;
    if (!entry.isFile() || !assets.includes(relative)) throw Error(`Unexpected publish file: ${relative}; move it out of dist before building.`);
  }
}

export async function build() {
  const output = path.join(root, 'dist');
  await inspect(output);
  for (const name of assets) {
    const source = path.join(root, name);
    if (!(await lstat(source)).isFile()) throw Error(`Not a regular asset: ${name}`);
    await mkdir(path.dirname(path.join(output, name)), {recursive: true});
    await copyFile(source, path.join(output, name));
  }
  console.log(`dogolab-shockmini-c6-dbl-cc-nnc-consol-appweb: ${assets.length} static files -> ${output}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await build();

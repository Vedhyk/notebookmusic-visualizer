import { existsSync } from 'node:fs';
import { cp, mkdir, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const appDir = path.join(root, 'visualizer');
const appNodeModules = path.join(appDir, 'node_modules');
const appDist = path.join(appDir, 'dist');
const rootDist = path.join(root, 'dist');

const run = (command, args, cwd) => {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
};

if (!existsSync(appNodeModules)) {
  run('npm', ['ci'], appDir);
}

run('npm', ['run', 'build'], appDir);

await rm(rootDist, { recursive: true, force: true });
await mkdir(rootDist, { recursive: true });
await cp(appDist, rootDist, { recursive: true });

// Copy functions folder for Cloudflare Pages compilation
const appFunctions = path.join(appDir, 'functions');
const rootFunctions = path.join(root, 'functions');
const distFunctions = path.join(rootDist, 'functions');

if (existsSync(appFunctions)) {
  await rm(rootFunctions, { recursive: true, force: true });
  await cp(appFunctions, rootFunctions, { recursive: true });
  await cp(appFunctions, distFunctions, { recursive: true });
  console.log('Successfully copied Cloudflare Pages functions.');
}

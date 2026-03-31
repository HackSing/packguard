import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import rules from './rules/index.js';

const TEXT_EXTENSIONS = new Set([
  '.js',
  '.cjs',
  '.mjs',
  '.ts',
  '.tsx',
  '.json',
  '.map',
  '.env',
  '.yaml',
  '.yml',
  '.toml',
  '.cfg',
  '.conf',
  '.ini',
  '.npmrc',
]);

const TEXT_BASENAMES = new Set([
  '.env',
  '.env.local',
  '.env.production',
  '.env.staging',
  '.env.development',
  '.env.test',
  '.npmrc',
  'id_rsa',
  'id_dsa',
  'id_ed25519',
  'package.json',
  'credentials.json',
]);

function isTextFile(relativePath) {
  const baseName = path.basename(relativePath);
  if (TEXT_BASENAMES.has(baseName)) {
    return true;
  }

  if (baseName.startsWith('.env.')) {
    return true;
  }

  return TEXT_EXTENSIONS.has(path.extname(relativePath).toLowerCase());
}

function extractJsonPayload(output) {
  const trimmed = output.trim();
  const arrayStart = trimmed.indexOf('[');
  const arrayEnd = trimmed.lastIndexOf(']');

  if (arrayStart !== -1 && arrayEnd !== -1 && arrayEnd > arrayStart) {
    return trimmed.slice(arrayStart, arrayEnd + 1);
  }

  const objectStart = trimmed.indexOf('{');
  const objectEnd = trimmed.lastIndexOf('}');
  if (objectStart !== -1 && objectEnd !== -1 && objectEnd > objectStart) {
    return trimmed.slice(objectStart, objectEnd + 1);
  }

  return trimmed;
}

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...options.env },
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      reject(new Error(`无法执行命令 ${command}: ${error.message}`));
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }

      const details = stderr.trim() || stdout.trim() || `退出码 ${code}`;
      reject(new Error(`${command} ${args.join(' ')} 执行失败: ${details}`));
    });
  });
}

async function runNpmCommand(args, options = {}) {
  // 使用隔离的 npm cache，避免宿主环境缓存权限问题影响扫描结果。
  const cacheDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'packguard-npm-cache-'));

  try {
    return await runCommand('npm', args, {
      ...options,
      env: {
        ...options.env,
        npm_config_cache: cacheDirectory,
        npm_config_loglevel: 'error',
      },
    });
  } finally {
    await fs.rm(cacheDirectory, { recursive: true, force: true });
  }
}

async function getPackManifest(scanRoot) {
  const { stdout } = await runNpmCommand(['pack', '--dry-run', '--json'], {
    cwd: scanRoot,
  });

  const parsed = JSON.parse(extractJsonPayload(stdout));
  const manifest = Array.isArray(parsed) ? parsed[0] : parsed;

  if (!manifest || !Array.isArray(manifest.files)) {
    throw new Error('无法从 npm pack --dry-run 获取文件列表。');
  }

  return manifest;
}

async function readTextContent(absolutePath) {
  return fs.readFile(absolutePath, 'utf8');
}

async function scanPackRoot(scanRoot, targetLabel) {
  // 先拿到 npm 真正会发布的文件列表，再基于这份清单逐一检查。
  const manifest = await getPackManifest(scanRoot);
  const findings = [];
  const affectedFiles = new Set();
  const skippedFiles = new Set();

  for (const fileEntry of manifest.files) {
    const relativePath = fileEntry.path;
    const absolutePath = path.join(scanRoot, relativePath);
    const shouldReadContent = isTextFile(relativePath);

    let content;
    let readError = null;

    if (shouldReadContent) {
      try {
        content = await readTextContent(absolutePath);
      } catch (error) {
        readError = error instanceof Error ? error : new Error(String(error));
        skippedFiles.add(relativePath);
      }
    }

    const context = {
      absolutePath,
      content,
      fileEntry,
      readError,
      relativePath,
      shouldReadContent,
    };

    let fileHasFinding = false;

    for (const rule of rules) {
      const ruleFindings = await rule.scan(context);
      if (!ruleFindings.length) {
        continue;
      }

      fileHasFinding = true;
      findings.push(
        ...ruleFindings.map((finding) => ({
          ruleId: rule.id,
          severity: rule.severity,
          file: relativePath,
          ...finding,
        })),
      );
    }

    if (fileHasFinding) {
      affectedFiles.add(relativePath);
    }
  }

  return {
    findings,
    manifest,
    passedFiles: manifest.files.length - affectedFiles.size - skippedFiles.size,
    scanRoot,
    skippedFiles: [...skippedFiles],
    targetLabel,
    totalFiles: manifest.files.length,
  };
}

export async function scanDirectory(directory) {
  const stats = await fs.stat(directory).catch(() => null);
  if (!stats || !stats.isDirectory()) {
    throw new Error(`目录不存在或不可访问: ${directory}`);
  }

  return scanPackRoot(directory, directory);
}

export async function scanPublishedPackage(packageName) {
  const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'packguard-'));

  try {
    const { stdout } = await runNpmCommand(['pack', packageName, '--json'], {
      cwd: tempDirectory,
    });

    const parsed = JSON.parse(extractJsonPayload(stdout));
    const manifest = Array.isArray(parsed) ? parsed[0] : parsed;
    const tarballName = manifest?.filename;

    if (!tarballName) {
      throw new Error(`无法下载 npm 包: ${packageName}`);
    }

    await runCommand('tar', ['-xzf', tarballName], { cwd: tempDirectory });

    const extractedRoot = path.join(tempDirectory, 'package');
    const stats = await fs.stat(extractedRoot).catch(() => null);
    if (!stats || !stats.isDirectory()) {
      throw new Error(`解压后的目录不存在: ${extractedRoot}`);
    }

    return await scanPackRoot(extractedRoot, `npm:${packageName}`);
  } finally {
    await fs.rm(tempDirectory, { recursive: true, force: true });
  }
}

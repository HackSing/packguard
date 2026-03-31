#!/usr/bin/env node

import path from 'node:path';
import { scanDirectory, scanPublishedPackage } from '../src/scanner.js';
import { determineExitCode, printReport } from '../src/reporter.js';

function printHelp() {
  console.log(`packguard — npm 包安全扫描

用法:
  npx packguard [目录]
  npx packguard --package <package-name>

选项:
  --package <name>  下载并扫描已发布到 npm 的包
  -h, --help        显示帮助信息
`);
}

function parseArguments(argv) {
  let directory = null;
  let packageName = null;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];

    if (argument === '-h' || argument === '--help') {
      return { help: true };
    }

    if (argument === '--package') {
      const nextValue = argv[index + 1];
      if (!nextValue || nextValue.startsWith('-')) {
        throw new Error('`--package` 需要一个包名参数。');
      }

      packageName = nextValue;
      index += 1;
      continue;
    }

    if (argument.startsWith('-')) {
      throw new Error(`未知参数: ${argument}`);
    }

    if (directory) {
      throw new Error('只能指定一个扫描目录。');
    }

    directory = argument;
  }

  if (directory && packageName) {
    throw new Error('不能同时指定目录和 `--package`。');
  }

  return {
    help: false,
    directory: directory ? path.resolve(directory) : process.cwd(),
    packageName,
  };
}

async function main() {
  try {
    const options = parseArguments(process.argv.slice(2));

    if (options.help) {
      printHelp();
      process.exit(0);
    }

    const result = options.packageName
      ? await scanPublishedPackage(options.packageName)
      : await scanDirectory(options.directory);

    printReport(result);
    process.exit(determineExitCode(result));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`packguard 错误: ${message}`);
    process.exit(1);
  }
}

main();

function findLineNumber(content, needle) {
  const lines = content.split(/\r?\n/u);
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].includes(needle)) {
      return index + 1;
    }
  }

  return null;
}

export default {
  id: 'private-scripts',
  severity: 'LOW',
  async scan(context) {
    if (context.relativePath !== 'package.json' || !context.content || context.readError) {
      return [];
    }

    let parsed;
    try {
      parsed = JSON.parse(context.content);
    } catch {
      return [];
    }

    const scripts = parsed.scripts;
    if (!scripts || typeof scripts !== 'object') {
      return [];
    }

    const findings = [];

    for (const [name, command] of Object.entries(scripts)) {
      if (typeof command !== 'string') {
        continue;
      }

      const match = command.match(/(?:^|\s)(?:\.\/)?((?:private|local)\/[\w./-]+)/u);
      if (!match) {
        continue;
      }

      findings.push({
        line: findLineNumber(context.content, `"${name}"`) ?? undefined,
        message: `scripts.${name} 引用了私有路径: ${match[1]}`,
      });
    }

    return findings;
  },
};

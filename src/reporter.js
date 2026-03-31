const COLORS = {
  blue: '\u001b[34m',
  dim: '\u001b[2m',
  green: '\u001b[32m',
  red: '\u001b[31m',
  reset: '\u001b[0m',
  yellow: '\u001b[33m',
};

const SEVERITY_ORDER = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

function paint(text, colorName) {
  if (!process.stdout.isTTY) {
    return text;
  }

  return `${COLORS[colorName]}${text}${COLORS.reset}`;
}

function formatSeverityLabel(severity) {
  if (severity === 'HIGH') {
    return paint(severity, 'red');
  }

  if (severity === 'MEDIUM') {
    return paint(severity, 'yellow');
  }

  return paint(severity, 'blue');
}

function summarizeFindings(findings) {
  return findings.reduce(
    (summary, finding) => {
      summary.total += 1;
      summary[finding.severity] += 1;
      return summary;
    },
    { HIGH: 0, LOW: 0, MEDIUM: 0, total: 0 },
  );
}

function formatLocation(finding) {
  if (finding.line) {
    return `${finding.file}:${finding.line}`;
  }

  return finding.file;
}

function getRecommendation(summary) {
  if (summary.HIGH > 0) {
    return paint('建议：发现 HIGH 级别问题，建议修复后再发布', 'red');
  }

  if (summary.MEDIUM > 0 || summary.LOW > 0) {
    return paint('建议：发现 MEDIUM/LOW 问题，建议人工确认后再发布', 'yellow');
  }

  return paint('建议：未发现明显泄露风险，可以继续发布流程', 'green');
}

export function determineExitCode(result) {
  const summary = summarizeFindings(result.findings);

  if (summary.HIGH > 0) {
    return 1;
  }

  if (summary.MEDIUM > 0 || summary.LOW > 0) {
    return 2;
  }

  return 0;
}

export function printReport(result) {
  const summary = summarizeFindings(result.findings);
  const lines = [];

  lines.push(`${paint('🛡️  packguard', 'green')} — npm 包安全扫描`);
  lines.push('');
  lines.push(`扫描目录: ${result.targetLabel}`);

  if (summary.total > 0) {
    lines.push(
      `发现 ${summary.total} 个问题 (${summary.HIGH} HIGH, ${summary.MEDIUM} MEDIUM, ${summary.LOW} LOW)`,
    );
  } else {
    lines.push(paint('未发现问题', 'green'));
  }

  lines.push('');

  const sortedFindings = [...result.findings].sort((left, right) => {
    const severityDelta = SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity];
    if (severityDelta !== 0) {
      return severityDelta;
    }

    return formatLocation(left).localeCompare(formatLocation(right));
  });

  for (const finding of sortedFindings) {
    lines.push(`[${formatSeverityLabel(finding.severity)}] ${finding.ruleId}`);
    lines.push(`  📄 ${formatLocation(finding)}`);
    lines.push(`  ⚠️  ${finding.message}`);
    lines.push('');
  }

  lines.push(
    `${paint('✅', 'green')} ${result.passedFiles}/${result.totalFiles} 文件通过，${result.skippedFiles.length} 个跳过`,
  );
  lines.push(getRecommendation(summary));

  if (result.skippedFiles.length > 0) {
    lines.push('');
    lines.push(paint(`跳过文件: ${result.skippedFiles.join(', ')}`, 'dim'));
  }

  console.log(lines.join('\n'));
}

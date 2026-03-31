const URL_PATTERNS = [
  /\bhttps?:\/\/(?:127\.0\.0\.1|localhost)(?::\d{1,5})?(?:\/[^\s'"`]*)?/iu,
  /\b(?:127\.0\.0\.1|localhost)(?::\d{1,5})?\b/iu,
  /\b10(?:\.\d{1,3}){3}(?::\d{1,5})?\b/u,
  /\b172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}(?::\d{1,5})?\b/u,
  /\b192\.168(?:\.\d{1,3}){2}(?::\d{1,5})?\b/u,
  /\bhttps?:\/\/(?:dev-|staging-)[A-Za-z0-9.-]+(?:\/[^\s'"`]*)?/iu,
  /\bhttps?:\/\/[A-Za-z0-9.-]*internal[A-Za-z0-9.-]*(?:\/[^\s'"`]*)?/iu,
  /\binternal\/[A-Za-z0-9._/-]+/u,
];

function normalizeMatch(value) {
  return value.length > 80 ? `${value.slice(0, 77)}...` : value;
}

function looksLikeRegexLiteral(line) {
  const trimmed = line.trim();
  return trimmed.startsWith('/') && /\/[dgimsuvy]*,?$/u.test(trimmed);
}

export default {
  id: 'internal-urls',
  severity: 'MEDIUM',
  async scan(context) {
    if (!context.content || context.readError) {
      return [];
    }

    const findings = [];
    const lines = context.content.split(/\r?\n/u);

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];

      if (looksLikeRegexLiteral(line)) {
        continue;
      }

      for (const pattern of URL_PATTERNS) {
        const match = pattern.exec(line);
        if (!match) {
          continue;
        }

        findings.push({
          line: index + 1,
          message: `检测到内网地址或内部域名: ${normalizeMatch(match[0])}`,
        });
      }
    }

    return findings;
  },
};

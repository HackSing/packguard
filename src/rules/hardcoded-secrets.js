const SECRET_PATTERNS = [
  {
    label: 'AWS Access Key',
    regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/u,
  },
  {
    label: 'AWS Secret Key',
    regex: /aws(?:[\w-]{0,20})?(?:secret|secret_access_key)[^\S\r\n]*[:=][^\S\r\n]*['"]?([A-Za-z0-9/+=]{40})['"]?/iu,
    secretGroup: 1,
  },
  {
    label: 'Stripe Live Secret',
    regex: /\bsk_live_[0-9A-Za-z]{16,}\b/u,
  },
  {
    label: 'GitHub Token',
    regex: /\bghp_[0-9A-Za-z]{36}\b/u,
  },
  {
    label: 'JWT Secret',
    regex: /jwt(?:[\w-]{0,20})?secret[^\S\r\n]*[:=][^\S\r\n]*['"]?([^'"\s;`]{8,})['"]?/iu,
    secretGroup: 1,
  },
  {
    label: 'Private Key',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/u,
  },
  {
    label: 'API Key',
    regex: /(?:apikey|api_key|api-secret|api_secret)[^\S\r\n]*[:=][^\S\r\n]*['"]?([^'"\s;`]{8,})['"]?/iu,
    secretGroup: 1,
  },
  {
    label: 'npm Token',
    regex: /\bnpm_[A-Za-z0-9]{24,}\b/u,
  },
];

function redactSecret(value) {
  if (!value) {
    return '***';
  }

  if (value.length <= 8) {
    return `${value.slice(0, 2)}***`;
  }

  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

export default {
  id: 'hardcoded-secrets',
  severity: 'HIGH',
  async scan(context) {
    if (!context.content || context.readError) {
      return [];
    }

    const findings = [];
    const lines = context.content.split(/\r?\n/u);

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];

      for (const pattern of SECRET_PATTERNS) {
        const match = pattern.regex.exec(line);
        if (!match) {
          continue;
        }

        const secret = pattern.secretGroup ? match[pattern.secretGroup] : match[0];
        findings.push({
          line: index + 1,
          message: `检测到疑似 ${pattern.label}: ${redactSecret(secret)}`,
        });
      }
    }

    return findings;
  },
};

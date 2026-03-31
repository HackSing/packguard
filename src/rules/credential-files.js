import path from 'node:path';

const SENSITIVE_FILE_NAMES = new Set(['id_rsa', 'id_dsa', 'id_ed25519', 'credentials.json']);
const SENSITIVE_EXTENSIONS = new Set(['.pem', '.key', '.p12', '.pfx']);

function findTokenLine(content) {
  const lines = content.split(/\r?\n/u);
  for (let index = 0; index < lines.length; index += 1) {
    if (/_authToken\s*=|\bnpm_[A-Za-z0-9]{24,}\b/u.test(lines[index])) {
      return index + 1;
    }
  }

  return null;
}

export default {
  id: 'credential-files',
  severity: 'HIGH',
  async scan(context) {
    const baseName = path.basename(context.relativePath);
    const extension = path.extname(baseName).toLowerCase();

    if (baseName === '.npmrc') {
      if (!context.content || context.readError) {
        return [];
      }

      const line = findTokenLine(context.content);
      if (!line) {
        return [];
      }

      return [
        {
          line,
          message: '检测到包含 token 的 .npmrc 文件',
        },
      ];
    }

    if (SENSITIVE_FILE_NAMES.has(baseName) || SENSITIVE_EXTENSIONS.has(extension)) {
      return [
        {
          message: '检测到高风险凭证文件，不应被打包发布',
        },
      ];
    }

    return [];
  },
};

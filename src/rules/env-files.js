import path from 'node:path';

const ENV_FILE_PATTERN = /^\.env(?:\.(?:local|production|staging|development|test))?$/u;

export default {
  id: 'env-files',
  severity: 'HIGH',
  async scan(context) {
    const baseName = path.basename(context.relativePath);
    if (!ENV_FILE_PATTERN.test(baseName)) {
      return [];
    }

    return [
      {
        message: '检测到环境变量文件，不建议随 npm 包发布',
      },
    ];
  },
};

# packguard

`packguard` 是一个 Node.js CLI 工具，用于在 `npm publish` 前扫描实际会被发布的包内容，帮助发现意外泄露的敏感文件和敏感信息。

它不会扫描整个仓库，而是先执行 `npm pack --dry-run`，以 npm 真正准备发布的文件列表为准，再对这些文件逐一检查。

## 特性

- 基于 `npm pack --dry-run` 扫描真实发布内容
- 支持本地目录扫描和已发布 npm 包扫描
- 内置 6 条 MVP 规则，覆盖 source map、密钥、环境文件、凭证文件、内部地址和私有脚本
- 输出彩色分级报告
- 无第三方依赖，仅使用 Node.js 内置模块

## 安装

### 作为项目依赖

```bash
npm install --save-dev packguard
```

### 直接使用 npx

```bash
npx packguard
```

## 用法

### 扫描当前目录

```bash
npx packguard
```

### 扫描指定目录

```bash
npx packguard ./packages/my-lib
```

### 扫描已发布 npm 包

```bash
npx packguard --package react
```

> `--package` 模式会先执行 `npm pack <package-name>` 下载 tarball，再解压并扫描其内容。

## 扫描规则

### 1. `source-map-with-sources-content` (`HIGH`)

- 检测 `.map` 文件
- 解析 source map JSON
- 当 `sourcesContent` 存在且非空时报警
- 统计可还原源码总行数

### 2. `hardcoded-secrets` (`HIGH`)

- 检测常见硬编码密钥模式：
  - AWS Access Key
  - AWS Secret Key
  - Stripe `sk_live_`
  - GitHub Token `ghp_`
  - JWT Secret
  - Private Key `BEGIN`
  - API Key (`apikey` / `api_key` / `api-secret`)
  - npm token (`npm_` 开头)

### 3. `env-files` (`HIGH`)

- 检测 `.env`
- 检测 `.env.local`
- 检测 `.env.production`
- 检测 `.env.staging`
- 检测 `.env.development`

### 4. `credential-files` (`HIGH`)

- 检测 `.pem`、`.key`、`.p12`、`.pfx`
- 检测 `id_rsa`、`id_dsa`、`id_ed25519`
- 检测 `credentials.json`
- 检测包含 token 的 `.npmrc`

### 5. `internal-urls` (`MEDIUM`)

- 检测 `127.0.0.1`
- 检测 `localhost`
- 检测 `10.x.x.x`
- 检测 `172.16-31.x.x`
- 检测 `192.168.x.x`
- 检测 `internal/`、`staging-`、`dev-` 等内部模式

### 6. `private-scripts` (`LOW`)

- 检查 `package.json` 中的 `scripts`
- 检测脚本是否引用 `private/` 或 `local/` 路径

## 示例输出

```text
🛡️  packguard — npm 包安全扫描

扫描目录: /path/to/project
发现 3 个问题 (1 HIGH, 1 MEDIUM, 1 LOW)

[HIGH] source-map-with-sources-content
  📄 dist/bundle.js.map
  ⚠️  Source map 包含 sourcesContent，可还原完整源码 (47,231 行)

[MEDIUM] internal-urls
  📄 src/api.js:5
  ⚠️  检测到内网地址或内部域名: http://10.0.1.50:8080

[LOW] private-scripts
  📄 package.json:12
  ⚠️  scripts.build:prod 引用了私有路径: private/release.mjs

✅ 44/47 文件通过，0 个跳过
建议：发现 HIGH 级别问题，建议修复后再发布
```

## 退出码

- `0`：未发现问题
- `1`：发现 `HIGH` 级别问题
- `2`：仅发现 `MEDIUM` 或 `LOW` 级别问题

## 运行原理

1. 在目标目录执行 `npm pack --dry-run --json`
2. 获取实际会被发布的文件列表
3. 对文本文件读取内容并执行规则匹配
4. 对 `.map` 文件额外解析 JSON 并检查 `sourcesContent`
5. 输出彩色分级报告，并根据问题等级返回退出码

## 开发

验证当前包结构：

```bash
npm pack --dry-run
```

直接运行本地 CLI：

```bash
node ./bin/packguard.js
```

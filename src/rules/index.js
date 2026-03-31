import credentialFiles from './credential-files.js';
import envFiles from './env-files.js';
import hardcodedSecrets from './hardcoded-secrets.js';
import internalUrls from './internal-urls.js';
import privateScripts from './private-scripts.js';
import sourceMapWithSourcesContent from './source-map-with-sources-content.js';

export default [
  sourceMapWithSourcesContent,
  hardcodedSecrets,
  envFiles,
  credentialFiles,
  internalUrls,
  privateScripts,
];

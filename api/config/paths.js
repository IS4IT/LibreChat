const path = require('path');

const root = path.resolve(__dirname, '..', '..');

/**
 * Resolves a storage directory from an environment variable. Relative values are resolved against
 * the project root, like other path settings. Unset or blank values keep the built-in default, so
 * existing installations are unaffected.
 *
 * @param {string} name - Environment variable name.
 * @param {string} fallback - Absolute default directory.
 * @returns {string}
 */
function resolveStorageDir(name, fallback) {
  const value = process.env[name]?.trim();
  if (!value) {
    return fallback;
  }
  return path.resolve(root, value);
}

module.exports = {
  root,
  uploads: resolveStorageDir('UPLOADS_DIR', path.resolve(root, 'uploads')),
  clientPath: path.resolve(__dirname, '..', '..', 'client'),
  dist: path.resolve(__dirname, '..', '..', 'client', 'dist'),
  publicPath: path.resolve(__dirname, '..', '..', 'client', 'public'),
  fonts: path.resolve(__dirname, '..', '..', 'client', 'public', 'fonts'),
  assets: path.resolve(__dirname, '..', '..', 'client', 'public', 'assets'),
  imageOutput: resolveStorageDir(
    'IMAGE_OUTPUT_DIR',
    path.resolve(root, 'client', 'public', 'images'),
  ),
  structuredTools: path.resolve(__dirname, '..', 'app', 'clients', 'tools', 'structured'),
  pluginManifest: path.resolve(__dirname, '..', 'app', 'clients', 'tools', 'manifest.json'),
};

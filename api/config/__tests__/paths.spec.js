const path = require('path');

const root = path.resolve(__dirname, '..', '..', '..');

function loadPaths(env) {
  const saved = {
    UPLOADS_DIR: process.env.UPLOADS_DIR,
    IMAGE_OUTPUT_DIR: process.env.IMAGE_OUTPUT_DIR,
  };
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    let paths;
    jest.isolateModules(() => {
      paths = require('../paths');
    });
    return paths;
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

describe('config/paths storage directories', () => {
  it('keeps the built-in defaults when the variables are unset', () => {
    const paths = loadPaths({ UPLOADS_DIR: undefined, IMAGE_OUTPUT_DIR: undefined });
    expect(paths.uploads).toBe(path.join(root, 'uploads'));
    expect(paths.imageOutput).toBe(path.join(root, 'client', 'public', 'images'));
  });

  it('keeps the defaults for blank values', () => {
    const paths = loadPaths({ UPLOADS_DIR: '  ', IMAGE_OUTPUT_DIR: '' });
    expect(paths.uploads).toBe(path.join(root, 'uploads'));
    expect(paths.imageOutput).toBe(path.join(root, 'client', 'public', 'images'));
  });

  it('uses absolute directories as given', () => {
    const paths = loadPaths({
      UPLOADS_DIR: '/srv/data/uploads',
      IMAGE_OUTPUT_DIR: '/srv/data/images',
    });
    expect(paths.uploads).toBe(path.resolve('/srv/data/uploads'));
    expect(paths.imageOutput).toBe(path.resolve('/srv/data/images'));
  });

  it('resolves relative directories against the project root', () => {
    const paths = loadPaths({ UPLOADS_DIR: 'data/uploads', IMAGE_OUTPUT_DIR: './data/images' });
    expect(paths.uploads).toBe(path.join(root, 'data', 'uploads'));
    expect(paths.imageOutput).toBe(path.join(root, 'data', 'images'));
  });

  it('does not move the other public directories', () => {
    const paths = loadPaths({ UPLOADS_DIR: '/srv/u', IMAGE_OUTPUT_DIR: '/srv/i' });
    expect(paths.publicPath).toBe(path.join(root, 'client', 'public'));
    expect(paths.assets).toBe(path.join(root, 'client', 'public', 'assets'));
    expect(paths.dist).toBe(path.join(root, 'client', 'dist'));
  });
});

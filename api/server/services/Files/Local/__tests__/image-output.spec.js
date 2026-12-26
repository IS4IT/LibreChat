/**
 * `/images/...` is served from `paths.imageOutput` (routes/static.js). Writing, reading and deleting
 * local images must use the same directory, also when `imageOutput` is not `publicPath/images`.
 */
jest.mock('@librechat/api', () => ({
  deleteRagFile: jest.fn().mockResolvedValue(undefined),
  stripCacheBust: (filepath) => String(filepath).split('?')[0],
  assertRemoteFileURL: (url) => url,
  getRemoteFileFetchMaxBytes: () => 1024 * 1024,
  getRemoteFileFetchTimeoutMs: () => 1000,
  assertRemoteFileContentLength: () => undefined,
}));
jest.mock('@librechat/data-schemas', () => ({
  logger: { warn: jest.fn(), error: jest.fn() },
}));
jest.mock('axios', () => jest.fn());
jest.mock('~/server/utils', () => ({
  getBufferMetadata: jest.fn(async (buffer) => ({
    bytes: buffer.length,
    type: 'image/png',
    dimensions: { width: 1, height: 1 },
    extension: 'png',
  })),
}));
jest.mock('sharp', () => () => ({ metadata: async () => ({ format: 'png' }) }));
jest.mock('../../images/resize', () => ({ resizeImageBuffer: jest.fn() }));
jest.mock('~/models', () => ({
  updateUser: jest.fn(),
  updateFile: jest.fn(async (doc) => doc),
}));

const mockBase = require('fs').mkdtempSync(
  require('path').join(require('os').tmpdir(), 'image-output-'),
);

jest.mock('~/config/paths', () => {
  const path = require('path');
  return {
    publicPath: path.join(mockBase, 'public'),
    uploads: path.join(mockBase, 'uploads'),
    imageOutput: path.join(mockBase, 'userdata', 'images'),
  };
});

const fs = require('fs');
const path = require('path');
const axios = require('axios');
const paths = require('~/config/paths');
const { saveLocalBuffer, saveFileFromURL, deleteLocalFile } = require('../crud');
const { prepareImagesLocal, processLocalAvatar } = require('../images');

describe('local image storage uses imageOutput', () => {
  const userId = 'user-1';
  const req = { user: { id: userId }, config: { paths } };

  beforeEach(() => {
    fs.rmSync(mockBase, { recursive: true, force: true });
    fs.mkdirSync(path.join(paths.publicPath, 'images'), { recursive: true });
    fs.mkdirSync(paths.uploads, { recursive: true });
  });

  afterAll(() => {
    fs.rmSync(mockBase, { recursive: true, force: true });
  });

  it('saveLocalBuffer writes images into imageOutput', async () => {
    const url = await saveLocalBuffer({ userId, buffer: Buffer.from('png'), fileName: 'a.png' });

    expect(url).toBe('/images/user-1/a.png');
    expect(fs.readFileSync(path.join(paths.imageOutput, userId, 'a.png'), 'utf8')).toBe('png');
    expect(fs.existsSync(path.join(paths.publicPath, 'images', userId, 'a.png'))).toBe(false);
  });

  it('saveLocalBuffer keeps uploads in the uploads directory', async () => {
    await saveLocalBuffer({
      userId,
      buffer: Buffer.from('csv'),
      fileName: 'b.csv',
      basePath: 'uploads',
    });

    expect(fs.existsSync(path.join(paths.uploads, userId, 'b.csv'))).toBe(true);
  });

  it('saveFileFromURL writes images into imageOutput', async () => {
    axios.mockResolvedValue({ data: Buffer.from('remote'), headers: {} });

    const result = await saveFileFromURL({
      userId,
      URL: 'https://example.com/x.png',
      fileName: 'c.png',
    });

    expect(result).toEqual(expect.objectContaining({ type: 'image/png' }));
    expect(fs.readFileSync(path.join(paths.imageOutput, userId, 'c.png'), 'utf8')).toBe('remote');
    expect(fs.existsSync(path.join(paths.publicPath, 'images', userId, 'c.png'))).toBe(false);
  });

  it('prepareImagesLocal reads images from imageOutput', async () => {
    fs.mkdirSync(path.join(paths.imageOutput, userId), { recursive: true });
    fs.writeFileSync(path.join(paths.imageOutput, userId, 'd.png'), 'image-bytes');

    const [, encoded] = await prepareImagesLocal(req, {
      file_id: 'file-d',
      filepath: '/images/user-1/d.png?v=1',
    });

    expect(encoded).toBe(Buffer.from('image-bytes').toString('base64'));
  });

  it('deleteLocalFile removes images from imageOutput', async () => {
    fs.mkdirSync(path.join(paths.imageOutput, userId), { recursive: true });
    const target = path.join(paths.imageOutput, userId, 'e.png');
    fs.writeFileSync(target, 'x');

    await deleteLocalFile(req, { file_id: 'file-e', filepath: '/images/user-1/e.png' });

    expect(fs.existsSync(target)).toBe(false);
  });

  it('deleteLocalFile rejects images of another user', async () => {
    fs.mkdirSync(path.join(paths.imageOutput, 'user-2'), { recursive: true });
    const target = path.join(paths.imageOutput, 'user-2', 'f.png');
    fs.writeFileSync(target, 'x');

    await expect(
      deleteLocalFile(req, { file_id: 'file-f', filepath: '/images/user-2/f.png' }),
    ).rejects.toThrow('Invalid file path');
    expect(fs.existsSync(target)).toBe(true);
  });

  it('deleteLocalFile rejects traversal out of imageOutput', async () => {
    const outside = path.join(mockBase, 'outside.png');
    fs.writeFileSync(outside, 'x');

    await expect(
      deleteLocalFile(req, { file_id: 'file-g', filepath: '/images/user-1/../../outside.png' }),
    ).rejects.toThrow('Invalid file path');
    expect(fs.existsSync(outside)).toBe(true);
  });

  it('processLocalAvatar stores the avatar in imageOutput', async () => {
    const url = await processLocalAvatar({
      buffer: Buffer.from('avatar'),
      userId,
      manual: 'false',
    });

    const fileName = url.split('?')[0].split('/').pop();
    expect(url).toMatch(/^\/images\/user-1\/avatar-\d+\.png\?manual=false$/);
    expect(fs.readFileSync(path.join(paths.imageOutput, userId, fileName), 'utf8')).toBe('avatar');
    expect(fs.existsSync(path.join(paths.publicPath, 'images', userId, fileName))).toBe(false);
  });
});

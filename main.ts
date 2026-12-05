// news-image-20261205 entry program (Node 22, standard library only).
//
// The entry is one front-page image, entry.png, drawn from the morning's
// verified headlines. This program proves the file is the image it claims
// to be before handing it over: it walks the PNG chunk by chunk, checks
// the signature, reads the IHDR dimensions (the page must be exactly
// 1024 by 1024), and requires a proper IEND at the end of the walk, with
// no chunk overrunning the file and nothing trailing after IEND. A file
// that fails any of that exits 1 and copies nothing. A good file is
// copied, byte for byte, into the output directory.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const src = join(here, 'entry.png');

const bytes = readFileSync(src);

function refuse(reason) {
  console.error(`entry.png refused: ${reason}`);
  process.exit(1);
}

// The eight-byte PNG signature: 137 80 78 71 13 10 26 10.
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
if (bytes.length < SIGNATURE.length || SIGNATURE.some((b, i) => bytes[i] !== b)) {
  refuse('the PNG signature is missing or wrong');
}

// Walk the chunks: a 4-byte big-endian length, a 4-byte type, the data,
// and a 4-byte CRC, over and over until IEND. The walk must land exactly
// on the end of the file — trailing bytes after IEND mean the image was
// appended to, and an overshooting length means a chunk is corrupt.
let offset = SIGNATURE.length;
let width = 0;
let height = 0;
let sawIend = false;
while (offset + 8 <= bytes.length) {
  const length = bytes.readUInt32BE(offset);
  const type = bytes.toString('ascii', offset + 4, offset + 8);
  if (offset + 12 + length > bytes.length) {
    refuse(`chunk ${type} at byte ${offset} overruns the file`);
  }
  if (type === 'IHDR') {
    width = bytes.readUInt32BE(offset + 8);
    height = bytes.readUInt32BE(offset + 12);
  }
  offset += 12 + length;
  if (type === 'IEND') {
    sawIend = true;
    break;
  }
}
if (width !== 1024 || height !== 1024) {
  refuse(`IHDR says ${width}x${height}; the front page must be 1024x1024`);
}
if (!sawIend) refuse('no IEND chunk — the file is truncated');
if (offset !== bytes.length) refuse('bytes follow the IEND chunk');

mkdirSync(outDir, { recursive: true });
copyFileSync(src, join(outDir, 'entry.png'));
console.log(`entry.png ok: 1024x1024, ${bytes.length} bytes, copied to ${outDir}`);

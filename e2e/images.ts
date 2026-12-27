/**
 * @file images.ts
 * @brief Makes small images for the photo tests.
 */

import { crc32, deflateSync } from "node:zlib";

/**
 * @brief Builds one chunk of a PNG file.
 *
 * @param type Four-letter name of the chunk.
 * @param data Its content.
 */
function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

/**
 * @brief Makes a plain PNG.
 *
 * @param name File name.
 * @param width In pixels.
 * @param height In pixels.
 * @returns A file, ready for `setInputFiles`.
 */
export function png(name: string, width = 64, height = 48) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8); // 8 bits per channel, RGB
  // Each row starts with a filter byte of 0
  const pixels = Buffer.alloc((width * 3 + 1) * height);
  for (let i = 0; i < pixels.length; i++) {
    if (i % (width * 3 + 1)) pixels[i] = 135;
  }
  return {
    name,
    mimeType: "image/png",
    buffer: Buffer.concat([
      Buffer.from("89504e470d0a1a0a", "hex"),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(pixels)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  };
}

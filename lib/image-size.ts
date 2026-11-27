const PNG = [0x89, 0x50, 0x4e, 0x47];

function readU32(bytes: Uint8Array, offset: number) {
  return (
    (bytes[offset]! << 24) |
    (bytes[offset + 1]! << 16) |
    (bytes[offset + 2]! << 8) |
    bytes[offset + 3]!
  );
}

function startsWith(bytes: Uint8Array, signature: number[]) {
  return signature.every((byte, index) => bytes[index] === byte);
}

function jpegWidth(bytes: Uint8Array) {
  let offset = 2;

  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = bytes[offset + 1]!;
    if (marker === 0xff) {
      offset += 1;
      continue;
    }

    if (marker >= 0xc0 && marker <= 0xc2) {
      return (bytes[offset + 7]! << 8) | bytes[offset + 8]!;
    }

    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    const length = (bytes[offset + 2]! << 8) | bytes[offset + 3]!;
    if (length < 2) {
      return null;
    }
    offset += 2 + length;
  }

  return null;
}

function webpWidth(bytes: Uint8Array) {
  const format = String.fromCharCode(
    bytes[12] ?? 0,
    bytes[13] ?? 0,
    bytes[14] ?? 0,
    bytes[15] ?? 0,
  );

  if (format === "VP8X" && bytes.length >= 30) {
    return 1 + bytes[24]! + (bytes[25]! << 8) + (bytes[26]! << 16);
  }

  if (format === "VP8 " && bytes.length >= 30) {
    return (bytes[26]! | (bytes[27]! << 8)) & 0x3fff;
  }

  if (format === "VP8L" && bytes.length >= 25) {
    const bits =
      bytes[21]! | (bytes[22]! << 8) | (bytes[23]! << 16) | (bytes[24]! << 24);
    return (bits & 0x3fff) + 1;
  }

  return null;
}

/** Pixel width for JPEG, PNG, and WebP. Returns null when the file is not one of those. */
export function imageWidth(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "image/png" && startsWith(bytes, PNG) && bytes.length >= 24) {
    return readU32(bytes, 16);
  }

  if (mimeType === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return jpegWidth(bytes);
  }

  if (
    mimeType === "image/webp" &&
    bytes.length >= 16 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return webpWidth(bytes);
  }

  return null;
}

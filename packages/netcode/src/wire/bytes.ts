const TEXT_ENCODER = new TextEncoder();
const TEXT_DECODER = new TextDecoder();

/** Writes numbers and texts one after another into a buffer that grows as needed. */
export class ByteWriter {
  #view = new DataView(new ArrayBuffer(256));
  #length = 0;

  u8(value: number): void {
    const start = this.#advance(1);
    this.#view.setUint8(start, value);
  }

  i8(value: number): void {
    const start = this.#advance(1);
    this.#view.setInt8(start, value);
  }

  i16(value: number): void {
    const start = this.#advance(2);
    this.#view.setInt16(start, value);
  }

  u24(value: number): void {
    this.u8(value >>> 16);
    const start = this.#advance(2);
    this.#view.setUint16(start, value & 0xffff);
  }

  u32(value: number): void {
    const start = this.#advance(4);
    this.#view.setUint32(start, value);
  }

  f32(value: number): void {
    const start = this.#advance(4);
    this.#view.setFloat32(start, value);
  }

  f64(value: number): void {
    const start = this.#advance(8);
    this.#view.setFloat64(start, value);
  }

  /** A whole number up to 2^32 - 1. Small ones take one byte. */
  varint(value: number): void {
    let rest = value >>> 0;
    while (rest > 127) {
      this.u8((rest & 127) | 128);
      rest >>>= 7;
    }
    this.u8(rest);
  }

  text(value: string): void {
    const bytes = TEXT_ENCODER.encode(value);
    this.varint(bytes.length);
    const start = this.#advance(bytes.length);
    new Uint8Array(this.#view.buffer).set(bytes, start);
  }

  finish(): Uint8Array<ArrayBuffer> {
    return new Uint8Array(this.#view.buffer.slice(0, this.#length));
  }

  /** Reserves the next bytes. It may replace the view, so call it before you use the view. */
  #advance(count: number): number {
    const start = this.#length;
    this.#length += count;
    if (this.#length > this.#view.byteLength) {
      const larger = new Uint8Array(Math.max(this.#length, this.#view.byteLength * 2));
      larger.set(new Uint8Array(this.#view.buffer));
      this.#view = new DataView(larger.buffer);
    }
    return start;
  }
}

/** Reads what `ByteWriter` wrote, in the same order. Throws a RangeError when the packet is too short. */
export class ByteReader {
  readonly #view: DataView;
  #position = 0;

  constructor(bytes: Uint8Array) {
    this.#view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get remaining(): number {
    return this.#view.byteLength - this.#position;
  }

  u8(): number {
    return this.#view.getUint8(this.#advance(1));
  }

  i8(): number {
    return this.#view.getInt8(this.#advance(1));
  }

  i16(): number {
    return this.#view.getInt16(this.#advance(2));
  }

  u24(): number {
    return (this.u8() << 16) | this.#view.getUint16(this.#advance(2));
  }

  u32(): number {
    return this.#view.getUint32(this.#advance(4));
  }

  f32(): number {
    return this.#view.getFloat32(this.#advance(4));
  }

  f64(): number {
    return this.#view.getFloat64(this.#advance(8));
  }

  varint(): number {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const byte = this.u8();
      value |= (byte & 127) << shift;
      if (byte < 128) return value >>> 0;
    }
    throw new RangeError("The number in the packet is too long");
  }

  text(): string {
    const length = this.varint();
    if (length > this.remaining) throw new RangeError("The text in the packet is cut off");
    const start = this.#advance(length);
    return TEXT_DECODER.decode(new Uint8Array(this.#view.buffer, this.#view.byteOffset + start, length));
  }

  #advance(count: number): number {
    const start = this.#position;
    this.#position += count;
    return start;
  }
}

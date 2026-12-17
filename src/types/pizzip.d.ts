declare module 'pizzip' {
  export default class PizZip {
    constructor(data?: ArrayBuffer | Uint8Array | string);
    generate(options: {
      type: 'blob' | 'uint8array' | 'arraybuffer' | 'base64' | 'string';
      mimeType?: string;
    }): any;
    file(name: string): { asText(): string } | null;
    file(name: string, data: ArrayBuffer | Uint8Array | string): PizZip;
  }
}

/** Small browser-safe byte helpers. */
export function utf8Bytes(value: string): Uint8Array {
    return new TextEncoder().encode(value);
}

export function bytesToHex(value: Uint8Array): string {
    let output = '';
    for (const byte of value) output += byte.toString(16).padStart(2, '0');
    return output;
}

export function hexToBytes(value: string): Uint8Array {
    const hex = value.replace(/^0x/i, '');
    if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) {
        throw new Error('Invalid hexadecimal value');
    }
    const output = new Uint8Array(hex.length / 2);
    for (let i = 0; i < output.length; i++) {
        output[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return output;
}

export function utf8String(value: Uint8Array): string {
    return new TextDecoder().decode(value);
}

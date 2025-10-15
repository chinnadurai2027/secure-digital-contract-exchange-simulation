
// --- Helper Functions ---
const stringToArrayBuffer = (str: string): ArrayBuffer => {
  return new TextEncoder().encode(str);
};

const arrayBufferToString = (buffer: ArrayBuffer): string => {
  return new TextDecoder().decode(buffer);
};

const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

// --- Core Crypto Functions ---

/**
 * Generates an RSA key pair for encryption/decryption (RSA-OAEP).
 */
export const generateRsaEncryptKeyPair = async (): Promise<CryptoKeyPair> => {
  return await window.crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt", "wrapKey", "unwrapKey"]
  );
};

/**
 * Generates an RSA key pair for signing/verification (RSA-PSS).
 */
export const generateRsaSignKeyPair = async (): Promise<CryptoKeyPair> => {
  return await window.crypto.subtle.generateKey(
    {
      name: "RSA-PSS",
      modulusLength: 2048,
      publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"]
  );
};

/**
 * Generates a symmetric AES-GCM key for file encryption.
 */
export const generateAesKey = async (): Promise<CryptoKey> => {
  return await window.crypto.subtle.generateKey(
    {
      name: "AES-GCM",
      length: 256,
    },
    true,
    ["encrypt", "decrypt"]
  );
};

/**
 * Encrypts data using AES-GCM.
 * @returns An object containing the base64-encoded ciphertext and initialization vector (IV).
 */
export const encryptAesGcm = async (data: string, key: CryptoKey): Promise<{ ciphertext: string; iv: string }> => {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encodedData = stringToArrayBuffer(data);
  const encrypted = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv,
    },
    key,
    encodedData
  );
  return {
    ciphertext: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(iv),
  };
};

/**
 * Decrypts data using AES-GCM.
 * @returns The original plaintext string.
 */
export const decryptAesGcm = async (ciphertextB64: string, key: CryptoKey, ivB64: string): Promise<string> => {
  const iv = Uint8Array.from(atob(ivB64), c => c.charCodeAt(0));
  const ciphertext = Uint8Array.from(atob(ciphertextB64), c => c.charCodeAt(0));
  const decrypted = await window.crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: iv,
    },
    key,
    ciphertext
  );
  return arrayBufferToString(decrypted);
};

/**
 * Wraps (encrypts) an AES key with an RSA public key.
 * @returns The base64-encoded wrapped key.
 */
export const wrapAesKey = async (aesKey: CryptoKey, publicKey: CryptoKey): Promise<string> => {
  const wrappedKey = await window.crypto.subtle.wrapKey(
    "raw",
    aesKey,
    publicKey,
    { name: "RSA-OAEP" }
  );
  return arrayBufferToBase64(wrappedKey);
};

/**
 * Unwraps (decrypts) an AES key with an RSA private key.
 * @returns The original AES CryptoKey.
 */
export const unwrapAesKey = async (wrappedKeyB64: string, privateKey: CryptoKey): Promise<CryptoKey> => {
  const wrappedKey = Uint8Array.from(atob(wrappedKeyB64), c => c.charCodeAt(0));
  return await window.crypto.subtle.unwrapKey(
    "raw",
    wrappedKey,
    privateKey,
    { name: "RSA-OAEP" },
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
};

/**
 * Signs data using an RSA-PSS private key.
 * @returns The base64-encoded signature.
 */
export const signData = async (data: string, privateKey: CryptoKey): Promise<string> => {
  const encodedData = stringToArrayBuffer(data);
  const signature = await window.crypto.subtle.sign(
    {
      name: "RSA-PSS",
      saltLength: 32,
    },
    privateKey,
    encodedData
  );
  return arrayBufferToBase64(signature);
};

/**
 * Verifies a signature using an RSA-PSS public key.
 * @returns A boolean indicating if the signature is valid.
 */
export const verifySignature = async (data: string, signatureB64: string, publicKey: CryptoKey): Promise<boolean> => {
  const encodedData = stringToArrayBuffer(data);
  const signature = Uint8Array.from(atob(signatureB64), c => c.charCodeAt(0));
  return await window.crypto.subtle.verify(
    {
      name: "RSA-PSS",
      saltLength: 32,
    },
    publicKey,
    signature,
    encodedData
  );
};


export enum Party {
  SellerSolicitor = "Seller's Solicitor",
  HR = "Hackit & Run LLP",
  Buyer = "Mrs Harvey (Buyer)",
}

export interface KeyPair {
  encrypt: CryptoKeyPair;
  sign: CryptoKeyPair;
}

export type Keys = {
  [key in Party]?: KeyPair;
};

export interface LogEntry {
  id: number;
  timestamp: string;
  party: Party | "System";
  message: string;
  status: 'info' | 'success' | 'error' | 'action';
}

export interface ContractPackage {
  encryptedContract: string; // base64
  wrappedAesKey: string; // base64
  iv: string; // base64
  signature?: string; // base64
  sender: Party;
  recipient: Party;
}

import React, { useState, useCallback } from 'react';
import { Party, Keys, LogEntry, ContractPackage, KeyPair } from './types';
import { PARTIES, INITIAL_CONTRACT_CONTENT } from './constants';
import * as crypto from './services/cryptoService';
import PartyCard from './components/PartyCard';
import LogPanel from './components/LogPanel';
import { ArrowRightIcon, LockClosedIcon, SignatureIcon, KeyIcon, ChevronDownIcon } from './components/Icons';

const App: React.FC = () => {
  const [keys, setKeys] = useState<Keys>({});
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [step, setStep] = useState(0);
  const [currentPackage, setCurrentPackage] = useState<ContractPackage | null>(null);
  const [verifications, setVerifications] = useState<{[key: string]: boolean}>({});
  const [finalContract, setFinalContract] = useState<string | null>(null);
  const [isExplanationOpen, setIsExplanationOpen] = useState(false);

  const addLog = useCallback((party: Party | "System", message: string, status: LogEntry['status'] = 'info') => {
    setLogs(prev => [...prev, {
      id: prev.length,
      timestamp: new Date().toLocaleTimeString(),
      party,
      message,
      status
    }]);
  }, []);

  const handleGenerateKeys = async () => {
    addLog("System", "Generating RSA key pairs for all parties...", "action");
    const newKeys: Keys = {};
    for (const party of PARTIES) {
      const encryptPair = await crypto.generateRsaEncryptKeyPair();
      const signPair = await crypto.generateRsaSignKeyPair();
      newKeys[party] = { encrypt: encryptPair, sign: signPair };
      addLog("System", `Keys generated for ${party}.`, "success");
    }
    setKeys(newKeys);
    setStep(1);
  };

  const executeStep = async () => {
    if (step === 1) { // Seller -> H&R
      try {
        addLog(Party.SellerSolicitor, "Preparing contract for H&R...", "action");
        const sellerKeys = keys[Party.SellerSolicitor] as KeyPair;
        const hrKeys = keys[Party.HR] as KeyPair;

        const signature = await crypto.signData(INITIAL_CONTRACT_CONTENT, sellerKeys.sign.privateKey);
        addLog(Party.SellerSolicitor, "Contract content signed with private key.", "info");

        const aesKey = await crypto.generateAesKey();
        const { ciphertext, iv } = await crypto.encryptAesGcm(INITIAL_CONTRACT_CONTENT, aesKey);
        addLog(Party.SellerSolicitor, "Contract encrypted with a new AES key.", "info");

        const wrappedAesKey = await crypto.wrapAesKey(aesKey, hrKeys.encrypt.publicKey);
        addLog(Party.SellerSolicitor, "AES key wrapped with H&R's public key.", "info");

        const pkg: ContractPackage = {
          encryptedContract: ciphertext,
          iv,
          wrappedAesKey,
          signature,
          sender: Party.SellerSolicitor,
          recipient: Party.HR
        };
        setCurrentPackage(pkg);
        addLog(Party.SellerSolicitor, "Package sent to H&R.", "success");
        setStep(2);
      } catch (e) {
        addLog("System", `Error in Step 1: ${(e as Error).message}`, "error");
      }
    } else if (step === 2) { // H&R -> Buyer
      try {
        addLog(Party.HR, "Received package from Seller. Processing...", "action");
        const hrKeys = keys[Party.HR] as KeyPair;
        const sellerKeys = keys[Party.SellerSolicitor] as KeyPair;
        const buyerKeys = keys[Party.Buyer] as KeyPair;
        
        const aesKey = await crypto.unwrapAesKey(currentPackage!.wrappedAesKey, hrKeys.encrypt.privateKey);
        addLog(Party.HR, "Unwrapped AES key using H&R private key.", "info");
        
        const decryptedContent = await crypto.decryptAesGcm(currentPackage!.encryptedContract, aesKey, currentPackage!.iv);
        addLog(Party.HR, "Decrypted contract content.", "info");
        
        const isVerified = await crypto.verifySignature(decryptedContent, currentPackage!.signature!, sellerKeys.sign.publicKey);
        if (!isVerified) throw new Error("Seller signature verification FAILED!");
        
        setVerifications(v => ({...v, seller: true}));
        addLog(Party.HR, "Seller's signature verified successfully.", "success");

        addLog(Party.HR, "Re-encrypting contract for Buyer...", "action");
        const newAesKey = await crypto.generateAesKey();
        const { ciphertext, iv } = await crypto.encryptAesGcm(decryptedContent, newAesKey);
        const wrappedAesKey = await crypto.wrapAesKey(newAesKey, buyerKeys.encrypt.publicKey);

        const pkg: ContractPackage = {
            encryptedContract: ciphertext,
            iv,
            wrappedAesKey,
            signature: currentPackage!.signature, // Forward seller's signature
            sender: Party.HR,
            recipient: Party.Buyer,
        };
        setCurrentPackage(pkg);
        addLog(Party.HR, "Package sent to Buyer.", "success");
        setStep(3);
      } catch (e) {
        addLog("System", `Error in Step 2: ${(e as Error).message}`, "error");
      }
    } else if (step === 3) { // Buyer -> H&R
        try {
            addLog(Party.Buyer, "Received package from H&R. Processing...", "action");
            const buyerKeys = keys[Party.Buyer] as KeyPair;
            const hrKeys = keys[Party.HR] as KeyPair;

            const aesKey = await crypto.unwrapAesKey(currentPackage!.wrappedAesKey, buyerKeys.encrypt.privateKey);
            addLog(Party.Buyer, "Unwrapped AES key using Buyer private key.", "info");
            
            const decryptedContent = await crypto.decryptAesGcm(currentPackage!.encryptedContract, aesKey, currentPackage!.iv);
            addLog(Party.Buyer, "Decrypted contract. Reading and preparing to sign.", "info");

            const newSignature = await crypto.signData(decryptedContent, buyerKeys.sign.privateKey);
            addLog(Party.Buyer, "Contract signed with Buyer's private key.", "success");
            
            addLog(Party.Buyer, "Encrypting and returning to H&R...", "action");
            const newAesKey = await crypto.generateAesKey();
            const { ciphertext, iv } = await crypto.encryptAesGcm(decryptedContent, newAesKey);
            const wrappedAesKey = await crypto.wrapAesKey(newAesKey, hrKeys.encrypt.publicKey);

            const pkg: ContractPackage = {
                encryptedContract: ciphertext,
                iv,
                wrappedAesKey,
                signature: newSignature, // Buyer's signature
                sender: Party.Buyer,
                recipient: Party.HR,
            };
            setCurrentPackage(pkg);
            addLog(Party.Buyer, "Package sent back to H&R.", "success");
            setStep(4);
        } catch(e) {
            addLog("System", `Error in Step 3: ${(e as Error).message}`, "error");
        }
    } else if (step === 4) { // H&R Final Verification
        try {
            addLog(Party.HR, "Received final package from Buyer. Verifying...", "action");
            const hrKeys = keys[Party.HR] as KeyPair;
            const buyerKeys = keys[Party.Buyer] as KeyPair;

            const aesKey = await crypto.unwrapAesKey(currentPackage!.wrappedAesKey, hrKeys.encrypt.privateKey);
            addLog(Party.HR, "Unwrapped AES key.", "info");

            const decryptedContent = await crypto.decryptAesGcm(currentPackage!.encryptedContract, aesKey, currentPackage!.iv);
            addLog(Party.HR, "Decrypted final contract.", "info");
            
            const isVerified = await crypto.verifySignature(decryptedContent, currentPackage!.signature!, buyerKeys.sign.publicKey);
            if (!isVerified) throw new Error("Buyer signature verification FAILED!");

            setVerifications(v => ({...v, buyer: true}));
            addLog(Party.HR, "Buyer's signature verified successfully.", "success");
            
            setFinalContract(decryptedContent);
            addLog("System", "Contract exchange complete! Final document delivered to Solicitor.", "success");
            
            setCurrentPackage({
                ...currentPackage!,
                recipient: Party.SellerSolicitor
            });
            setStep(5); // End of simulation
        } catch(e) {
            addLog("System", `Error in Step 4: ${(e as Error).message}`, "error");
        }
    }
  };

  const getButtonText = () => {
    switch (step) {
      case 0: return "Generate All Keys";
      case 1: return "Step 1: Seller Signs & Encrypts for H&R";
      case 2: return "Step 2: H&R Verifies & Forwards to Buyer";
      case 3: return "Step 3: Buyer Signs & Returns to H&R";
      case 4: return "Step 4: H&R Verifies Buyer & Finalizes";
      case 5: return "Simulation Complete!";
      default: return "Start";
    }
  };
  
  const handleButtonClick = () => {
      if (step === 0) {
          handleGenerateKeys();
      } else {
          executeStep();
      }
  }

  const renderArrow = (from: Party, to: Party) => {
    if (currentPackage?.sender === from && currentPackage?.recipient === to) {
        return (
            <div className="flex flex-col items-center justify-center text-center text-xs text-sky-400 animate-pulse">
                <p className="font-bold">Transferring...</p>
                <LockClosedIcon className="w-10 h-10 my-2" />
                <ArrowRightIcon className="w-16 h-16" />
            </div>
        )
    }
    return <div className="flex items-center justify-center text-slate-700 h-full border-l-2 border-r-2 border-slate-800"><div className="border-t-2 border-slate-700 border-dashed w-full"></div></div>;
  }

  return (
    <div className="min-h-screen p-4 sm:p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        <header className="text-center mb-10">
          <h1 className="text-4xl font-extrabold text-white">
            Secure Digital{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
              Contract Exchange
            </span>
          </h1>
          <p className="text-cyan-400/80 mt-2">A Simulation for Hackit & Run LLP</p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr] gap-6 items-start">
            <PartyCard party={Party.SellerSolicitor} keys={keys[Party.SellerSolicitor]} isCurrentRecipient={currentPackage?.recipient === Party.SellerSolicitor && step === 5} hasVerified={false} finalContract={finalContract} />
            {renderArrow(Party.SellerSolicitor, Party.HR)}
            <PartyCard party={Party.HR} keys={keys[Party.HR]} isCurrentRecipient={currentPackage?.recipient === Party.HR} hasVerified={verifications.seller || verifications.buyer} />
            {renderArrow(Party.HR, Party.Buyer)}
            <PartyCard party={Party.Buyer} keys={keys[Party.Buyer]} isCurrentRecipient={currentPackage?.recipient === Party.Buyer} hasVerified={false} />
        </div>
        
        <div className="mt-10 text-center">
             <button
                onClick={handleButtonClick}
                disabled={step === 5 || (step > 0 && Object.keys(keys).length === 0)}
                className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed text-white font-bold py-3 px-8 rounded-lg shadow-lg shadow-cyan-500/20 disabled:shadow-none transition-all duration-300 transform hover:scale-105"
            >
                {getButtonText()}
            </button>
        </div>

        <div className="mt-10 max-w-4xl mx-auto">
          <div className="border border-slate-700 rounded-lg bg-slate-800/30">
            <button
              onClick={() => setIsExplanationOpen(!isExplanationOpen)}
              className="w-full flex justify-between items-center p-4 bg-slate-800/50 hover:bg-slate-700/50 rounded-t-lg transition-colors"
              aria-expanded={isExplanationOpen}
              aria-controls="explanation-panel"
            >
              <h3 className="text-lg font-semibold text-slate-200">Cryptographic Protocol Explained</h3>
              <ChevronDownIcon className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${isExplanationOpen ? 'rotate-180' : ''}`} />
            </button>
            {isExplanationOpen && (
              <div id="explanation-panel" className="p-6 text-slate-300 space-y-6 text-sm md:text-base border-t border-slate-700 rounded-b-lg">
                <p>This simulation uses a combination of industry-standard cryptographic techniques to ensure confidentiality, integrity, and authenticity, as required for a legally enforceable digital contract exchange.</p>
                <div className="flex items-start gap-4">
                  <LockClosedIcon className="w-8 h-8 text-cyan-400 shrink-0 mt-1" />
                  <div>
                    <h4 className="font-bold text-cyan-400">1. Symmetric Encryption: AES-256-GCM</h4>
                    <p className="mt-1 text-slate-400"><strong className="text-slate-100">Purpose:</strong> To encrypt the main contract document.</p>
                    <p className="mt-1 text-slate-400"><strong className="text-slate-100">Justification:</strong> AES is extremely fast and secure for encrypting large amounts of data. The GCM (Galois/Counter Mode) mode is critical as it provides Authenticated Encryption, which means it ensures both <strong className="text-white">confidentiality</strong> (no one can read it) and <strong className="text-white">integrity</strong> (any tampering is detected).</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <KeyIcon className="w-8 h-8 text-cyan-400 shrink-0 mt-1" />
                  <div>
                    <h4 className="font-bold text-cyan-400">2. Asymmetric Encryption & Key Wrapping: RSA-2048 with OAEP</h4>
                    <p className="mt-1 text-slate-400"><strong className="text-slate-100">Purpose:</strong> To securely send the secret AES key from the sender to the recipient.</p>
                    <p className="mt-1 text-slate-400"><strong className="text-slate-100">Justification:</strong> Asymmetric (public-key) cryptography is used for key exchange. The sender encrypts (or "wraps") the one-time AES key using the recipient's public key. Only the recipient, with their corresponding private key, can decrypt ("unwrap") it. This solves the problem of how to share a secret key over an insecure channel. RSA-OAEP is a secure padding scheme that prevents common attacks on RSA.</p>
                  </div>
                </div>
                 <div className="flex items-start gap-4">
                  <SignatureIcon className="w-8 h-8 text-cyan-400 shrink-0 mt-1" />
                  <div>
                    <h4 className="font-bold text-cyan-400">3. Digital Signatures: RSA-PSS with SHA-256</h4>
                    <p className="mt-1 text-slate-400"><strong className="text-slate-100">Purpose:</strong> To prove who sent the contract and that it hasn't been changed.</p>
                    <p className="mt-1 text-slate-400"><strong className="text-slate-100">Justification:</strong> A digital signature provides <strong className="text-white">authenticity</strong> (verifies the sender's identity) and <strong className="text-white">integrity</strong> (ensures the data is unaltered). First, a SHA-256 hash (a unique fingerprint) of the contract is created. Then, this hash is encrypted with the sender's private key. Anyone with the sender's public key can decrypt the hash and compare it to their own hash of the received document. A match proves the signature is valid. RSA-PSS is the modern, provably secure standard for signatures.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <LogPanel logs={logs} />
      </div>
    </div>
  );
};

export default App;
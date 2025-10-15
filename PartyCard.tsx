import React from 'react';
import { Party, KeyPair } from '../types';
import { CheckCircleIcon, UserGroupIcon, BuildingOfficeIcon, UserIcon } from './Icons';

interface PartyCardProps {
  party: Party;
  keys?: KeyPair;
  isCurrentRecipient: boolean;
  hasVerified: boolean;
  finalContract?: string;
}

const getPartyIcon = (party: Party) => {
    switch (party) {
        case Party.SellerSolicitor:
            return <UserGroupIcon className="w-8 h-8 text-cyan-400" />;
        case Party.HR:
            return <BuildingOfficeIcon className="w-8 h-8 text-cyan-400" />;
        case Party.Buyer:
            return <UserIcon className="w-8 h-8 text-cyan-400" />;
        default:
            return null;
    }
};

const PartyCard: React.FC<PartyCardProps> = ({ party, keys, isCurrentRecipient, hasVerified, finalContract }) => {
  const cardClasses = `bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-5 shadow-lg transition-all duration-300 relative overflow-hidden
    before:absolute before:top-0 before:left-0 before:w-full before:h-px before:bg-gradient-to-r before:from-transparent before:via-slate-500 before:to-transparent
    ${isCurrentRecipient ? 'border-sky-500 shadow-sky-500/20 shadow-2xl' : ''}`;

  return (
    <div className={cardClasses}>
      <div className="flex items-center gap-4 mb-4">
        <div className="bg-slate-700/50 p-3 rounded-full">
          {getPartyIcon(party)}
        </div>
        <h3 className="text-xl font-bold text-slate-100">{party}</h3>
      </div>
      <div className="space-y-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Keys Generated:</span>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${keys ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className={`font-mono text-xs ${keys ? 'text-green-400' : 'text-red-400'}`}>
                {keys ? "Yes" : "No"}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between">
            <span className="text-slate-400">Contract Status:</span>
            <span className={`font-semibold text-xs py-1 px-2 rounded-full ${isCurrentRecipient ? 'bg-sky-500/20 text-sky-400' : 'bg-slate-700/50 text-slate-400'}`}>
                {isCurrentRecipient ? "Pending" : "Idle"}
            </span>
        </div>
        {hasVerified && (
           <div className="flex items-center gap-2 text-green-400 pt-2">
             <CheckCircleIcon className="w-5 h-5" />
             <span className="font-semibold">Signature Verified</span>
           </div>
        )}
        {finalContract && (
            <div className="mt-4 pt-4 border-t border-slate-700">
                <h4 className="font-semibold text-slate-300 mb-2">Final Verified Contract:</h4>
                <pre className="text-xs bg-slate-900/70 p-3 rounded-md whitespace-pre-wrap font-mono ring-1 ring-slate-800">{finalContract}</pre>
            </div>
        )}
      </div>
    </div>
  );
};

export default PartyCard;
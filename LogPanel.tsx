import React, { useRef, useEffect } from 'react';
import { LogEntry } from '../types';
import { CheckCircleIcon, InformationCircleIcon, ExclamationTriangleIcon, BoltIcon } from './Icons';

interface LogPanelProps {
  logs: LogEntry[];
}

const getStatusStyles = (status: LogEntry['status']) => {
  switch (status) {
    case 'success': return { color: 'text-green-400', Icon: CheckCircleIcon };
    case 'error': return { color: 'text-red-400', Icon: ExclamationTriangleIcon };
    case 'action': return { color: 'text-yellow-400', Icon: BoltIcon };
    default: return { color: 'text-slate-400', Icon: InformationCircleIcon };
  }
};

const LogPanel: React.FC<LogPanelProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="bg-slate-800/30 backdrop-blur-sm border border-slate-700 rounded-lg shadow-lg mt-8">
      <div className="p-4 border-b border-slate-700">
        <h3 className="text-lg font-semibold text-slate-200">Simulation Log</h3>
      </div>
      <div ref={scrollRef} className="h-64 overflow-y-auto p-4 font-mono text-xs space-y-2">
        {logs.map(log => {
          const { color, Icon } = getStatusStyles(log.status);
          return (
            <div key={log.id} className="flex items-start">
              <Icon className={`w-3.5 h-3.5 mr-3 mt-0.5 shrink-0 ${color}`} />
              <span className="text-slate-500 mr-3">{log.timestamp}</span>
              <span className={`font-bold w-36 shrink-0 ${color}`}>[{log.party}]</span>
              <p className={`flex-1 ${color}`}>{log.message}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LogPanel;
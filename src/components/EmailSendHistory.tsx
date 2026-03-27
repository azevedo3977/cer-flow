import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { CheckCircle, XCircle, Clock, Mail, ChevronDown, ChevronUp } from 'lucide-react';

interface EmailLogEntry {
  id: string;
  document_type: string;
  document_id: string;
  destinataire_email: string;
  statut: string;
  erreur: string | null;
  created_at: string;
  cci_email: string | null;
}

interface EmailSendHistoryProps {
  documentId: string;
  refreshKey?: number;
}

const STATUS_CONFIG: Record<string, { icon: typeof CheckCircle; label: string; color: string; bg: string }> = {
  envoye: { icon: CheckCircle, label: 'Envoye', color: 'text-green-700', bg: 'bg-green-50 border-green-200' },
  echec: { icon: XCircle, label: 'Echec', color: 'text-red-700', bg: 'bg-red-50 border-red-200' },
  en_cours: { icon: Clock, label: 'En cours', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
};

export function EmailSendHistory({ documentId, refreshKey }: EmailSendHistoryProps) {
  const [logs, setLogs] = useState<EmailLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    loadLogs();
  }, [documentId, refreshKey]);

  const loadLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('emails_log')
        .select('id, document_type, document_id, destinataire_email, statut, erreur, created_at, cci_email')
        .eq('document_id', documentId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLogs((data || []) as EmailLogEntry[]);
    } catch (err) {
      console.error('Erreur chargement historique emails:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return null;
  if (logs.length === 0) return null;

  const latest = logs[0];
  const latestConfig = STATUS_CONFIG[latest.statut] || STATUS_CONFIG.en_cours;
  const LatestIcon = latestConfig.icon;

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('fr-CH', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="w-full">
      <button
        onClick={() => setExpanded(!expanded)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${latestConfig.bg}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Mail className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
          <LatestIcon className={`w-3.5 h-3.5 flex-shrink-0 ${latestConfig.color}`} />
          <span className={`font-medium ${latestConfig.color}`}>{latestConfig.label}</span>
          <span className="text-gray-500 truncate">
            {formatDate(latest.created_at)} - {latest.destinataire_email}
          </span>
          {logs.length > 1 && (
            <span className="text-xs text-gray-400 flex-shrink-0">
              (+{logs.length - 1} autre{logs.length > 2 ? 's' : ''})
            </span>
          )}
        </div>
        {logs.length > 1 && (
          expanded
            ? <ChevronUp className="w-4 h-4 text-gray-400 flex-shrink-0" />
            : <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
        )}
      </button>

      {expanded && logs.length > 1 && (
        <div className="mt-1 space-y-1">
          {logs.slice(1).map((log) => {
            const config = STATUS_CONFIG[log.statut] || STATUS_CONFIG.en_cours;
            const Icon = config.icon;
            return (
              <div
                key={log.id}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${config.bg}`}
              >
                <Icon className={`w-3 h-3 flex-shrink-0 ${config.color}`} />
                <span className={`font-medium ${config.color}`}>{config.label}</span>
                <span className="text-gray-500 truncate">
                  {formatDate(log.created_at)} - {log.destinataire_email}
                </span>
                {log.erreur && (
                  <span className="text-red-600 truncate" title={log.erreur}>
                    ({log.erreur})
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {latest.erreur && (
        <p className="text-xs text-red-600 mt-1 px-3">{latest.erreur}</p>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning';
  message: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onRemove: (id: string) => void;
}

const TOAST_DURATION = 5000;

const config = {
  success: {
    icon: CheckCircle,
    bg: 'bg-green-50 border-green-300',
    text: 'text-green-800',
    iconColor: 'text-green-600',
  },
  error: {
    icon: XCircle,
    bg: 'bg-red-50 border-red-300',
    text: 'text-red-800',
    iconColor: 'text-red-600',
  },
  warning: {
    icon: AlertTriangle,
    bg: 'bg-orange-50 border-orange-300',
    text: 'text-orange-800',
    iconColor: 'text-orange-600',
  },
};

function ToastItem({ toast, onRemove }: { toast: ToastMessage; onRemove: () => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onRemove, 300);
    }, TOAST_DURATION);
    return () => clearTimeout(timer);
  }, []);

  const { icon: Icon, bg, text, iconColor } = config[toast.type];

  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg transition-all duration-300 ${bg} ${
        visible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
      }`}
    >
      <Icon className={`w-5 h-5 shrink-0 ${iconColor}`} />
      <p className={`text-sm font-medium flex-1 ${text}`}>{toast.message}</p>
      <button onClick={() => { setVisible(false); setTimeout(onRemove, 300); }} className={`shrink-0 ${text} hover:opacity-70`}>
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, onRemove }: ToastProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemove={() => onRemove(toast.id)} />
      ))}
    </div>
  );
}

let toastIdCounter = 0;

export function createToast(type: ToastMessage['type'], message: string): ToastMessage {
  return { id: `toast-${++toastIdCounter}`, type, message };
}

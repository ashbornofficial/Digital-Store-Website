import React, { useEffect, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage } from '../types';

interface LiveChatWidgetProps {
  storeName: string;
  defaultEmail?: string;
  defaultName?: string;
}

export const LiveChatWidget: React.FC<LiveChatWidgetProps> = ({
  storeName,
  defaultEmail = '',
  defaultName = '',
}) => {
  const [open, setOpen] = useState(false);
  const [customerName, setCustomerName] = useState(defaultName);
  const [customerEmail, setCustomerEmail] = useState(defaultEmail);
  const [threadId, setThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (defaultEmail && !customerEmail) setCustomerEmail(defaultEmail);
    if (defaultName && !customerName) setCustomerName(defaultName);
  }, [defaultEmail, defaultName, customerEmail, customerName]);

  useEffect(() => {
    if (!open || !threadId || !customerEmail) return;
    const timer = window.setInterval(() => {
      fetch(`/api/chat/thread/${threadId}?email=${encodeURIComponent(customerEmail)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.messages) setMessages(data.messages);
        })
        .catch(() => undefined);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [open, threadId, customerEmail]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!customerEmail.includes('@') || !draft.trim()) {
      setError('Enter your email and a message.');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/chat/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail,
          customerName: customerName.trim() || 'Guest Customer',
          message: draft.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not send message.');
        return;
      }
      setThreadId(data.threadId);
      setMessages(data.messages || []);
      setDraft('');
    } catch {
      setError('Connection failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div
          role="dialog"
          aria-label="Live support chat"
          className="w-[340px] sm:w-[370px] rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] shadow-2xl overflow-hidden flex flex-col"
        >
          <div className="px-4 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E2433] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">{storeName} Support</h2>
              <p className="text-xs text-slate-500">Replies sync directly with our order desk</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close support chat"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1B2130]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 max-h-72 overflow-y-auto space-y-3 bg-[#F8FAFC] dark:bg-[#090B10]">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Ask about instant license keys, manual provisioning times, crypto confirmations, or bulk orders.
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.senderType === 'customer' ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[11px] text-slate-500 mb-1">{m.senderName}</span>
                  <div
                    className={`px-3 py-2 rounded-lg text-xs max-w-[85%] leading-relaxed ${
                      m.senderType === 'customer'
                        ? 'bg-[#4F6EF7] text-white'
                        : 'bg-white dark:bg-[#151A26] border border-[#E2E8F0] dark:border-[#1E2433]'
                    }`}
                  >
                    {m.body}
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSend} className="p-3.5 border-t border-[#E2E8F0] dark:border-[#1E2433] space-y-2.5">
            {error && <p className="text-xs text-red-500">{error}</p>}
            {!threadId && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Your name"
                  placeholder="Your name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="px-2.5 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                />
                <input
                  aria-label="Your email"
                  type="email"
                  required
                  placeholder="Email address"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="px-2.5 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                />
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                aria-label="Support message"
                placeholder="Write a message..."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
              />
              <button
                type="submit"
                disabled={sending}
                aria-label="Send support message"
                className="p-2 rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open live support chat"
          className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white text-sm font-medium shadow-lg transition-transform hover:-translate-y-0.5"
        >
          <MessageSquare className="w-4 h-4" />
          <span className="whitespace-nowrap">Live Support</span>
        </button>
      )}
    </div>
  );
};

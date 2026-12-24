'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  X,
  Send,
  Sparkles,
  Plus,
  Check,
  MapPin,
  ArrowRight,
  RotateCcw,
  MessageCircle
} from 'lucide-react';
import { apiRequest } from '../api';
import { Product } from '../types';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useNavigate } from './NavigationAdapter';

interface ChatAction {
  label: string;
  href: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  products?: Product[];
  suggestions?: string[];
  actions?: ChatAction[];
  timestamp: string;
}

interface ChatbotApiResponse {
  reply: string;
  intent: string;
  products: Product[];
  suggestions: string[];
  actions: ChatAction[];
}

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80';

const INITIAL_SUGGESTIONS = [
  'Recommend produce for me',
  'Show cheapest fresh produce',
  'Any live farms right now?',
  'Track my order',
  'How does Paystack escrow work?',
];

function renderFormattedText(text: string): React.ReactNode {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={partIdx} className="font-bold text-slate-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={partIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < text.split('\n').length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const AgroChatbot: React.FC = () => {
  const { user } = useAuth();
  const { addToCart, canPurchase } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [addedIds, setAddedIds] = useState<Record<number, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const buildWelcomeMessage = (): ChatMessage => ({
    id: 'welcome',
    sender: 'bot',
    text: user
      ? `Hi **${user.full_name.split(' ')[0]}**! I'm **AgroBot**, your AgroConnect shopping & farm assistant. Ask me to find produce by budget or region, check live farm streams, or track your orders.`
      : `Akwaaba! I'm **AgroBot**, your AgroConnect assistant. Ask me to find fresh produce across Ghana's 16 regions, check live farm broadcasts, or explain Paystack escrow.`,
    suggestions: INITIAL_SUGGESTIONS,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([buildWelcomeMessage()]);
    }
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, messages, isLoading]);

  // Esc key to close panel
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const data = await apiRequest<ChatbotApiResponse>('/chatbot/ask', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed }),
      });

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'bot',
        text: data.reply,
        products: data.products || [],
        suggestions: data.suggestions || [],
        actions: data.actions || [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      const fallbackMsg: ChatMessage = {
        id: `bot-err-${Date.now()}`,
        sender: 'bot',
        text: "I'm having trouble reaching the AgroConnect server right now. Please make sure the backend is running, or tap a quick page below.",
        suggestions: ['Show cheapest fresh produce', 'How does Paystack escrow work?'],
        actions: [
          { label: 'Watch Live Farms', href: '/live' },
          { label: 'Open Orders', href: '/orders' },
        ],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  // Listen to global custom events from Home Page shortcuts
  useEffect(() => {
    const handleOpenEvent = (e: Event) => {
      const custom = e as CustomEvent<{ prompt?: string }>;
      setIsOpen(true);
      if (custom.detail?.prompt) {
        sendMessage(custom.detail.prompt);
      }
    };
    window.addEventListener('agroconnect:open-chatbot', handleOpenEvent);
    return () => window.removeEventListener('agroconnect:open-chatbot', handleOpenEvent);
  }, [isLoading]);

  const handleQuickAdd = async (product: Product) => {
    if (!canPurchase) {
      toast.info('Only Buyer and Admin accounts can purchase products.');
      return;
    }
    try {
      await addToCart(product.id, 1);
      setAddedIds((prev) => ({ ...prev, [product.id]: true }));
      toast.success(`Added 1 ${product.unit} of ${product.name} to cart!`);
      setTimeout(() => {
        setAddedIds((prev) => ({ ...prev, [product.id]: false }));
      }, 1600);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Please sign in to add items to your cart';
      toast.error(msg);
    }
  };

  const handleActionNavigate = (href: string) => {
    setIsOpen(false);
    navigate(href);
  };

  const handleResetChat = () => {
    setMessages([buildWelcomeMessage()]);
  };

  return (
    <>
      {/* ── FLOATING AGROBOT TRIGGER BUTTON ───────────────────────────── */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open AgroBot AI Assistant"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 group flex items-center gap-2.5 bg-gradient-to-br from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white px-4 py-3 rounded-full shadow-xl shadow-emerald-900/25 border border-emerald-400/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
        >
          <span className="relative flex items-center justify-center">
            <Bot className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-300 animate-ping" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-300" />
          </span>
          <span className="text-xs font-extrabold tracking-tight">Ask AgroBot</span>
        </button>
      )}

      {/* ── CHATBOT PANEL (Mobile Bottom Sheet / Desktop Docked Card) ──── */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-end justify-center md:justify-end pointer-events-none">
          {/* Mobile backdrop for tap-to-dismiss */}
          <div
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs md:bg-transparent md:backdrop-blur-none pointer-events-auto md:pointer-events-none"
          />

          <section
            aria-label="AgroBot AI Assistant"
            className="pointer-events-auto relative w-full md:w-[410px] md:mr-6 md:mb-6 h-[84dvh] md:h-[600px] max-h-[88dvh] bg-white rounded-t-3xl md:rounded-3xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden animate-sheet-up"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white px-4 pt-2.5 pb-3.5 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5 md:hidden" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center relative">
                    <Bot className="w-5 h-5 text-emerald-300" />
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-emerald-950" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold flex items-center gap-1.5">
                      <span>AgroBot</span>
                      <span className="text-[10px] font-bold bg-emerald-500/25 text-emerald-200 px-2 py-0.5 rounded-full border border-emerald-400/30 inline-flex items-center gap-0.5">
                        <Sparkles className="w-2.5 h-2.5" /> AI
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-200/80">
                      Instant produce finder &amp; order help
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleResetChat}
                    title="New conversation"
                    aria-label="Reset chat"
                    className="p-2 rounded-xl text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    title="Close AgroBot"
                    aria-label="Close AgroBot"
                    className="p-2 rounded-xl text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Messages Feed */}
            <div
              className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70"
              style={{ overscrollBehavior: 'contain' }}
            >
              {messages.map((msg, idx) => {
                const isUser = msg.sender === 'user';
                const isLatestBot = !isUser && idx === messages.length - 1;

                return (
                  <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed shadow-xs ${
                        isUser
                          ? 'bg-emerald-600 text-white rounded-br-sm font-medium'
                          : 'bg-white text-slate-700 border border-slate-200/80 rounded-bl-sm'
                      }`}
                    >
                      {isUser ? msg.text : renderFormattedText(msg.text)}
                    </div>

                    {/* Interactive Product Cards inside Bot Reply */}
                    {!isUser && msg.products && msg.products.length > 0 && (
                      <div className="w-full mt-2.5 space-y-2">
                        {msg.products.map((prod) => {
                          const img = prod.images ? prod.images.split(',')[0].trim() : FALLBACK_IMAGE;
                          const isAdded = !!addedIds[prod.id];
                          return (
                            <div
                              key={prod.id}
                              className="flex items-center gap-2.5 bg-white p-2 rounded-2xl border border-slate-200/80 shadow-xs"
                            >
                              <img
                                src={img}
                                alt={prod.name}
                                className="w-12 h-12 rounded-xl object-cover bg-slate-100 shrink-0"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = FALLBACK_IMAGE;
                                }}
                              />
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">{prod.name}</div>
                                <div className="text-[10px] text-slate-500 flex items-center gap-1 truncate">
                                  <MapPin className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                                  {prod.location}
                                </div>
                                <div className="text-xs font-extrabold text-emerald-700 mt-0.5">
                                  GH₵ {prod.price_ghs.toFixed(2)}{' '}
                                  <span className="font-normal text-[10px] text-slate-400">/{prod.unit}</span>
                                </div>
                              </div>
                              {canPurchase ? (
                                <button
                                  type="button"
                                  onClick={() => handleQuickAdd(prod)}
                                  aria-label={`Add ${prod.name} to cart`}
                                  className={`px-2.5 py-2 rounded-xl text-[11px] font-bold flex items-center gap-1 shrink-0 transition-all cursor-pointer active:scale-95 ${
                                    isAdded
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200'
                                  }`}
                                >
                                  {isAdded ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                                  <span>{isAdded ? 'Added' : 'Add'}</span>
                                </button>
                              ) : (
                                <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-semibold shrink-0">
                                  View only
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Action Links */}
                    {!isUser && msg.actions && msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {msg.actions.map((act) => (
                          <button
                            key={act.href + act.label}
                            type="button"
                            onClick={() => handleActionNavigate(act.href)}
                            className="inline-flex items-center gap-1 bg-slate-900 hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-full transition-colors cursor-pointer"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Quick Suggestion Chips on latest bot message */}
                    {isLatestBot && msg.suggestions && msg.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {msg.suggestions.map((sug) => (
                          <button
                            key={sug}
                            type="button"
                            onClick={() => sendMessage(sug)}
                            className="text-[11px] font-semibold bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200/80 px-2.5 py-1.5 rounded-full transition-colors cursor-pointer active:scale-95"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}

                    <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.timestamp}</span>
                  </div>
                );
              })}

              {/* Typing Indicator */}
              {isLoading && (
                <div className="flex items-start">
                  <div className="bg-white border border-slate-200/80 rounded-2xl rounded-bl-sm px-4 py-3 shadow-xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-bounce" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="p-3 bg-white border-t border-slate-200/80 flex items-center gap-2 pb-safe shrink-0"
            >
              <div className="flex-1 relative flex items-center bg-slate-100 focus-within:bg-white rounded-2xl border border-slate-200/70 focus-within:border-emerald-500 transition-all">
                <MessageCircle className="w-4 h-4 ml-3 text-slate-400 shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about produce, prices, or orders..."
                  disabled={isLoading}
                  className="w-full bg-transparent px-2.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                aria-label="Send message"
                className="w-10 h-10 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 text-white disabled:text-slate-400 flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
};

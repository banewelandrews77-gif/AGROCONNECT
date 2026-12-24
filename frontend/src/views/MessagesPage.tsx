'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  MessageSquare,
  Send,
  Lock,
  Plus,
  RefreshCw,
  Mail,
  Inbox,
  SendHorizonal,
  Sparkles,
  CheckCircle2,
  Reply,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { Conversation, Message, Farmer, EmailMessageItem } from '../types';

export const MessagesPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();

  const [channelMode, setChannelMode] = useState<'chat' | 'email'>('chat');

  // Direct Farm Chat state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [selectedFarmerId, setSelectedFarmerId] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Email Inbox & Compose state
  const [emails, setEmails] = useState<EmailMessageItem[]>([]);
  const [emailBoxFilter, setEmailBoxFilter] = useState<'all' | 'inbox' | 'sent' | 'system'>('all');
  const [activeEmail, setActiveEmail] = useState<EmailMessageItem | null>(null);
  const [isLoadingEmails, setIsLoadingEmails] = useState(false);
  const [isSyncingEmails, setIsSyncingEmails] = useState(false);
  const [showComposeModal, setShowComposeModal] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [composeForm, setComposeForm] = useState({
    recipient_email: '',
    subject: '',
    body: ''
  });

  // Load available farmers for chat quick-start
  useEffect(() => {
    apiRequest<Farmer[]>('/farmers')
      .then((data) => {
        setFarmers(data);
        if (data.length > 0 && !selectedFarmerId) {
          setSelectedFarmerId(data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const fetchConversations = async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await apiRequest<Conversation[]>('/conversations');
      setConversations(data);
      if (data.length > 0 && !activeConv) {
        setActiveConv(data[0]);
      }
    } catch (err: any) {
      if (!err?.message?.includes('authenticated')) {
        console.error('Error fetching conversations:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchEmails = async (box: 'all' | 'inbox' | 'sent' | 'system' = emailBoxFilter) => {
    if (!user) return;
    setIsLoadingEmails(true);
    try {
      const data = await apiRequest<EmailMessageItem[]>(`/emails/inbox?box=${box}`);
      setEmails(Array.isArray(data) ? data : []);
      if (data.length > 0 && !activeEmail) {
        setActiveEmail(data[0]);
      }
    } catch (err: any) {
      if (!err?.message?.includes('authenticated')) {
        console.error('Error fetching email inbox:', err);
      }
    } finally {
      setIsLoadingEmails(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchConversations();
      fetchEmails(emailBoxFilter);
    } else {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchEmails(emailBoxFilter);
    }
  }, [emailBoxFilter]);

  useEffect(() => {
    if (!activeConv || !user) return;
    apiRequest<Message[]>(`/conversations/${activeConv.id}/messages`)
      .then((data) => setMessages(data))
      .catch((err) => console.error(err));
  }, [activeConv?.id, user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleStartChatWithFarmer = async (farmerId: number) => {
    try {
      const conv = await apiRequest<Conversation>('/conversations', {
        method: 'POST',
        body: JSON.stringify({ farmer_id: farmerId })
      });
      if (!conversations.some((c) => c.id === conv.id)) {
        setConversations((prev) => [conv, ...prev]);
      }
      setActiveConv(conv);
    } catch (err: any) {
      toast.error(err.message || 'Could not start conversation');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (!user) {
      toast.error('Please sign in first.');
      return;
    }

    const currentText = text;
    setText('');
    setIsSending(true);
    try {
      let conv = activeConv;
      if (!conv) {
        const targetFarmerId = selectedFarmerId || (farmers.length > 0 ? farmers[0].id : null);
        if (!targetFarmerId) {
          toast.error('No farmers available to message yet.');
          setText(currentText);
          return;
        }
        conv = await apiRequest<Conversation>('/conversations', {
          method: 'POST',
          body: JSON.stringify({ farmer_id: targetFarmerId })
        });
        setConversations((prev) => [conv!, ...prev]);
        setActiveConv(conv);
      }

      const newMsg = await apiRequest<Message>(`/conversations/${conv.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text: currentText })
      });
      setMessages((prev) => [...prev, newMsg]);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv!.id ? { ...c, last_message: newMsg, updated_at: new Date().toISOString() } : c
        )
      );
    } catch (err: any) {
      toast.error(err.message || 'Failed to send message');
      setText(currentText);
    } finally {
      setIsSending(false);
    }
  };

  const handleOpenEmail = async (emailItem: EmailMessageItem) => {
    setActiveEmail(emailItem);
    if (!emailItem.is_read && emailItem.recipient_user_id === user?.id) {
      try {
        const updated = await apiRequest<EmailMessageItem>(`/emails/${emailItem.id}/read`, {
          method: 'PUT'
        });
        setEmails((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
        setActiveEmail(updated);
      } catch {
        // Ignore read update errors silently
      }
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeForm.recipient_email.trim() || !composeForm.subject.trim() || !composeForm.body.trim()) {
      toast.error('Please fill in recipient email, subject, and message.');
      return;
    }
    setIsSendingEmail(true);
    try {
      const sent = await apiRequest<EmailMessageItem>('/emails/send', {
        method: 'POST',
        body: JSON.stringify({
          recipient_email: composeForm.recipient_email.trim(),
          subject: composeForm.subject.trim(),
          body: composeForm.body.trim()
        })
      });
      setEmails((prev) => [sent, ...prev]);
      setActiveEmail(sent);
      setComposeForm({ recipient_email: '', subject: '', body: '' });
      setShowComposeModal(false);
      toast.success(`Email sent to ${sent.recipient_email}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to send email');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleSyncEmailInbox = async () => {
    setIsSyncingEmails(true);
    try {
      const res = await apiRequest<{ synced_count: number; message: string }>('/emails/sync', {
        method: 'POST'
      });
      toast.success(res.message || `Synced ${res.synced_count} incoming emails.`);
      fetchEmails(emailBoxFilter);
    } catch (err: any) {
      toast.error(err.message || 'Could not sync email inbox');
    } finally {
      setIsSyncingEmails(false);
    }
  };

  const handleReplyToEmail = (emailItem: EmailMessageItem) => {
    const replyTarget =
      emailItem.sender_email === user?.email ? emailItem.recipient_email : emailItem.sender_email;
    const cleanSubject = emailItem.subject.startsWith('Re:')
      ? emailItem.subject
      : `Re: ${emailItem.subject}`;
    setComposeForm({
      recipient_email: replyTarget,
      subject: cleanSubject,
      body: `\n\n--- On ${emailItem.created_at ? new Date(emailItem.created_at).toLocaleString() : ''}, ${emailItem.sender_email} wrote ---\n${emailItem.body_text}`
    });
    setShowComposeModal(true);
  };

  const unreadEmailCount = emails.filter(
    (e) => !e.is_read && e.recipient_user_id === user?.id
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 pt-6 pb-28 md:pb-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              AgroConnect Communications Hub
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Messages & Email Inbox
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Chat directly with verified Ghanaian farmers or send and receive official emails across the platform.
            </p>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="inline-flex p-1 bg-slate-100 rounded-2xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setChannelMode('chat')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    channelMode === 'chat'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Direct Chat
                </button>
                <button
                  type="button"
                  onClick={() => setChannelMode('email')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    channelMode === 'email'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email Inbox
                  {unreadEmailCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                      {unreadEmailCount}
                    </span>
                  )}
                </button>
              </div>

              <div className="hidden sm:block text-right pl-2 border-l border-slate-200">
                <span className="text-[11px] text-slate-400 block font-medium">Signed in as</span>
                <span className="text-xs font-bold text-slate-800">
                  {user.full_name} <span className="text-emerald-600 font-semibold">({user.role})</span>
                </span>
              </div>
            </div>
          )}
        </div>

        {!user ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-8 sm:p-12 text-center max-w-lg mx-auto space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Sign in to Access Messages & Email</h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Direct farm chat and your integrated AgroConnect email inbox are available once you sign into your verified account.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
              <Link
                href="/login"
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors inline-flex items-center justify-center"
              >
                Sign In to Continue
              </Link>
              <Link
                href="/register"
                className="px-6 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors inline-flex items-center justify-center"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : channelMode === 'chat' ? (
          /* ── DIRECT FARM CHAT ─────────────────────────────────── */
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[540px] max-h-[750px]">
            {/* Conversation list */}
            <div className="border-r border-slate-100 p-4 space-y-3 overflow-y-auto max-h-[540px] md:max-h-[750px]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Chats ({conversations.length})
                </h3>
                {farmers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveConv(null)}
                    className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> New Chat
                  </button>
                )}
              </div>

              {isLoading ? (
                <div className="text-xs text-slate-400 py-6 text-center">Loading chats...</div>
              ) : conversations.length === 0 ? (
                <div className="space-y-3 pt-2">
                  <div className="text-xs font-semibold text-slate-700">Verified Farmers in Ghana:</div>
                  <p className="text-[11px] text-slate-400">
                    Click any farm below to start a direct message thread:
                  </p>
                  {farmers.length === 0 ? (
                    <div className="text-xs text-slate-400 py-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      No farmers registered yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {farmers.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleStartChatWithFarmer(f.id)}
                          className="w-full text-left p-3 rounded-2xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 transition-all flex items-center justify-between group cursor-pointer"
                        >
                          <div>
                            <div className="text-xs font-bold text-slate-800 group-hover:text-emerald-700">
                              {f.farm_name}
                            </div>
                            <div className="text-[10px] text-slate-400">{f.location}</div>
                          </div>
                          <MessageSquare className="w-4 h-4 text-slate-300 group-hover:text-emerald-600" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {conversations.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => setActiveConv(c)}
                      className={`p-3.5 rounded-2xl cursor-pointer transition-all ${
                        activeConv?.id === c.id
                          ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 shadow-xs'
                          : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-bold text-xs text-slate-900 truncate">
                          {user?.role === 'farmer' ? c.buyer_name || 'Buyer' : c.farmer_name || 'Farmer'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(c.updated_at || c.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {c.last_message?.text || 'Conversation active'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chat Window */}
            <div className="md:col-span-2 flex flex-col justify-between h-full bg-slate-50/30">
              {activeConv ? (
                <>
                  <div className="p-4 border-b border-slate-100 bg-white flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs">
                      {(user?.role === 'farmer' ? activeConv.buyer_name || 'B' : activeConv.farmer_name || 'F')[0]}
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900">
                        {user?.role === 'farmer' ? activeConv.buyer_name : activeConv.farmer_name}
                      </h4>
                      <span className="text-[10px] text-emerald-600 font-medium">
                        Active Direct Channel + Email Copy Enabled
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 p-4 overflow-y-auto space-y-3 min-h-[340px] max-h-[500px]">
                    {messages.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-400">
                        No messages exchanged yet. Send the first message below!
                      </div>
                    ) : (
                      messages.map((m) => {
                        const isMe = m.sender_id === user?.id;
                        return (
                          <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className={`max-w-xs sm:max-w-md px-4 py-2.5 rounded-2xl text-xs ${
                                isMe
                                  ? 'bg-emerald-600 text-white rounded-br-xs shadow-xs'
                                  : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs shadow-xs'
                              }`}
                            >
                              {!isMe && (
                                <div className="text-[10px] font-bold text-emerald-700 mb-0.5">
                                  {m.sender_name}
                                </div>
                              )}
                              <p>{m.text}</p>
                              <div
                                className={`text-[9px] mt-1 text-right ${
                                  isMe ? 'text-emerald-200' : 'text-slate-400'
                                }`}
                              >
                                {new Date(m.created_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-100 flex gap-2">
                    <input
                      type="text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={`Type a message to ${
                        user?.role === 'farmer' ? activeConv.buyer_name || 'buyer' : activeConv.farmer_name || 'farmer'
                      }...`}
                      className="flex-1 px-4 py-2.5 bg-slate-50 rounded-xl text-xs border border-slate-200 focus:outline-emerald-600 text-slate-800"
                    />
                    <button
                      type="submit"
                      disabled={isSending || !text.trim()}
                      className="p-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex flex-col justify-between h-full">
                  <div className="p-6 flex flex-col items-center justify-center flex-1 text-center max-w-md mx-auto space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                      <MessageSquare className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Start a Direct Message</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Select a farmer below, type your question, and send your message instantly.
                      </p>
                    </div>

                    {farmers.length > 0 && (
                      <div className="w-full text-left space-y-1">
                        <label className="text-[11px] font-semibold text-slate-600 block">
                          Recipient Farmer:
                        </label>
                        <select
                          value={selectedFarmerId || ''}
                          onChange={(e) => setSelectedFarmerId(Number(e.target.value))}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-emerald-600 text-slate-800"
                        >
                          {farmers.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.farm_name} • {f.location}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-100 flex gap-2">
                    <input
                      type="text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={`Type a message to ${
                        farmers.find((f) => f.id === selectedFarmerId)?.farm_name || 'farmer'
                      }...`}
                      className="flex-1 px-4 py-2.5 bg-slate-50 rounded-xl text-xs border border-slate-200 focus:outline-emerald-600 text-slate-800"
                    />
                    <button
                      type="submit"
                      disabled={isSending || !text.trim()}
                      className="p-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ── INTEGRATED EMAIL INBOX & COMPOSE ──────────────────── */
          <div className="space-y-4">
            {/* Email Toolbar */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {[
                  { key: 'all', label: 'All Mail', icon: Mail },
                  { key: 'inbox', label: 'Inbox', icon: Inbox },
                  { key: 'sent', label: 'Sent', icon: SendHorizonal },
                  { key: 'system', label: 'System Alerts', icon: Sparkles }
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setEmailBoxFilter(tab.key as any)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                        emailBoxFilter === tab.key
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSyncEmailInbox}
                  disabled={isSyncingEmails}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingEmails ? 'animate-spin' : ''}`} />
                  {isSyncingEmails ? 'Syncing...' : 'Sync Incoming'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setComposeForm({ recipient_email: '', subject: '', body: '' });
                    setShowComposeModal(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Compose Email
                </button>
              </div>
            </div>

            {/* Email Split View */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[500px]">
              {/* Email Thread List */}
              <div className="border-r border-slate-100 divide-y divide-slate-100 overflow-y-auto max-h-[600px]">
                {isLoadingEmails ? (
                  <div className="p-8 text-center text-xs text-slate-400">Loading emails...</div>
                ) : emails.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                      <Inbox className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-bold text-slate-700">No emails in this folder yet</p>
                    <p className="text-[11px] text-slate-400">
                      Click Compose Email to send a message or Sync Incoming to check IMAP replies.
                    </p>
                  </div>
                ) : (
                  emails.map((item) => {
                    const isUnread = !item.is_read && item.recipient_user_id === user?.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleOpenEmail(item)}
                        className={`w-full text-left p-4 transition-colors cursor-pointer ${
                          activeEmail?.id === item.id
                            ? 'bg-emerald-50/70'
                            : isUnread
                            ? 'bg-slate-50/90 hover:bg-slate-100/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isUnread && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />}
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {item.sender_email === user?.email
                                ? `To: ${item.recipient_name || item.recipient_email}`
                                : item.sender_name || item.sender_email}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {item.created_at
                              ? new Date(item.created_at).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric'
                                })
                              : ''}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 truncate">{item.subject}</div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.body_text}</p>
                        <div className="flex items-center gap-1.5 mt-2">
                          <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {item.category}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              item.status === 'SENT' || item.status === 'RECEIVED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Email Reader Pane */}
              <div className="md:col-span-2 flex flex-col bg-slate-50/30">
                {activeEmail ? (
                  <div className="flex flex-col h-full justify-between">
                    <div className="p-5 sm:p-6 space-y-5">
                      <div className="border-b border-slate-200/80 pb-4 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                            {activeEmail.subject}
                          </h2>
                          <button
                            type="button"
                            onClick={() => handleReplyToEmail(activeEmail)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <Reply className="w-3.5 h-3.5" />
                            Reply
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <div>
                            <span className="font-bold text-slate-800">
                              {activeEmail.sender_name || activeEmail.sender_email}
                            </span>{' '}
                            <span className="text-slate-400">&lt;{activeEmail.sender_email}&gt;</span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {activeEmail.created_at
                              ? new Date(activeEmail.created_at).toLocaleString()
                              : ''}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          To: <span className="font-medium text-slate-700">{activeEmail.recipient_email}</span>
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap shadow-2xs">
                        {activeEmail.body_text
                          .split(/(https?:\/\/[^\s)]+|\/live\?stream=\d+)/g)
                          .map((part, idx) =>
                            /^(https?:\/\/[^\s)]+|\/live\?stream=\d+)$/.test(part) ? (
                              <a
                                key={idx}
                                href={part}
                                className="inline-flex items-center gap-1 font-bold text-emerald-700 underline hover:text-emerald-800 break-all"
                              >
                                {part}
                              </a>
                            ) : (
                              <React.Fragment key={idx}>{part}</React.Fragment>
                            )
                          )}
                      </div>

                      {activeEmail.error_detail && (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                          <span className="font-bold">Delivery notice:</span> {activeEmail.error_detail}
                        </div>
                      )}
                    </div>

                    <div className="p-4 bg-white border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        Logged via AgroConnect Mail Service ({activeEmail.direction})
                      </span>
                      <span className="font-mono">#{activeEmail.id}</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                      <Mail className="w-7 h-7" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">Select an Email to Read</h3>
                    <p className="text-xs text-slate-500 max-w-sm">
                      Receipts, farm approval notifications, OTP logs, and direct user emails appear here.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── MODAL: COMPOSE EMAIL ────────────────────────────────── */}
      {showComposeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Compose Email</h3>
                  <p className="text-[11px] text-slate-500">Sent from AgroConnect on behalf of {user?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowComposeModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendEmail} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">To (Recipient Email)</label>
                <input
                  type="email"
                  required
                  value={composeForm.recipient_email}
                  onChange={(e) => setComposeForm({ ...composeForm, recipient_email: e.target.value })}
                  placeholder="farmer@example.com or buyer@example.com"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={composeForm.subject}
                  onChange={(e) => setComposeForm({ ...composeForm, subject: e.target.value })}
                  placeholder="Produce inquiry, order follow-up, or dispatch schedule"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Message</label>
                <textarea
                  rows={5}
                  required
                  value={composeForm.body}
                  onChange={(e) => setComposeForm({ ...composeForm, body: e.target.value })}
                  placeholder="Write your email message here..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-emerald-600"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowComposeModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingEmail}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isSendingEmail ? 'Sending...' : 'Send Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

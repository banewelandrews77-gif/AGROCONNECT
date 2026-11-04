'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { MessageSquare, Send, User, Sprout, Clock, Lock, Plus, Check, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { Conversation, Message, Farmer } from '../types';

export const MessagesPage: React.FC = () => {
  const { user, login } = useAuth();
  const toast = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [selectedFarmerId, setSelectedFarmerId] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load available farmers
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
        console.error('Failed to load conversations:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMessages = async (convId: number) => {
    if (!user) return;
    try {
      const msgs = await apiRequest<Message[]>(`/conversations/${convId}/messages`);
      setMessages(msgs);
    } catch (err: any) {
      if (!err?.message?.includes('authenticated')) {
        console.error('Failed to load messages:', err);
      }
    }
  };

  useEffect(() => {
    if (user) {
      fetchConversations();
    } else {
      setIsLoading(false);
      setConversations([]);
      setActiveConv(null);
    }
  }, [user]);

  useEffect(() => {
    if (activeConv) {
      fetchMessages(activeConv.id);
      const interval = setInterval(() => {
        fetchMessages(activeConv.id);
      }, 4000);
      return () => clearInterval(interval);
    }
  }, [activeConv]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleStartChatWithFarmer = async (farmerId: number) => {
    try {
      const conv = await apiRequest<Conversation>('/conversations', {
        method: 'POST',
        body: JSON.stringify({ farmer_id: farmerId })
      });
      setActiveConv(conv);
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
      toast.success(`Chat opened with ${conv.farmer_name || 'farmer'}`);
    } catch (err: any) {
      toast.error(err.message || 'Could not start conversation');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || isSending) return;

    const currentText = text.trim();
    setText('');
    setIsSending(true);

    let conv = activeConv;

    // If no active conversation selected, create one with the selected farmer
    if (!conv) {
      const targetFarmerId = selectedFarmerId || (farmers.length > 0 ? farmers[0].id : null);
      if (!targetFarmerId) {
        toast.error('Please select a farmer to message.');
        setIsSending(false);
        return;
      }
      try {
        conv = await apiRequest<Conversation>('/conversations', {
          method: 'POST',
          body: JSON.stringify({ farmer_id: targetFarmerId })
        });
        setActiveConv(conv);
        setConversations((prev) => [conv!, ...prev.filter((c) => c.id !== conv!.id)]);
      } catch (err: any) {
        toast.error(err.message || 'Could not start conversation with this farmer.');
        setIsSending(false);
        return;
      }
    }

    try {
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
      setText(currentText); // restore text on failure
    } finally {
      setIsSending(false);
    }
  };

  const handleDemoBuyerLogin = async () => {
    try {
      await login('buyer@agroconnect.gh', 'BuyerPass123!');
      toast.success('Signed in as Kwame Mensah (Buyer)');
    } catch (err: any) {
      toast.error(err.message || 'Demo login failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              Messaging Module • PRD Section 14
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Direct Farm Communication</h1>
            <p className="text-xs text-slate-500 mt-1">
              Connect directly with farmers across Ghana to ask questions about produce origin, freshness, and harvest dates.
            </p>
          </div>

          {user && (
            <div className="text-right">
              <span className="text-[11px] text-slate-400 block font-medium">Logged in as</span>
              <span className="text-xs font-bold text-slate-800">
                {user.full_name} <span className="text-emerald-600 font-semibold">({user.role})</span>
              </span>
            </div>
          )}
        </div>

        {!user ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-10 text-center max-w-lg mx-auto space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sign in to View Messages</h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Direct messaging between buyers and farmers is available once you sign into your AgroConnect account.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={handleDemoBuyerLogin}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                Continue as Demo Buyer
              </button>
              <Link
                href="/login"
                className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors inline-flex items-center justify-center"
              >
                Sign In with Email
              </Link>
            </div>
          </div>
        ) : (
          /* Messaging Box */
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[550px] max-h-[750px]">
            {/* Conversation list */}
            <div className="border-r border-slate-100 p-4 space-y-3 overflow-y-auto max-h-[550px] md:max-h-[750px]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Chats ({conversations.length})
                </h3>
                {farmers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveConv(null)}
                    className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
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
                  {/* Chat Top Banner */}
                  <div className="p-4 border-b border-slate-100 bg-white flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs">
                      {(user?.role === 'farmer' ? activeConv.buyer_name || 'B' : activeConv.farmer_name || 'F')[0]}
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900">
                        {user?.role === 'farmer' ? activeConv.buyer_name : activeConv.farmer_name}
                      </h4>
                      <span className="text-[10px] text-emerald-600 font-medium">Active Direct Channel</span>
                    </div>
                  </div>

                  {/* Messages stream */}
                  <div className="flex-1 p-4 overflow-y-auto space-y-3 min-h-[350px] max-h-[500px]">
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

                  {/* Message input */}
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
                /* Empty / Compose State: INPUT IS FULLY ACCESSIBLE */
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

                  {/* ACTIVE TYPABLE INPUT FIELD */}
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
        )}
      </div>
    </div>
  );
};

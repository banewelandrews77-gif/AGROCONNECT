'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { MessageSquare, Send, User, Sprout, Clock, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { Conversation, Message } from '../types';

export const MessagesPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !text.trim()) return;

    const currentText = text;
    setText('');

    try {
      const newMsg = await apiRequest<Message>(`/conversations/${activeConv.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text: currentText })
      });
      setMessages((prev) => [...prev, newMsg]);
    } catch (err: any) {
      toast.error(err.message || 'Failed to send message');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex justify-between items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              Messaging Module • PRD Section 14
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Direct Farm Communication</h1>
            <p className="text-xs text-slate-500 mt-1">
              Connect directly with farmers to ask questions about produce origin, freshness, and harvest dates.
            </p>
          </div>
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
            <div className="flex gap-3 justify-center pt-2">
              <Link
                href="/login"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : (
          /* Messaging Box */
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-3 h-[600px]">
          {/* Conversation list */}
          <div className="border-r border-slate-100 p-4 space-y-2 overflow-y-auto">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Conversations</h3>
            {isLoading ? (
              <div className="text-xs text-slate-400 py-6 text-center">Loading chats...</div>
            ) : conversations.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs italic">
                No active conversations yet. Visit any product in the marketplace and click "Chat Farmer".
              </div>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setActiveConv(c)}
                  className={`p-3.5 rounded-2xl cursor-pointer transition-all ${
                    activeConv?.id === c.id
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-950 shadow-xs'
                      : 'hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-bold text-xs text-slate-900 truncate">
                      {user?.role === 'farmer' ? c.buyer_name || 'Buyer' : c.farmer_name || 'Farmer'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(c.updated_at || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {c.last_message?.text || 'Conversation active'}
                  </p>
                </div>
              ))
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
                    <span className="text-[10px] text-emerald-600 font-medium">Active Chat Channel</span>
                  </div>
                </div>

                {/* Messages stream */}
                <div className="flex-1 p-4 overflow-y-auto space-y-3">
                  {messages.map((m) => {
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
                            {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                {/* Message input */}
                <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-100 flex gap-2">
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Type a message to the farmer or buyer..."
                    className="flex-1 px-4 py-2.5 bg-slate-50 rounded-xl text-xs border border-slate-200 focus:outline-emerald-600"
                  />
                  <button
                    type="submit"
                    className="p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                Select a conversation to start messaging.
              </div>
            )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
};


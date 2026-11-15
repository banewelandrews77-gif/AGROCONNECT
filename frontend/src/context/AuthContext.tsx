'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { apiRequest } from '../api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<User>;
  register: (userData: any) => Promise<User>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const savedToken = typeof window !== 'undefined' ? localStorage.getItem('agroconnect_token') : null;
    if (savedToken) {
      setToken(savedToken);
    } else {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const fetchMe = async () => {
      if (token) {
        try {
          const userData = await apiRequest<User>('/auth/me');
          setUser(userData);
        } catch {
          // Token is expired or invalid — silently clear it and treat as logged out
          if (typeof window !== 'undefined') {
            localStorage.removeItem('agroconnect_token');
          }
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    };
    if (token) {
      fetchMe();
    }
  }, [token]);

  const login = async (email: string, password: string): Promise<User> => {
    const data = await apiRequest<{ access_token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (typeof window !== 'undefined') {
      localStorage.setItem('agroconnect_token', data.access_token);
    }
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const register = async (userData: any): Promise<User> => {
    const data = await apiRequest<{ access_token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
    if (typeof window !== 'undefined') {
      localStorage.setItem('agroconnect_token', data.access_token);
    }
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('agroconnect_token');
    }
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

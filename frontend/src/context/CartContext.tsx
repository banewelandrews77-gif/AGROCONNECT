'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CartItem } from '../types';
import { apiRequest } from '../api';
import { useAuth } from './AuthContext';

interface CartContextType {
  items: CartItem[];
  totalItems: number;
  totalPesewas: number;
  totalGhs: number;
  fetchCart: () => Promise<void>;
  addToCart: (productId: number, quantity?: number) => Promise<void>;
  updateQuantity: (cartItemId: number, quantity: number) => Promise<void>;
  removeFromCart: (cartItemId: number) => Promise<void>;
  clearCart: () => Promise<void>;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [totalPesewas, setTotalPesewas] = useState<number>(0);
  const [totalGhs, setTotalGhs] = useState<number>(0);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);

  const fetchCart = useCallback(async () => {
    if (!user) {
      setItems([]);
      setTotalPesewas(0);
      setTotalGhs(0);
      return;
    }
    try {
      const data = await apiRequest<{
        items: CartItem[];
        total_items: number;
        total_pesewas: number;
        total_ghs: number;
      }>('/cart');
      setItems(data.items);
      setTotalPesewas(data.total_pesewas);
      setTotalGhs(data.total_ghs);
    } catch (error) {
      console.error('Failed to fetch cart:', error);
    }
  }, [user]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addToCart = async (productId: number, quantity: number = 1) => {
    await apiRequest('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId, quantity })
    });
    await fetchCart();
    setIsCartOpen(true);
  };

  const updateQuantity = async (cartItemId: number, quantity: number) => {
    if (quantity <= 0) {
      await removeFromCart(cartItemId);
      return;
    }
    await apiRequest(`/cart/items/${cartItemId}`, {
      method: 'PUT',
      body: JSON.stringify({ quantity })
    });
    await fetchCart();
  };

  const removeFromCart = async (cartItemId: number) => {
    await apiRequest(`/cart/items/${cartItemId}`, {
      method: 'DELETE'
    });
    await fetchCart();
  };

  const clearCart = async () => {
    await apiRequest('/cart', {
      method: 'DELETE'
    });
    await fetchCart();
  };

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems: items.reduce((acc, item) => acc + item.quantity, 0),
        totalPesewas,
        totalGhs,
        fetchCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        isCartOpen,
        setIsCartOpen
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

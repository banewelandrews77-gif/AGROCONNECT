'use client';

import React from 'react';
import NextLink from 'next/link';
import { useRouter, usePathname } from 'next/navigation';

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  to?: string;
  href?: string;
  className?: string;
  children?: React.ReactNode;
}

export const Link: React.FC<LinkProps> = ({ to, href, children, ...props }) => {
  const target = to || href || '#';
  return (
    <NextLink href={target} {...props}>
      {children}
    </NextLink>
  );
};

export interface NavLinkProps extends Omit<LinkProps, 'className' | 'children'> {
  end?: boolean;
  className?: string | ((props: { isActive: boolean }) => string);
  children?: React.ReactNode | ((props: { isActive: boolean }) => React.ReactNode);
}

export const NavLink: React.FC<NavLinkProps> = ({ to, href, className, children, end, ...props }) => {
  const pathname = usePathname();
  const target = to || href || '#';
  const isActive = end ? pathname === target : (pathname === target || (target !== '/' && pathname.startsWith(target)));

  const computedClassName = typeof className === 'function' ? className({ isActive }) : className;
  const computedChildren = typeof children === 'function' ? children({ isActive }) : children;

  return (
    <NextLink
      href={target}
      className={computedClassName}
      {...props}
    >
      {computedChildren}
    </NextLink>
  );
};

export function useNavigate() {
  const router = useRouter();
  return (to: string | number) => {
    if (typeof to === 'number') {
      if (to === -1) router.back();
      else if (to === 1) router.forward();
    } else {
      router.push(to);
    }
  };
}

export function useLocation() {
  const pathname = usePathname();
  return {
    pathname: pathname || '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
    hash: typeof window !== 'undefined' ? window.location.hash : '',
    state: null,
    key: 'next'
  };
}

export function Navigate({ to }: { to: string; replace?: boolean }) {
  const router = useRouter();
  React.useEffect(() => {
    router.replace(to);
  }, [router, to]);
  return null;
}

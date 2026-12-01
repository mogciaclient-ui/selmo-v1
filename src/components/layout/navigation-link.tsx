"use client";

import { useState, type ComponentProps } from 'react';
import Link, { useLinkStatus } from 'next/link';

// Keep normal partial prefetching, and fetch the full destination only when the
// user points at or focuses a menu item. Avoid fetching every heavy page at once.
export function NavigationLink({ children, className = '', onMouseEnter, onFocus, ...props }: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);
  return <Link {...props} prefetch={intent ? true : null} className={`relative ${className}`}
    onMouseEnter={event => { setIntent(true); onMouseEnter?.(event); }}
    onFocus={event => { setIntent(true); onFocus?.(event); }}>
    {children}<NavigationPending/>
  </Link>;
}
function NavigationPending() {
  const { pending } = useLinkStatus();
  return <><span aria-hidden="true" className={`pointer-events-none absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-amber-500 transition-opacity ${pending ? 'animate-pulse opacity-100' : 'opacity-0'}`}/>{pending && <span role="status" className="sr-only">ページを読み込んでいます</span>}</>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function ManagerMobileMenu({ children }: { children: React.ReactNode }) {
  // 開いたときのパスを覚えておき、ページを移動したら自動で閉じる。
  const pathname = usePathname();
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt === pathname;
  const setOpen = (value: boolean) => setOpenedAt(value ? pathname : null);
  const trigger=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(!open)return;const previous=document.body.style.overflow,triggerElement=trigger.current;document.body.style.overflow='hidden';closeButton.current?.focus();const keydown=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpenedAt(null);if(event.key==='Tab'){const controls=panel.current?.querySelectorAll<HTMLElement>('a[href],button:not([tabindex="-1"]),select,input,textarea'),first=controls?.[0],last=controls?.[controls.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}};document.addEventListener('keydown',keydown);return()=>{document.body.style.overflow=previous;document.removeEventListener('keydown',keydown);triggerElement?.focus();};},[open]);
  return <div className="lg:hidden">
    <button ref={trigger} type="button" aria-label="メニューを開く" aria-expanded={open} onClick={() => setOpen(true)} className="inline-flex h-12 w-12 items-center justify-center rounded-[16px] border border-[#e8ebf0] bg-white shadow-[0_8px_20px_rgba(17,24,39,0.04)] transition hover:border-[#f0c655] hover:bg-[#fffdf7]">
      <span className="flex flex-col items-center justify-center gap-1.5"><span className="h-0.5 w-5 rounded-full bg-[#343b48]" /><span className="h-0.5 w-5 rounded-full bg-[#343b48]" /><span className="h-0.5 w-5 rounded-full bg-[#343b48]" /></span>
    </button>
    {open && createPortal(<div ref={panel} role="dialog" aria-modal="true" aria-label="ナビゲーションメニュー" className="fixed inset-0 z-50">
      <button type="button" tabIndex={-1} aria-label="メニューを閉じる" onClick={() => setOpen(false)} className="absolute inset-0 bg-[#171717]/30" />
      <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] overflow-y-auto bg-white px-4 py-7 shadow-xl">
        <button ref={closeButton} type="button" aria-label="メニューを閉じる" onClick={() => setOpen(false)} className="absolute right-3 top-5 rounded-lg p-2 text-[#9aa1ad] hover:bg-[#f7f7fa]"><X size={18} /></button>
        {children}
      </aside>
    </div>,document.body)}
  </div>;
}

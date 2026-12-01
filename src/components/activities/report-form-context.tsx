"use client";
import { createContext, useContext } from 'react';

export type ReportValues = Record<string, string>;
export const ReportFormContext = createContext<{ values: ReportValues; set: (name: string, value: string) => void }>({ values: {}, set: () => {} });
export function useReportField(name: string, fallback = ''): [string, (value: string) => void] {
  const context = useContext(ReportFormContext);
  return [context.values[name] ?? fallback, value => context.set(name, value)];
}

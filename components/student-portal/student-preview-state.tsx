"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type PreviewCompletionMap = Record<string, boolean>;

type PreviewCompletionContextValue = {
  completions: PreviewCompletionMap;
  setCompletion: (exerciseId: string, date: string, completed: boolean) => void;
};

const PreviewCompletionContext = createContext<PreviewCompletionContextValue | null>(null);

function getCompletionKey(exerciseId: string, date: string) {
  return `${exerciseId}|${date}`;
}

export function StudentPreviewStateProvider({
  children,
  enabled,
}: {
  children: ReactNode;
  enabled: boolean;
}) {
  const [completions, setCompletions] = useState<PreviewCompletionMap>({});

  const setCompletion = useCallback((exerciseId: string, date: string, completed: boolean) => {
    if (!enabled || !date) return;
    const key = getCompletionKey(exerciseId, date);
    setCompletions((current) => ({ ...current, [key]: completed }));
  }, [enabled]);

  const value = useMemo(() => ({ completions, setCompletion }), [completions, setCompletion]);

  return (
    <PreviewCompletionContext.Provider value={value}>
      {children}
    </PreviewCompletionContext.Provider>
  );
}

export function useStudentPreviewState() {
  const context = useContext(PreviewCompletionContext);
  if (!context) {
    throw new Error("Student preview state must be used inside StudentPreviewStateProvider.");
  }
  return context;
}

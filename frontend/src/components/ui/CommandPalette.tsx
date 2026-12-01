"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Compass, Moon, PlayCircle, Search, Sun } from "lucide-react";
import { useAppContext } from "@/components/providers";
import { NAV_ITEMS } from "@/components/layout/navConfig";
import { cn } from "@/lib/utils";

export function CommandPalette({
  open,
  onClose,
  onOpenDemo,
}: {
  open: boolean;
  onClose: () => void;
  onOpenDemo: () => void;
}) {
  const router = useRouter();
  const { theme, toggleTheme } = useAppContext();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const navEntries = NAV_ITEMS.map((item) => ({
      id: `nav-${item.href}`,
      label: item.label,
      subtitle: `${item.group} · ${item.href}`,
      icon: item.icon,
      run: () => {
        router.push(item.href);
        onClose();
      },
    }));

    const quickActions = [
      {
        id: "action-demo",
        label: "Open Guided Founder Demo (2-Min Walkthrough)",
        subtitle: "Action · Project orientation & suggested route order",
        icon: PlayCircle,
        run: () => {
          onClose();
          onOpenDemo();
        },
      },
      {
        id: "action-theme",
        label: `Switch to ${theme === "dark" ? "Light" : "Dark"} Theme`,
        subtitle: "Action · Appearance",
        icon: theme === "dark" ? Sun : Moon,
        run: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: "action-strategy",
        label: "Read 30-Day Growth Roadmap & Teardown",
        subtitle: "Intelligence · Founder strategy brief",
        icon: Compass,
        run: () => {
          router.push("/strategy");
          onClose();
        },
      },
    ];

    const all = [...quickActions, ...navEntries];
    if (!q) return all;
    return all.filter(
      (e) => e.label.toLowerCase().includes(q) || e.subtitle.toLowerCase().includes(q)
    );
  }, [query, router, onClose, onOpenDemo, theme, toggleTheme]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (entries.length ? (i + 1) % entries.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
      } else if (e.key === "Enter" && entries[activeIndex]) {
        e.preventDefault();
        entries[activeIndex].run();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, entries, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, run guided demo, or toggle theme..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {entries.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No matching modules or commands.
            </div>
          ) : (
            entries.map((entry, idx) => {
              const Icon = entry.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={entry.run}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors",
                    active ? "bg-primary/15 text-foreground" : "text-muted-foreground hover:bg-elevated"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={cn("h-4 w-4 shrink-0", active && "text-primary-accent")} />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">{entry.label}</div>
                      <div className="truncate text-[11px] text-muted-foreground">{entry.subtitle}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

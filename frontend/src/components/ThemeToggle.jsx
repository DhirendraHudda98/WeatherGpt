"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { motion, MotionConfig } from "motion/react";

const STARS = [
  { id: 1, top: 7, left: 12, size: 2.5, delay: 0 },
  { id: 2, top: 18, left: 20, size: 2, delay: 0.45 },
  { id: 3, top: 9, left: 28, size: 2, delay: 0.9 },
  { id: 4, top: 23, left: 10, size: 1.5, delay: 0.25 },
];

/**
 * 68x34px Sun/Moon pill switch powered by next-themes + motion/react,
 * with View Transitions circular reveal and "D" keyboard shortcut.
 */
export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = mounted && resolvedTheme === "light";

  const runToggle = useCallback(() => {
    const current = resolvedTheme === "light" ? "light" : "dark";
    setTheme(current === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  // "D" keyboard shortcut (ignored in inputs/textareas/selects/contenteditable or with modifiers)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== "d" && e.key !== "D") return;

      const target = e.target;
      if (target && target instanceof Element) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable ||
          target.closest?.('[contenteditable="true"]')
        ) {
          return;
        }
      }
      e.preventDefault();
      runToggle();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [runToggle]);

  // Render same-size placeholder until mounted to avoid hydration mismatch & layout shift
  if (!mounted) {
    return (
      <span
        aria-hidden="true"
        className="inline-block w-[68px] h-[34px] rounded-full shrink-0"
        style={{ background: "rgba(148, 163, 184, 0.2)" }}
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <button
        type="button"
        role="switch"
        aria-checked={isLight}
        aria-label={isLight ? "Light theme on. Switch to dark" : "Dark theme on. Switch to light"}
        title={isLight ? "Light theme on. Switch to dark (D)" : "Dark theme on. Switch to light (D)"}
        onClick={runToggle}
        className="relative inline-flex items-center w-[68px] h-[34px] rounded-full p-[4px] shrink-0 cursor-pointer border transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-[3px] before:content-[''] before:absolute before:-inset-y-[5px] before:inset-x-0"
        style={{
          background: isLight
            ? "linear-gradient(135deg, #7dd3fc 0%, #e0f2fe 100%)"
            : "linear-gradient(135deg, #0b1026 0%, #1e2a5a 100%)",
          borderColor: isLight ? "rgba(14, 165, 233, 0.35)" : "rgba(255, 255, 255, 0.16)",
        }}
      >
        {/* Night Stars (fade out in day) */}
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden rounded-full"
          initial={false}
          animate={{ opacity: isLight ? 0 : 1 }}
          transition={{ duration: 0.25 }}
        >
          {STARS.map((star) => (
            <motion.span
              key={star.id}
              className="absolute rounded-full bg-white"
              style={{
                top: `${star.top}px`,
                left: `${star.left}px`,
                width: `${star.size}px`,
                height: `${star.size}px`,
              }}
              animate={
                isLight
                  ? { opacity: 0 }
                  : { opacity: [0.35, 1, 0.45] }
              }
              transition={{
                duration: 2.2,
                repeat: Infinity,
                repeatType: "mirror",
                delay: star.delay,
              }}
            />
          ))}
        </motion.span>

        {/* Day Cloud (fades in during day) */}
        <motion.span
          aria-hidden="true"
          className="absolute right-[9px] bottom-[7px] pointer-events-none"
          initial={false}
          animate={{ opacity: isLight ? 0.95 : 0, x: isLight ? 0 : 4 }}
          transition={{ duration: 0.25 }}
        >
          <span className="relative block w-[20px] h-[8px] rounded-full bg-white shadow-sm">
            <span className="absolute -top-[4px] left-[3px] w-[9px] h-[9px] rounded-full bg-white" />
            <span className="absolute -top-[3px] right-[3px] w-[7px] h-[7px] rounded-full bg-white" />
          </span>
        </motion.span>

        {/* Spring-animated Sun / Moon Knob */}
        <motion.span
          aria-hidden="true"
          className="relative z-10 block w-[26px] h-[26px] rounded-full will-change-transform"
          initial={false}
          animate={{
            x: isLight ? 0 : 34,
            backgroundColor: isLight ? "#fcd34d" : "#e5e7eb",
            boxShadow: isLight
              ? "0 0 14px rgba(251, 191, 36, 0.9)"
              : "0 2px 6px rgba(0, 0, 0, 0.45)",
          }}
          whileTap={{ scaleX: 1.15 }}
          transition={{
            type: "spring",
            stiffness: 400,
            damping: 28,
          }}
        >
          {/* Moon Craters (visible in night state) */}
          <motion.span
            className="absolute inset-0"
            initial={false}
            animate={{ opacity: isLight ? 0 : 1 }}
            transition={{ duration: 0.2 }}
          >
            <span
              className="absolute top-[6px] left-[6px] w-[5px] h-[5px] rounded-full"
              style={{ background: "#cbd5e1" }}
            />
            <span
              className="absolute bottom-[6px] right-[6px] w-[4px] h-[4px] rounded-full"
              style={{ background: "#94a3b8" }}
            />
          </motion.span>
        </motion.span>
      </button>
    </MotionConfig>
  );
}

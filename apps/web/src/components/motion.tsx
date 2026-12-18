"use client";
import { motion, AnimatePresence, type HTMLMotionProps } from "framer-motion";
import type { ReactNode } from "react";

export function MotionDiv(props: HTMLMotionProps<"div">) {
  return <motion.div {...props} />;
}

export function MotionPresence({ children, mode }: { children: ReactNode; mode?: "wait" | "sync" | "popLayout" }) {
  return <AnimatePresence mode={mode}>{children}</AnimatePresence>;
}


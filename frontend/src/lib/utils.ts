import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      z: [{ z: ["chrome", "chrome-top", "fixed", "overlay", "tooltip"] }],
      "font-size": [{ text: ["micro", "tiny", "caption", "label", "meta", "small", "body", "control", "base", "emph", "lead", "title", "heading", "display"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Smile } from "lucide-react";
import { useState } from "react";
import { Tooltip } from "~/components/ui/tooltip";

const EMOJIS = [
  "😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂",
  "🙂", "🙃", "😉", "😊", "😇", "🥰", "😍", "🤩",
  "😘", "😗", "😚", "😙", "😋", "😛", "😜", "🤪",
  "🤨", "🧐", "🤓", "😎", "🥳", "😏", "😒", "😞",
  "😔", "😟", "😕", "🙁", "😣", "😖", "😫", "😩",
  "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯",
  "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓",
  "🤗", "🤔", "🤭", "🤫", "🤥", "😶", "😐", "😑",
  "😬", "🙄", "😯", "😦", "😧", "😮", "😲", "🥱",
  "😴", "🤤", "😪", "😵", "🤐", "🥴", "🤢", "🤮",
  "🤧", "😷", "🤒", "🤕", "🤑", "🤠", "😈", "👿",
  "👋", "🤚", "🖐️", "✋", "🖖", "👌", "🤌", "🤏",
  "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉", "👆",
  "👇", "☝️", "👍", "👎", "✊", "👊", "🤛", "🤜",
  "👏", "🙌", "👐", "🤲", "🤝", "🙏", "💪", "🫶",
  "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍",
  "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘",
  "💝", "💯", "🔥", "✨", "⭐", "🌟", "💫", "💥",
  "💬", "💭", "🎉", "🎊", "🎁", "🏆", "🥇", "🎂",
  "🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼",
  "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🐔",
  "☕", "🍕", "🍔", "🍟", "🍿", "🍩", "🍪", "🍫",
];

export function EmojiPicker({
  onSelect,
}: {
  onSelect: (emoji: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <Tooltip label="Emoji" side="top">
        <PopoverPrimitive.Trigger asChild>
          <button
            type="button"
            aria-label="Alege emoji"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-primary/10 hover:text-text"
          >
            <Smile className="h-5 w-5" />
          </button>
        </PopoverPrimitive.Trigger>
      </Tooltip>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side="top"
          align="end"
          sideOffset={8}
          className="z-50 w-72 rounded-lg border border-primary/30 bg-background p-2 shadow-xl outline-none"
        >
          <div className="grid max-h-60 grid-cols-8 gap-1 overflow-y-auto">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onSelect(emoji);
                  setOpen(false);
                }}
                aria-label={emoji}
                className="flex h-8 w-8 items-center justify-center rounded text-lg transition-colors hover:bg-primary/15"
              >
                {emoji}
              </button>
            ))}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

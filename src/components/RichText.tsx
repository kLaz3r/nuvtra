import Link from "next/link";
import React from "react";

const TOKEN_REGEX = /(#[A-Za-z0-9_]+|@[A-Za-z0-9_]+)/g;

export function RichText({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const parts = content.split(TOKEN_REGEX);
  return (
    <p className={`whitespace-pre-wrap ${className}`}>
      {parts.map((part, index) => {
        if (part.startsWith("#") && part.length > 1) {
          return (
            <Link
              key={index}
              href={`/search?q=${encodeURIComponent(part)}`}
              className="font-medium text-primary hover:underline"
            >
              {part}
            </Link>
          );
        }
        if (part.startsWith("@") && part.length > 1) {
          return (
            <Link
              key={index}
              href={`/user/${part.slice(1)}`}
              className="font-medium text-primary hover:underline"
            >
              {part}
            </Link>
          );
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </p>
  );
}

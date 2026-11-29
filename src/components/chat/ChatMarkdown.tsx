import {
  Children,
  cloneElement,
  isValidElement,
  useState,
  type ReactNode,
} from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

const EMOJI_SPLIT_RE =
  /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*)/gu;

function renderWithEmoji(children: ReactNode): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === "string") {
      const parts = child.split(EMOJI_SPLIT_RE);
      if (parts.length === 1) return child;
      return parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <span key={idx} className="pixel-inline-emoji">
            {part}
          </span>
        ) : (
          part
        ),
      );
    }

    if (isValidElement<{ children?: ReactNode }>(child) && child.props.children) {
      if (child.type === "code" || child.type === "pre") return child;
      return cloneElement(child, undefined, renderWithEmoji(child.props.children));
    }

    return child;
  });
}

function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

function sanitizeHref(href?: string): string | undefined {
  if (!href) return undefined;
  const trimmed = href.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("#")
  ) {
    return trimmed;
  }
  return undefined;
}

function CodeBlock({ language, code }: { language?: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-md border-2 border-[#4a2034] bg-[#1e1018] text-[#ffe5ec] shadow-[2px_2px_0px_#4a2034]">
      <div className="flex items-center justify-between border-b border-[#4a2034] bg-[#2c1522] px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#f4b8c4]">
        <span>{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Salin kode"
          className="inline-flex items-center gap-1 rounded border border-[#f47fa2]/50 bg-[#4a2034] px-1.5 py-0.5 text-[10px] font-bold text-white transition-colors hover:bg-[#6b2d4b] cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#86efac]" />
              <span>Disalin</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Salin</span>
            </>
          )}
        </button>
      </div>
      <pre className="pixel-scrollbar overflow-x-auto p-2.5 text-[11px] sm:text-xs font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

interface ChatMarkdownProps {
  content: string;
  isUser: boolean;
}

export default function ChatMarkdown({ content, isUser }: ChatMarkdownProps) {
  const linkClass = isUser
    ? "underline underline-offset-2 break-all font-bold text-[#fff4f7] decoration-white/80 hover:text-[#ffe5ec]"
    : "underline underline-offset-2 break-all font-bold text-[#9e194d] decoration-[#9e194d]/60 hover:text-[#4a2034]";

  const inlineCodeClass = isUser
    ? "font-mono text-[11px] sm:text-xs px-1.5 py-0.5 rounded border border-white/40 bg-[#4a2034]/65 text-white break-words"
    : "font-mono text-[11px] sm:text-xs px-1.5 py-0.5 rounded border border-[#f47fa2]/60 bg-[#ffe5ec] text-[#4a2034] break-words";

  const blockquoteClass = isUser
    ? "border-l-4 border-white/80 bg-[#4a2034]/30 pl-3 pr-2 py-1 my-2 italic leading-relaxed rounded-r"
    : "border-l-4 border-[#f47fa2] bg-[#fff4f7] text-[#5c2a42] pl-3 pr-2 py-1 my-2 italic leading-relaxed rounded-r";

  const hrClass = isUser
    ? "my-2.5 border-t-2 border-dashed border-white/40"
    : "my-2.5 border-t-2 border-dashed border-[#4a2034]/30";

  const tableBorderClass = isUser ? "border-white/35" : "border-[#4a2034]/30";
  const theadClass = isUser
    ? "bg-[#4a2034]/50 text-white"
    : "bg-[#feddde] text-[#4a2034]";

  const components: Components = {
    p: ({ children }) => (
      <p className="leading-relaxed mb-2 last:mb-0">{renderWithEmoji(children)}</p>
    ),
    strong: ({ children }) => (
      <strong className="font-bold tracking-[0.03em]">
        {renderWithEmoji(children)}
      </strong>
    ),
    em: ({ children }) => (
      <em className="italic">{renderWithEmoji(children)}</em>
    ),
    del: ({ children }) => (
      <del className="line-through opacity-75">{renderWithEmoji(children)}</del>
    ),
    a: ({ href, children }) => {
      const safeHref = sanitizeHref(href);
      if (!safeHref) return <span>{renderWithEmoji(children)}</span>;
      return (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          {renderWithEmoji(children)}
        </a>
      );
    },
    ul: ({ className, children }) => {
      const isTaskList = className?.includes("contains-task-list");
      return (
        <ul
          className={`${isTaskList ? "list-none pl-1" : "list-disc pl-5"} my-1.5 space-y-1 leading-relaxed`}
        >
          {children}
        </ul>
      );
    },
    ol: ({ children }) => (
      <ol className="list-decimal pl-5 my-1.5 space-y-1 leading-relaxed">
        {children}
      </ol>
    ),
    li: ({ children }) => (
      <li className="leading-relaxed [&>ul]:mt-1 [&>ol]:mt-1 [&>p]:mb-0">
        {renderWithEmoji(children)}
      </li>
    ),
    input: ({ type, checked }) => {
      if (type !== "checkbox") return null;
      return (
        <input
          type="checkbox"
          checked={Boolean(checked)}
          readOnly
          aria-label="Task item"
          className="mr-1.5 align-middle accent-[#4a2034] pointer-events-none"
        />
      );
    },
    pre: ({ children }) => {
      const codeEl = isValidElement<{
        className?: string;
        children?: ReactNode;
      }>(children)
        ? children
        : null;
      const className = codeEl?.props?.className ?? "";
      const langMatch = /language-([^\s]+)/.exec(className);
      const raw = codeEl
        ? extractText(codeEl.props.children)
        : extractText(children);
      return (
        <CodeBlock
          language={langMatch?.[1]}
          code={raw.replace(/\n$/, "")}
        />
      );
    },
    code: ({ children }) => (
      <code className={inlineCodeClass}>{children}</code>
    ),
    blockquote: ({ children }) => (
      <blockquote className={blockquoteClass}>
        {renderWithEmoji(children)}
      </blockquote>
    ),
    table: ({ children }) => (
      <div
        className={`pixel-scrollbar my-2 overflow-x-auto rounded border ${tableBorderClass}`}
      >
        <table className="w-full border-collapse text-left text-[11px] sm:text-xs">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }) => <thead className={theadClass}>{children}</thead>,
    th: ({ children }) => (
      <th className={`border-b border-r last:border-r-0 px-2.5 py-1.5 font-bold ${tableBorderClass}`}>
        {renderWithEmoji(children)}
      </th>
    ),
    td: ({ children }) => (
      <td className={`border-b border-r last:border-r-0 px-2.5 py-1.5 align-top ${tableBorderClass}`}>
        {renderWithEmoji(children)}
      </td>
    ),
    h1: ({ children }) => (
      <h1 className="text-sm sm:text-base font-bold leading-snug mt-2.5 mb-1 first:mt-0">
        {renderWithEmoji(children)}
      </h1>
    ),
    h2: ({ children }) => (
      <h2 className="text-[13px] sm:text-sm font-bold leading-snug mt-2 mb-1 first:mt-0">
        {renderWithEmoji(children)}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="text-xs sm:text-[13px] font-bold leading-snug mt-2 mb-1 first:mt-0">
        {renderWithEmoji(children)}
      </h3>
    ),
    h4: ({ children }) => (
      <h4 className="text-xs font-bold leading-snug mt-1.5 mb-0.5 first:mt-0 opacity-90">
        {renderWithEmoji(children)}
      </h4>
    ),
    hr: () => <hr className={hrClass} />,
  };

  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {content}
    </ReactMarkdown>
  );
}

"use client";

import Editor from "react-simple-code-editor";
import Prism from "prismjs";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-python";
import "prismjs/components/prism-java";

export type EditorLanguage = "javascript" | "python" | "java" | string;

function grammarFor(language: EditorLanguage) {
  switch (language) {
    case "python":
      return Prism.languages.python;
    case "java":
      return Prism.languages.java;
    case "javascript":
    default:
      return Prism.languages.javascript;
  }
}

export function CodeEditor({
  value,
  onChange,
  language,
  minHeight = 260,
  readOnly = false,
}: {
  value: string;
  onChange: (code: string) => void;
  language: EditorLanguage;
  minHeight?: number;
  readOnly?: boolean;
}) {
  const grammar = grammarFor(language);
  const prismLang = language === "python" || language === "java" ? language : "javascript";

  return (
    <div className="code-editor" style={{ minHeight }}>
      <Editor
        value={value}
        onValueChange={onChange}
        highlight={(code) => Prism.highlight(code, grammar, prismLang)}
        padding={14}
        tabSize={4}
        insertSpaces
        readOnly={readOnly}
        textareaClassName="code-editor-textarea"
        style={{
          fontFamily: "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 14,
          lineHeight: 1.55,
          minHeight,
        }}
      />
    </div>
  );
}

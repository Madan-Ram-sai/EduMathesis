import { useEffect } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Markdown } from "@tiptap/markdown";
import {
  Bold,
  Eraser,
  Heading2,
  Heading3,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Pilcrow,
  Redo2,
  Sparkles,
  Undo2,
} from "lucide-react";
import "../../styles/editor.css";

// Rich text box. `value` / `onChange` are Markdown strings, so the backend stores plain text.
// Enter inside a bullet or numbered list starts the next item (1 -> 2 -> 3...);
// Enter on an empty item leaves the list. Typing "- " or "1. " also starts a list.

const STARTER = `## Objective
Describe what students should learn or build.

## Instructions
1. First step
2. Second step

## Submission checklist
- [ ] Attach your PDF or solution file before the deadline`;

function Btn({ active, disabled, title, onClick, children }) {
  return (
    <button
      type="button"
      className={`rte-btn ${active ? "on" : ""}`}
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the cursor where it is
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export default function RichEditor({
  value,
  onChange,
  maxLength = 5000,
  disabled = false,
  placeholder = "Write instructions… use the buttons above, or type “- ” for bullets and “1. ” for numbers",
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        underline: false,
        link: { openOnClick: false, autolink: true },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder }),
      Markdown,
    ],
    content: value || "",
    contentType: "markdown",
    editable: !disabled,
    editorProps: { attributes: { class: "rich rte-content", "aria-label": "Instructions" } },
    onUpdate: ({ editor: e }) => onChange(e.getMarkdown()),
  });

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e && {
        para: e.isActive("paragraph"),
        h2: e.isActive("heading", { level: 2 }),
        h3: e.isActive("heading", { level: 3 }),
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        bullet: e.isActive("bulletList"),
        ordered: e.isActive("orderedList"),
        task: e.isActive("taskList"),
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
      },
  });

  // parent changed the text (e.g. cleared the form)
  useEffect(() => {
    if (editor && value !== editor.getMarkdown()) {
      editor.commands.setContent(value || "", { contentType: "markdown", emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  if (!editor || !s) return <div className="rte skel" style={{ minHeight: 220 }} />;

  const run = (fn) => () => fn(editor.chain().focus()).run();
  const len = value?.length ?? 0;

  return (
    <div className="rte">
      <div className="rte-toolbar" role="toolbar" aria-label="Text formatting">
        <Btn active={s.para && !s.bullet && !s.ordered && !s.task} title="Normal text" onClick={run((c) => c.setParagraph())}>
          <Pilcrow size={16} />
        </Btn>
        <Btn active={s.h2} title="Heading" onClick={run((c) => c.toggleHeading({ level: 2 }))}>
          <Heading2 size={17} />
        </Btn>
        <Btn active={s.h3} title="Subheading" onClick={run((c) => c.toggleHeading({ level: 3 }))}>
          <Heading3 size={17} />
        </Btn>
        <span className="rte-sep" />
        <Btn active={s.bold} title="Bold (Ctrl+B)" onClick={run((c) => c.toggleBold())}>
          <Bold size={16} />
        </Btn>
        <Btn active={s.italic} title="Italic (Ctrl+I)" onClick={run((c) => c.toggleItalic())}>
          <Italic size={16} />
        </Btn>
        <span className="rte-sep" />
        <Btn active={s.bullet} title="Bullet list" onClick={run((c) => c.toggleBulletList())}>
          <List size={17} />
        </Btn>
        <Btn active={s.ordered} title="Numbered list" onClick={run((c) => c.toggleOrderedList())}>
          <ListOrdered size={17} />
        </Btn>
        <Btn active={s.task} title="Checklist" onClick={run((c) => c.toggleTaskList())}>
          <ListChecks size={17} />
        </Btn>
        <span className="rte-sep" />
        <Btn disabled={!s.canUndo} title="Undo" onClick={run((c) => c.undo())}>
          <Undo2 size={16} />
        </Btn>
        <Btn disabled={!s.canRedo} title="Redo" onClick={run((c) => c.redo())}>
          <Redo2 size={16} />
        </Btn>
        <span className="rte-grow" />
        <button
          type="button"
          className="rte-chip"
          title="Insert a ready-made structure"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().insertContent(STARTER, { contentType: "markdown" }).run()}
        >
          <Sparkles size={14} /> Starter
        </button>
        {len > 0 && (
          <button
            type="button"
            className="rte-chip"
            title="Clear all instructions"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().clearContent(true).run()}
          >
            <Eraser size={14} /> Clear
          </button>
        )}
      </div>

      <EditorContent editor={editor} />

      <div className="rte-foot">
        <span>Enter adds the next bullet or number · Enter twice ends the list</span>
        <small className={len > maxLength ? "over" : ""}>
          {len}/{maxLength}
        </small>
      </div>
    </div>
  );
}

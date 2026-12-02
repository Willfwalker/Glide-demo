'use client';

import React from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Link from '@tiptap/extension-link';
import { TextStyle } from '@tiptap/extension-text-style';
import { Extension } from '@tiptap/core';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link as LinkIcon,
  Undo,
  Redo
} from 'lucide-react';

// Custom fontSize extension
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (size: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
  }
}

const FontSize = Extension.create({
  name: 'fontSize',

  addOptions() {
    return {
      types: ['textStyle'],
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: element => element.style.fontSize.replace(/['"]+/g, ''),
            renderHTML: attributes => {
              if (!attributes.fontSize) {
                return {};
              }
              return {
                style: `font-size: ${attributes.fontSize}`,
              };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setFontSize: (fontSize: string) => ({ chain }) => {
        return chain().setMark('textStyle', { fontSize }).run();
      },
      unsetFontSize: () => ({ chain }) => {
        return chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run();
      },
    };
  },
});

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minHeight?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Enter your text here...',
  disabled = false,
  minHeight = '300px'
}: RichTextEditorProps) {
  const [showLinkDialog, setShowLinkDialog] = React.useState(false);
  const [linkUrl, setLinkUrl] = React.useState('');
  const [linkText, setLinkText] = React.useState('');

  // Debounce onChange to reduce parent component re-renders
  const debouncedOnChange = React.useRef<NodeJS.Timeout | null>(null);
  const onChangeRef = React.useRef(onChange);
  const isTyping = React.useRef(false);

  // Keep onChange ref updated without causing re-renders
  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3]
        }
      }),
      Underline,
      TextStyle,
      FontSize,
      TextAlign.configure({
        types: ['heading', 'paragraph']
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-[var(--glide-blue)] underline'
        }
      })
    ],
    content: value,
    editable: !disabled,
    onUpdate: ({ editor }) => {
      // Mark that user is typing
      isTyping.current = true;

      // Debounce onChange to avoid excessive parent re-renders
      if (debouncedOnChange.current) {
        clearTimeout(debouncedOnChange.current);
      }
      debouncedOnChange.current = setTimeout(() => {
        onChangeRef.current(editor.getHTML());
        // Mark typing as finished after onChange is called
        setTimeout(() => {
          isTyping.current = false;
        }, 100);
      }, 300);
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm max-w-none focus:outline-none p-4'
      }
    }
  });

  // Update editor when value changes externally (but not while user is typing)
  React.useEffect(() => {
    if (editor && value !== editor.getHTML() && !isTyping.current) {
      editor.commands.setContent(value);
    }
  }, [value, editor]);

  // Cleanup debounce on unmount
  React.useEffect(() => {
    return () => {
      if (debouncedOnChange.current) {
        clearTimeout(debouncedOnChange.current);
      }
    };
  }, []);

  const openLinkDialog = () => {
    if (!editor) return;

    const { from, to } = editor.state.selection;
    const text = editor.state.doc.textBetween(from, to, '');

    // Check if we're editing an existing link
    const existingLink = editor.getAttributes('link').href;

    setLinkText(text || '');
    setLinkUrl(existingLink || '');
    setShowLinkDialog(true);
  };

  const insertLink = () => {
    if (!editor || !linkUrl) {
      setShowLinkDialog(false);
      return;
    }

    const { from, to } = editor.state.selection;
    const currentText = editor.state.doc.textBetween(from, to, '');

    if (linkText && linkText !== currentText) {
      // Replace selection with new text and add link
      editor
        .chain()
        .focus()
        .deleteSelection()
        .insertContent(linkText)
        .setTextSelection({ from, to: from + linkText.length })
        .setLink({ href: linkUrl })
        .run();
    } else {
      // Just add/update the link on existing text
      editor.chain().focus().setLink({ href: linkUrl }).run();
    }

    setShowLinkDialog(false);
    setLinkUrl('');
    setLinkText('');
  };

  const removeLink = () => {
    if (!editor) return;

    editor.chain().focus().unsetLink().run();
    setShowLinkDialog(false);
    setLinkUrl('');
    setLinkText('');
  };

  const ToolbarButton = React.memo(function ToolbarButton({
    icon: Icon,
    onClick,
    isActive = false,
    title,
    disabled: buttonDisabled = false
  }: {
    icon: any;
    onClick: () => void;
    isActive?: boolean;
    title: string;
    disabled?: boolean;
  }) {
    return (
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault(); // Prevent editor from losing focus
          onClick();
        }}
        disabled={buttonDisabled || disabled}
        className={`p-2 rounded transition-colors cursor-pointer ${
          isActive
            ? 'bg-[var(--glide-blue)]/10 text-[var(--glide-blue)]'
            : 'hover:bg-[var(--muted)] text-[var(--text-secondary)]'
        } disabled:opacity-50 disabled:cursor-not-allowed`}
        title={title}
      >
        <Icon className="w-4 h-4" />
      </button>
    );
  });

  // Memoize toolbar to prevent re-renders during typing
  const toolbar = React.useMemo(() => {
    if (!editor) return null;

    return (
      <div className="border-b border-[var(--border)] bg-[var(--muted)] p-2 flex flex-wrap gap-1">
        <ToolbarButton
          icon={Bold}
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive('bold')}
          title="Bold (Ctrl+B)"
        />
        <ToolbarButton
          icon={Italic}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive('italic')}
          title="Italic (Ctrl+I)"
        />
        <ToolbarButton
          icon={UnderlineIcon}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          isActive={editor.isActive('underline')}
          title="Underline (Ctrl+U)"
        />

        <div className="w-px bg-[var(--border)] mx-1" />

        <ToolbarButton
          icon={AlignLeft}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          isActive={editor.isActive({ textAlign: 'left' })}
          title="Align Left"
        />
        <ToolbarButton
          icon={AlignCenter}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          isActive={editor.isActive({ textAlign: 'center' })}
          title="Align Center"
        />
        <ToolbarButton
          icon={AlignRight}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          isActive={editor.isActive({ textAlign: 'right' })}
          title="Align Right"
        />

        <div className="w-px bg-[var(--border)] mx-1" />

        <ToolbarButton
          icon={List}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive('bulletList')}
          title="Bullet List"
        />
        <ToolbarButton
          icon={ListOrdered}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive('orderedList')}
          title="Numbered List"
        />

        <div className="w-px bg-[var(--border)] mx-1" />

        <ToolbarButton
          icon={LinkIcon}
          onClick={openLinkDialog}
          isActive={editor.isActive('link')}
          title="Insert Link"
        />

        <div className="w-px bg-[var(--border)] mx-1" />

        <ToolbarButton
          icon={Undo}
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="Undo (Ctrl+Z)"
        />
        <ToolbarButton
          icon={Redo}
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="Redo (Ctrl+Shift+Z)"
        />

        <div className="w-px bg-[var(--border)] mx-1" />

        {/* Heading dropdown */}
        <select
          onChange={(e) => {
            const value = e.target.value;
            if (value === 'p') {
              editor.chain().focus().setParagraph().run();
            } else {
              editor.chain().focus().toggleHeading({ level: parseInt(value) as 1 | 2 | 3 }).run();
            }
          }}
          className="px-2 py-1 text-sm border border-[var(--border)] rounded hover:bg-[var(--muted)] cursor-pointer"
          disabled={disabled}
          title="Text Style"
          value={
            editor.isActive('heading', { level: 1 }) ? '1' :
            editor.isActive('heading', { level: 2 }) ? '2' :
            editor.isActive('heading', { level: 3 }) ? '3' : 'p'
          }
        >
          <option value="p">Normal</option>
          <option value="1">Heading 1</option>
          <option value="2">Heading 2</option>
          <option value="3">Heading 3</option>
        </select>

        {/* Font size dropdown */}
        <select
          onChange={(e) => {
            const size = e.target.value;
            editor.chain().focus().setFontSize(size).run();
          }}
          className="px-2 py-1 text-sm border border-[var(--border)] rounded hover:bg-[var(--muted)] cursor-pointer"
          disabled={disabled}
          title="Font Size"
          defaultValue="16px"
        >
          <option value="10px">10px</option>
          <option value="12px">12px</option>
          <option value="14px">14px</option>
          <option value="16px">16px (Default)</option>
          <option value="18px">18px</option>
          <option value="20px">20px</option>
          <option value="24px">24px</option>
          <option value="28px">28px</option>
          <option value="32px">32px</option>
          <option value="36px">36px</option>
          <option value="48px">48px</option>
        </select>
      </div>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, disabled]);

  if (!editor) {
    return null;
  }

  return (
    <div className="border border-[var(--border)] rounded-lg bg-[var(--card)] overflow-hidden">
      {/* Toolbar */}
      {toolbar}

      {/* Editor area */}
      <div style={{ minHeight, maxHeight: '500px', overflowY: 'auto' }}>
        <EditorContent editor={editor} />
      </div>

      {/* Link Dialog */}
      {showLinkDialog && (
        <div className="fixed inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg shadow-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Insert Link</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  Link Text (optional)
                </label>
                <input
                  type="text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder="Enter link text"
                  className="w-full px-3 py-2 border border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                />
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Leave empty to use selected text
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  URL *
                </label>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full px-3 py-2 border border-[var(--border)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--glide-blue)]"
                  autoFocus
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              {editor.isActive('link') && (
                <button
                  type="button"
                  onClick={removeLink}
                  className="px-4 py-2 text-red-600 hover:bg-red-600/10 rounded-md transition-colors"
                >
                  Remove Link
                </button>
              )}
              <div className="flex-1" />
              <button
                type="button"
                onClick={() => {
                  setShowLinkDialog(false);
                  setLinkUrl('');
                  setLinkText('');
                }}
                className="px-4 py-2 text-[var(--text-secondary)] hover:bg-[var(--muted)] rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={insertLink}
                disabled={!linkUrl}
                className="px-4 py-2 bg-[var(--glide-blue)] text-white rounded-md hover:bg-[var(--glide-blue)]/90 disabled:bg-[var(--muted)] disabled:cursor-not-allowed transition-colors"
              >
                Insert Link
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        .ProseMirror {
          min-height: ${minHeight};
          padding: 1rem;
        }
        .ProseMirror:focus {
          outline: none;
        }
        .ProseMirror p.is-editor-empty:first-child::before {
          content: '${placeholder}';
          float: left;
          color: var(--text-secondary);
          pointer-events: none;
          height: 0;
        }
        /* Selection styling */
        .ProseMirror ::selection {
          background-color: var(--glide-blue);
          color: white;
        }
        .ProseMirror ::-moz-selection {
          background-color: var(--glide-blue);
          color: white;
        }
        .ProseMirror .ProseMirror-selectednode {
          outline: 2px solid var(--glide-blue);
        }
        .ProseMirror ul,
        .ProseMirror ol {
          padding-left: 1.5rem;
          margin: 0.5rem 0;
        }
        .ProseMirror ul {
          list-style-type: disc;
        }
        .ProseMirror ol {
          list-style-type: decimal;
        }
        .ProseMirror li {
          margin: 0.25rem 0;
        }
        .ProseMirror h1 {
          font-size: 2em;
          font-weight: bold;
          margin: 0.67em 0;
        }
        .ProseMirror h2 {
          font-size: 1.5em;
          font-weight: bold;
          margin: 0.75em 0;
        }
        .ProseMirror h3 {
          font-size: 1.17em;
          font-weight: bold;
          margin: 0.83em 0;
        }
        .ProseMirror strong {
          font-weight: bold;
        }
        .ProseMirror em {
          font-style: italic;
        }
        .ProseMirror u {
          text-decoration: underline;
        }
      `}</style>
    </div>
  );
}

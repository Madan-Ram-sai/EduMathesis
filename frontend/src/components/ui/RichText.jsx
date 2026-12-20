import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import "../../styles/editor.css";

// Shows instructions written in RichEditor (stored as Markdown).
// Safe by default: no raw HTML, no images, links open in a new tab.
const components = {
  // eslint-disable-next-line no-unused-vars
  a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  img: () => null,
};

export default function RichText({ children, className = "" }) {
  if (!children || !children.trim()) return null;
  return (
    <div className={`rich ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}

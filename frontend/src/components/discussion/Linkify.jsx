import { parseClock } from "../../utils/time";

// Turns links into <a> and, when onSeek is given, "1:35" into a button that jumps the video there.
const TOKEN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)"'\]])|(\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b)/g;

export default function Linkify({ text, onSeek }) {
  const out = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [token, url] = match;
    if (match.index > last) out.push(text.slice(last, match.index));
    const seconds = url ? null : parseClock(token);
    if (url) {
      out.push(<a key={match.index} href={token} target="_blank" rel="noopener noreferrer nofollow">{token}</a>);
    } else if (onSeek && seconds !== null) {
      out.push(<button key={match.index} type="button" className="ts-link" onClick={() => onSeek(seconds)} title="Jump to this moment">{token}</button>);
    } else {
      out.push(token);
    }
    last = match.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

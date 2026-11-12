interface MessageProps {
  text: string | null;
}

/** Info or error line under a form. Renders nothing when there is no text. */
export function Message({ text }: MessageProps) {
  if (!text) {
    return null;
  }
  return <p className="message">{text}</p>;
}

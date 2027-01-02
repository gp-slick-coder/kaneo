import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { type PreviewTarget, parsePreviewUrl } from "./parse-preview-url";

export const PREVIEW_OPEN_DELAY_MS = 300;
export const PREVIEW_CLOSE_DELAY_MS = 150;

type HoveredLink = { anchor: Element; target: PreviewTarget };

function linkAt(node: EventTarget | null) {
  return node instanceof Element ? node.closest("a[href]") : null;
}

/**
 * The previewable link under the mouse. Listens on the container, because the
 * links inside it are rendered by the editor.
 */
export function useHoveredPreviewLink(
  containerRef: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  const [hovered, setHovered] = useState<HoveredLink | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const keepOpen = useCallback(() => window.clearTimeout(timer.current), []);
  const close = useCallback(() => {
    keepOpen();
    setHovered(null);
  }, [keepOpen]);
  const closeSoon = useCallback(() => {
    keepOpen();
    timer.current = window.setTimeout(close, PREVIEW_CLOSE_DELAY_MS);
  }, [close, keepOpen]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) return;

    const handleOver = (event: PointerEvent) => {
      // Touch devices have no hover, and a tap follows the link.
      if (event.pointerType === "touch") return;
      const anchor = linkAt(event.target);
      // Task chips bring a hover card of their own.
      if (!anchor || anchor.matches(".kaneo-issue-link-chip")) return;
      if (anchor.contains(event.relatedTarget as Node | null)) return;
      const target = parsePreviewUrl(anchor.getAttribute("href") ?? "");
      if (!target) return;
      keepOpen();
      timer.current = window.setTimeout(() => {
        // An update may have replaced the text while the delay ran.
        if (anchor.isConnected) setHovered({ anchor, target });
      }, PREVIEW_OPEN_DELAY_MS);
    };
    const handleOut = (event: PointerEvent) => {
      const anchor = linkAt(event.target);
      if (!anchor || anchor.contains(event.relatedTarget as Node | null))
        return;
      closeSoon();
    };
    // Gets out of the way of clicking and typing, and closes with its link.
    const observer = new MutationObserver(() => {
      setHovered((current) => (current?.anchor.isConnected ? current : null));
    });

    container.addEventListener("pointerover", handleOver);
    container.addEventListener("pointerout", handleOut);
    container.addEventListener("pointerdown", close);
    container.addEventListener("keydown", close);
    observer.observe(container, { childList: true, subtree: true });
    return () => {
      container.removeEventListener("pointerover", handleOver);
      container.removeEventListener("pointerout", handleOut);
      container.removeEventListener("pointerdown", close);
      container.removeEventListener("keydown", close);
      observer.disconnect();
      close();
    };
  }, [close, closeSoon, containerRef, enabled, keepOpen]);

  return { hovered, close, keepOpen, closeSoon };
}

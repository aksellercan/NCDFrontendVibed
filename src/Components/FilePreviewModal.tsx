import { useState, useEffect, useRef } from "react";
import { downloadFile } from "../Functions/DownloadFile";
import { markItem } from "../Functions/MarkItem";

const VIDEO_EXTENSIONS = [".mp4", ".webm", ".ogg", ".mov", ".avi", ".mkv"];

function isVideoFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return VIDEO_EXTENSIONS.some(ext => lower.endsWith(ext));
}

interface FilePreviewModalProps {
  // Url of the media shown in the viewer, fetched with credentials so auth errors can be handled.
  imageUrl: string;
  fileId: number;
  fileName: string;
  marked?: boolean;
  hasNext?: boolean;
  hasPrevious?: boolean;
  onClose: () => void;
  onDeleted: () => void;
  onRenamed: () => void;
  onGoToFolder?: () => void;
  onUnmarked?: () => void;
  onMarkedChange?: (marked: boolean) => void;
  onNext?: () => void;
  onPrevious?: () => void;
}

export function FilePreviewModal({
  imageUrl,
  fileId,
  fileName,
  marked: initialMarked,
  hasNext,
  hasPrevious,
  onClose,
  onDeleted,
  onRenamed,
  onGoToFolder,
  onUnmarked,
  onMarkedChange,
  onNext,
  onPrevious
}: FilePreviewModalProps) {
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(fileName);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [marked, setMarked] = useState(initialMarked ?? false);
  const [togglingMark, setTogglingMark] = useState(false);

  const isVideo = isVideoFile(fileName);

  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaSrc, setMediaSrc] = useState<string | null>(null);
  const [mediaLoading, setMediaLoading] = useState(false);

  const mediaRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setMarked(initialMarked ?? false);
  }, [initialMarked, fileId]);

  useEffect(() => {
    setRenameValue(fileName);
  }, [fileName]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    setMediaError(null);
    setMediaSrc(null);
    setMediaLoading(true);

    // Revoke previous object URL before loading a new one.
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    (async () => {
      try {
        const response = await fetch(imageUrl, {
          method: "GET",
          credentials: "include",
          signal: controller.signal,
        });

        if (cancelled) return;

        if (!response.ok) {
          // 401 unauthenticated is handled globally (redirect to login).
          // Do not show a file-load error for auth failures.
          if (response.status === 401) {
            return;
          }
          setMediaError("Could not load file");
          return;
        }

        const blob = await response.blob();
        if (cancelled) return;

        const objectUrl = URL.createObjectURL(blob);
        objectUrlRef.current = objectUrl;
        setMediaSrc(objectUrl);
      } catch (e: any) {
        if (cancelled || e?.name === "AbortError") return;
        setMediaError("Could not load file");
      } finally {
        if (!cancelled) setMediaLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [imageUrl]);

  // Halt any in-flight media loading and release blob URL when unmounted.
  useEffect(() => {
    return () => {
      const media = mediaRef.current;
      if (media) media.removeAttribute("src");
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === e.currentTarget) onClose();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    if (e.key === "ArrowRight" && hasNext && onNext) onNext();
    if (e.key === "ArrowLeft" && hasPrevious && onPrevious) onPrevious();
  }

  async function confirmRename() {
    if (renameValue.trim() === "" || renameValue === fileName) {
      setRenaming(false);
      return;
    }
    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/filesystem/file/rename`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file_id: fileId, name: renameValue.trim() })
      }).then(r => r.json());

      if (response.success !== false) {
        onRenamed();
        onClose();
      }
    } catch (e) {
      console.error(e);
    }
    setRenaming(false);
  }

  function handleRenameKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") confirmRename();
    if (e.key === "Escape") {
      setRenaming(false);
      setRenameValue(fileName);
    }
  }

  async function handleDelete() {
    try {
      await fetch(`${process.env.REACT_APP_API_URL}/api/v1/filesystem/file/remove?fileid=${fileId}`, {
        method: "DELETE",
        credentials: "include"
      }).then(r => r.json());
      onDeleted();
      onClose();
    } catch (e) {
      console.error(e);
    }
    setShowDeleteConfirm(false);
  }

  async function handleToggleMark() {
    if (togglingMark) return;
    setTogglingMark(true);
    const next = !marked;
    try {
      await markItem({ type: "file", id: fileId }, next);
      setMarked(next);
      if (!next && onUnmarked) {
        onUnmarked();
      } else {
        onMarkedChange?.(next);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setTogglingMark(false);
    }
  }

  return (
    <div className="preview-overlay" onClick={handleOverlayClick} onKeyDown={handleKeyDown} tabIndex={0}>
      {hasPrevious && (
        <button
          className="preview-nav-btn preview-nav-prev"
          onClick={(e) => { e.stopPropagation(); onPrevious?.(); }}
          aria-label="Previous photo"
        >
          ‹
        </button>
      )}
      {hasNext && (
        <button
          className="preview-nav-btn preview-nav-next"
          onClick={(e) => { e.stopPropagation(); onNext?.(); }}
          aria-label="Next photo"
        >
          ›
        </button>
      )}
      <div className="preview-modal">
        <button className="preview-close" onClick={onClose}>✕</button>
        <div className="preview-content-container">
          {mediaError ? (
            <p className="preview-filename">{mediaError}</p>
          ) : mediaLoading ? (
            <p className="preview-filename">Loading...</p>
          ) : mediaSrc ? (
            isVideo ? (
              <video
                ref={mediaRef as React.RefObject<HTMLVideoElement>}
                src={mediaSrc}
                controls
                className="preview-video"
                onError={() => setMediaError("Could not load file")}
              />
            ) : (
              <img
                ref={mediaRef as React.RefObject<HTMLImageElement>}
                src={mediaSrc}
                alt={fileName}
                className="preview-image"
                onError={() => setMediaError("Could not load file")}
              />
            )
          ) : null}
        </div>
        <p className="preview-filename">{fileName}</p>
        <div className="preview-actions">
          <button className="preview-btn preview-download-btn" onClick={() => downloadFile(fileId)}>
            Download
          </button>
          {onGoToFolder && (
            <button className="preview-btn preview-folder-btn" onClick={() => { onClose(); onGoToFolder(); }}>
              Go to folder
            </button>
          )}
          <button
            className={`preview-btn preview-mark-btn ${marked ? "marked" : ""}`}
            onClick={handleToggleMark}
            disabled={togglingMark}
          >
            {marked ? "★ Unmark" : "☆ Mark"}
          </button>
          {renaming ? (
            <div className="preview-rename-inline">
              <input
                className="preview-rename-input"
                value={renameValue}
                onChange={e => setRenameValue(e.target.value)}
                onKeyDown={handleRenameKeyDown}
                onBlur={confirmRename}
                autoFocus
              />
            </div>
          ) : (
            <button className="preview-btn preview-rename-btn" onClick={() => { setRenaming(true); setRenameValue(fileName); }}>
              Rename
            </button>
          )}
          <button className="preview-btn preview-delete-btn" onClick={() => setShowDeleteConfirm(true)}>
            Delete
          </button>
        </div>
      </div>

      {showDeleteConfirm && (
        <div className="preview-confirm-overlay" onClick={e => e.stopPropagation()}>
          <div className="preview-confirm-dialog">
            <p>Delete "{fileName}"?</p>
            <div className="preview-confirm-actions">
              <button className="preview-btn preview-delete-btn" onClick={handleDelete}>
                Yes, Delete
              </button>
              <button className="preview-btn preview-cancel-btn" onClick={() => setShowDeleteConfirm(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
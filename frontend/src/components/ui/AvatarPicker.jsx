import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Plus, X } from "lucide-react";
import { getAvatarSrc } from "../../utils/avatar";

const types = ["image/jpeg", "image/png", "image/webp"];
const DEFAULT_CROP_SIZE = 280;
const OUTPUT_SIZE = 512;

/** `current` = URL of the avatar the user already has (profile page). */
export default function AvatarPicker({ file, onChange, onError, onDelete, current, disabled = false }) {
  const ref = useRef(null);
  const dialogRef = useRef(null);
  const deleteDialogRef = useRef(null);
  const viewportRef = useRef(null);
  const imageRef = useRef(null);
  const cropUrlRef = useRef(null);
  const previewUrlRef = useRef(null);
  const dragRef = useRef(null);
  const [url, setUrl] = useState(null);
  const [cropSrc, setCropSrc] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dimensions, setDimensions] = useState(null);
  const [cropSize, setCropSize] = useState(DEFAULT_CROP_SIZE);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (cropSrc && !dialog.open) dialog.showModal();
    if (!cropSrc && dialog.open) dialog.close();
  }, [cropSrc]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (confirmDelete && !dialog.open) dialog.showModal();
    if (!confirmDelete && dialog.open) dialog.close();
  }, [confirmDelete]);

  useEffect(() => {
    if (file) return;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
  }, [file]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!cropSrc || !viewport) return;
    const observer = new ResizeObserver(([entry]) => setCropSize(entry.contentRect.width));
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [cropSrc]);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    if (cropUrlRef.current) URL.revokeObjectURL(cropUrlRef.current);
  }, []);

  const clearCrop = () => {
    if (cropUrlRef.current) URL.revokeObjectURL(cropUrlRef.current);
    cropUrlRef.current = null;
    setCropSrc(null);
    setDimensions(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    dragRef.current = null;
  };

  const cropScale = dimensions
    ? Math.max(cropSize / dimensions.width, cropSize / dimensions.height) * zoom
    : 1;
  const displayedWidth = dimensions ? dimensions.width * cropScale : 0;
  const displayedHeight = dimensions ? dimensions.height * cropScale : 0;

  const limitOffset = (x, y, nextZoom = zoom) => {
    if (!dimensions) return { x: 0, y: 0 };
    const scale = Math.max(cropSize / dimensions.width, cropSize / dimensions.height) * nextZoom;
    const maxX = Math.max(0, (dimensions.width * scale - cropSize) / 2);
    const maxY = Math.max(0, (dimensions.height * scale - cropSize) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  };

  const pick = (event) => {
    const selected = event.target.files[0];
    event.target.value = "";
    if (!selected) return;
    if (!types.includes(selected.type)) return onError("Use a JPG, PNG or WEBP image");
    if (selected.size > 5 * 1024 * 1024) return onError("Image must be under 5 MB");

    onError("");
    cropUrlRef.current = URL.createObjectURL(selected);
    setDimensions(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setCropSrc(cropUrlRef.current);
  };

  const startDrag = (event) => {
    if (!dimensions) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
  };

  const moveDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setOffset(limitOffset(drag.offsetX + event.clientX - drag.x, drag.offsetY + event.clientY - drag.y));
  };

  const finishDrag = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const cropAndSelect = () => {
    const image = imageRef.current;
    if (!image || !dimensions) return;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const context = canvas.getContext("2d");
    if (!context) {
      onError("Could not crop this image. Please try another one.");
      return;
    }

    const imageLeft = (cropSize - displayedWidth) / 2 + offset.x;
    const imageTop = (cropSize - displayedHeight) / 2 + offset.y;
    const sourceX = -imageLeft / cropScale;
    const sourceY = -imageTop / cropScale;
    const sourceSize = cropSize / cropScale;

    context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    canvas.toBlob((blob) => {
      if (!blob) {
        onError("Could not crop this image. Please try another one.");
        return;
      }

      const cropped = new File([blob], "avatar.webp", { type: "image/webp" });
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = URL.createObjectURL(cropped);
      setUrl(previewUrlRef.current);
      onChange(cropped);
      onError("");
      clearCrop();
    }, "image/webp", 0.9);
  };

  const removeSelected = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setUrl(null);
    onChange(null);
  };

  const confirmRemoval = async () => {
    if (file) {
      removeSelected();
      setConfirmDelete(false);
      return;
    }

    if (!current || !onDelete) {
      setConfirmDelete(false);
      return;
    }

    setDeleting(true);
    try {
      const deleted = await onDelete();
      if (deleted) setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const shown = file ? (url || current) : current;

  return (
    <>
      <div className="avatar-pick">
        <motion.button
          type="button"
          className="ring"
          whileHover={{ rotate: -5, scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => !disabled && ref.current.click()}
          disabled={disabled}
          aria-label="Choose profile photo"
        >
          {shown ? <img src={file && url ? url : getAvatarSrc(current)} alt="Your avatar preview" /> : <Camera size={28} />}
          <span className="plus"><Plus size={14} /></span>
        </motion.button>
        {shown && (
          <button
            type="button"
            className="avatar-remove"
            aria-label="Delete profile photo"
            title="Delete profile photo"
            onClick={() => setConfirmDelete(true)}
            disabled={disabled}
          >
            <X size={14} strokeWidth={3} />
          </button>
        )}
        <input ref={ref} type="file" accept={types.join(",")} hidden onChange={pick} />
        <div>
          <b>Profile photo</b>
          <small>
            Optional · JPG, PNG or WEBP · 5 MB
          </small>
        </div>
      </div>

      <dialog
        ref={deleteDialogRef}
        className="avatar-delete-dialog"
        aria-labelledby="avatar-delete-title"
        onCancel={(event) => {
          event.preventDefault();
          setConfirmDelete(false);
        }}
      >
        <h2 id="avatar-delete-title">Delete profile photo?</h2>
        <p>Are you sure you want to delete this profile photo?</p>
        <div className="avatar-crop-actions">
          <button type="button" className="avatar-crop-cancel" onClick={() => setConfirmDelete(false)} disabled={deleting}>
            No
          </button>
          <button type="button" className="avatar-delete-confirm" onClick={confirmRemoval} disabled={deleting}>
            {deleting ? "Deleting…" : "Yes, delete"}
          </button>
        </div>
      </dialog>

      <dialog
        ref={dialogRef}
        className="avatar-crop-dialog"
        aria-labelledby="avatar-crop-title"
        onCancel={(event) => {
          event.preventDefault();
          clearCrop();
        }}
      >
        <h2 id="avatar-crop-title">Crop profile photo</h2>
        <p>Drag the image to position it. Adjust the zoom to fit.</p>
        <div
          ref={viewportRef}
          className="avatar-crop-window"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          {cropSrc && (
            <img
              ref={imageRef}
              src={cropSrc}
              alt="Position your photo inside the circular crop"
              draggable="false"
              onLoad={(event) => {
                setDimensions({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                });
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              style={{
                width: displayedWidth,
                height: displayedHeight,
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
              }}
            />
          )}
        </div>
        <label className="avatar-crop-zoom">
          Zoom
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(event) => {
              const nextZoom = Number(event.target.value);
              setZoom(nextZoom);
              setOffset((current) => limitOffset(current.x, current.y, nextZoom));
            }}
            disabled={!dimensions}
          />
        </label>
        <div className="avatar-crop-actions">
          <button type="button" className="avatar-crop-cancel" onClick={clearCrop}>Cancel</button>
          <button type="button" className="avatar-crop-confirm" onClick={cropAndSelect} disabled={!dimensions}>
            Use photo
          </button>
        </div>
      </dialog>
    </>
  );
}

import { useEffect, useRef, useState } from "react";
import { ImagePlus, ChevronLeft, ChevronRight, X, Plus } from "lucide-react";
import { mediaUrl } from "../services/api";
import { formats, isVideo, useLimits, validateFile } from "../services/media";
import { Alert, Button } from "./UI";
import "./MediaPicker.css";

function Preview({ item }) {
  const ref = useRef();
  useEffect(() => {
    if (!item.file) return;
    const url = URL.createObjectURL(item.file);
    ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [item.file]);
  const src = item.file ? undefined : mediaUrl(item);
  return isVideo(item.file || item) ? (
    <video
      ref={ref}
      src={src}
      playsInline
      controls
      preload="metadata"
      aria-label="Video preview"
    />
  ) : (
    <img
      ref={ref}
      src={src}
      alt={item.file?.name || item.originalName || "Saved image"}
    />
  );
}
export default function MediaPicker({ items, onChange, disabled }) {
  const input = useRef(),
    counter = useRef(0);
  const [error, report] = useState(""),
    [over, drag] = useState(false);
  const { files, fileMB } = useLimits();
  function choose(selection) {
    if (disabled || !selection.length) return;
    const next = [...selection];
    if (items.length + next.length > files)
      return report("Keep up to " + files + " files. No files were added.");
    for (const file of next) {
      const issue = validateFile(file, fileMB);
      if (issue)
        return report(file.name + " — " + issue + " No files were added.");
    }
    report("");
    onChange([
      ...items,
      ...next.map((file) => ({ file, _id: "local:" + counter.current++ })),
    ]);
  }
  function move(i, direction) {
    const next = [...items];
    next.splice(i + direction, 0, ...next.splice(i, 1));
    onChange(next);
  }
  return (
    <section
      className="picker"
      aria-label="Story media"
      onDragOver={(e) => {
        e.preventDefault();
        drag(true);
      }}
      onDragLeave={() => drag(false)}
      onDrop={(e) => {
        e.preventDefault();
        drag(false);
        choose(e.dataTransfer.files);
      }}
    >
      <div className="between">
        <span className="label">Photos & videos</span>
        <small aria-live="polite">
          {items.length} / {files}
        </small>
      </div>
      <input
        ref={input}
        multiple
        hidden
        type="file"
        accept={formats.join(",")}
        onChange={(e) => {
          choose(e.target.files);
          e.target.value = "";
        }}
      />
      {items.length > 0 && (
        <ol>
          {items.map((item, i) => (
            <li key={item._id}>
              <div className="preview">
                <Preview item={item} />
                <Button
                  kind="icon"
                  className="remove"
                  disabled={disabled}
                  aria-label={"Remove attachment " + (i + 1)}
                  onClick={() => {
                    report("");
                    onChange(items.filter((a) => a !== item));
                  }}
                >
                  <X />
                </Button>
              </div>
              <div className="sequence">
                <small>
                  {i + 1} · {item.file ? "New" : "Saved"}
                </small>
                <Button
                  kind="icon"
                  disabled={disabled || i === 0}
                  aria-label={"Move attachment " + (i + 1) + " earlier"}
                  onClick={() => move(i, -1)}
                >
                  <ChevronLeft />
                </Button>
                <Button
                  kind="icon"
                  disabled={disabled || i === items.length - 1}
                  aria-label={"Move attachment " + (i + 1) + " later"}
                  onClick={() => move(i, 1)}
                >
                  <ChevronRight />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {items.length < files && (
        <button
          type="button"
          disabled={disabled}
          className={"drop " + (over ? "over" : "")}
          onClick={() => input.current.click()}
        >
          {items.length ? <Plus /> : <ImagePlus />}
          <span>
            {items.length ? "Add more files" : "Choose files or drop them here"}
          </span>
        </button>
      )}
      <small>
        JPG, PNG, GIF, WebP, MP4, WebM or MOV · {fileMB} MB per file
      </small>
      <Alert>{error}</Alert>
    </section>
  );
}

import { createElement, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, AlertCircle, LoaderCircle, RotateCw, X } from "lucide-react";

export function Button({
  to,
  kind = "",
  busy = false,
  children,
  className = "",
  disabled,
  type = "button",
  ...props
}) {
  const styles = "btn " + kind + " " + className;
  if (to)
    return (
      <Link to={to} className={styles} {...props}>
        {children}
      </Link>
    );
  return (
    <button
      type={type}
      className={styles}
      disabled={disabled || busy}
      aria-busy={busy}
      {...props}
    >
      {busy && <LoaderCircle className="spin" />}
      {children}
    </button>
  );
}
export function Field({
  label,
  hint,
  as: Control = "input",
  children,
  ...props
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {createElement(
        Control,
        { id, "aria-describedby": hint ? id + "hint" : undefined, ...props },
        children,
      )}
      {hint && <small id={id + "hint"}>{hint}</small>}
    </div>
  );
}
export function Avatar({ author }) {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden="true" className="avatar">
      {author?.avatar && failed !== author.avatar ? (
        <img
          src={author.avatar}
          alt=""
          onError={() => setFailed(author.avatar)}
        />
      ) : (
        Array.from(author?.username || "M")[0]?.toUpperCase()
      )}
    </span>
  );
}
export function Badge({ children }) {
  return <span className="badge">{children}</span>;
}
export function Tip({ label, children }) {
  return (
    <span className="tip">
      {children}
      <span aria-hidden="true">{label}</span>
    </span>
  );
}
export function Tabs({ items, value, onChange, label }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {items.map(([key, name]) => (
        <button
          type="button"
          key={key}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
export function Alert({ children }) {
  return children ? (
    <p className="alert" role="alert">
      <AlertCircle />
      {children}
    </p>
  ) : null;
}
export function State({ title, error, retry, children }) {
  return (
    <div className="status" role={error ? "alert" : "status"}>
      {error ? <AlertCircle /> : <BookOpen />}
      <h2>{title || "Something went wrong"}</h2>
      {error && <p>{error}</p>}
      {children}
      {retry && (
        <Button kind="outline" onClick={retry}>
          <RotateCw /> Try again
        </Button>
      )}
    </div>
  );
}
export function Skeleton({ cards = false }) {
  return (
    <div
      className={cards ? "grid skeleton" : "sheet skeleton"}
      role="status"
      aria-label="Loading stories"
    >
      {Array.from({ length: cards ? 3 : 1 }, (_, i) => (
        <div key={i}>
          <i />
          <i />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}
export function Modal({ title, close, children, busy }) {
  const dialog = useRef(null),
    id = useId();
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="between">
        <h2 id={id}>{title}</h2>
        <Button
          kind="icon"
          disabled={busy}
          aria-label="Close dialog"
          onClick={close}
        >
          <X />
        </Button>
      </div>
      {children}
    </dialog>
  );
}
export function Confirm({
  title,
  close,
  action,
  confirm,
  busy,
  error,
  children,
}) {
  return (
    <Modal title={title} close={close} busy={busy}>
      <p>{children}</p>
      <Alert>{error}</Alert>
      <div className="actions">
        <Button kind="outline" disabled={busy} onClick={close}>
          Cancel
        </Button>
        <Button kind="danger" busy={busy} onClick={action}>
          {confirm}
        </Button>
      </div>
    </Modal>
  );
}
export function Toast() {
  const [message, set] = useState("");
  useEffect(() => {
    let timer;
    function show(e) {
      set(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => set(""), 4200);
    }
    window.addEventListener("memoire-notice", show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("memoire-notice", show);
    };
  }, []);
  return (
    <div role="status" className="toast">
      {message && (
        <div>
          {message}
          <button aria-label="Dismiss message" onClick={() => set("")}>
            <X />
          </button>
        </div>
      )}
    </div>
  );
}

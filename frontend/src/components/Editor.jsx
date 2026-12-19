import { useEffect, useRef, useState } from "react";
import { useBlocker, useNavigate } from "react-router-dom";
import { ArrowLeft, Feather } from "lucide-react";
import API, { requestError } from "../services/api";
import { list, notify, useResource, words, minutes } from "../services/stories";
import { Button, Field, Confirm, Alert } from "./UI";

import "./Editor.css";

import MediaPicker from "./MediaPicker";
import { attachments, appendGallery } from "../services/media";

export default function Editor({ post, initialJourney }) {
  const nav = useNavigate();
  const journeys = useResource("/journeys");
  const options = list(journeys.data, "journeys");
  const [title, setTitle] = useState(post?.title || ""),
    [content, write] = useState(post?.content || "");
  const [journey, select] = useState(initialJourney),
    [name, setName] = useState("");
  const [privacy, visibility] = useState(post?.privacy || "public");
  const [items, setItems] = useState(() => attachments(post));
  const changedMedia =
    items.map((a) => a._id).join(",") !==
    attachments(post)
      .map((a) => a._id)
      .join(",");
  const moment = !initialJourney;
  const [busy, wait] = useState(false),
    [error, report] = useState(""),
    [progress, setProgress] = useState(0);
  const saved = useRef(false);
  const problem = useRef();
  useEffect(() => {
    if (error) problem.current?.scrollIntoView({ block: "center" });
  }, [error]);
  const feedback = error ? (
    <div ref={problem}>
      <Alert>{error}</Alert>
    </div>
  ) : null;
  const dirty =
    title !== (post?.title || "") ||
    content !== (post?.content || "") ||
    journey !== initialJourney ||
    name !== "" ||
    privacy !== (post?.privacy || "public") ||
    changedMedia;
  const blocker = useBlocker(
    ({ nextLocation }) =>
      dirty && !saved.current && !nextLocation.state?.signedOut,
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      if (!saved.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const target = options.find((j) => j._id === journey);
  const editing = Boolean(post);
  const leavingPrivate =
    editing &&
    initialJourney &&
    initialJourney !== journey &&
    options.find((item) => item._id === initialJourney)?.isPublic === false;
  const cancel = editing
    ? "/post/" + post._id
    : initialJourney && initialJourney !== "new"
      ? "/journeys/" + initialJourney
      : "/profile";
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!title.trim() || !content.trim())
      return report("Add a title and some words before saving.");
    if (journey === "new" && !name.trim())
      return report("Give the new journey a name.");
    if (
      journey &&
      journey !== "new" &&
      !target &&
      (!editing || journey !== initialJourney)
    )
      return report("Select an available journey or choose Standalone moment.");
    const body = new FormData();
    body.append("title", title.trim());
    body.append("content", content.trim());
    body.append("privacy", privacy);
    if (!editing || initialJourney !== journey) {
      if (journey === "new") body.append("newJourneyName", name.trim());
      else body.append("journeyId", journey);
      body.append("isStandalone", String(!journey));
    }
    if (changedMedia) appendGallery(body, items, post?.mediaVersion);
    wait(true);
    report("");
    setProgress(0);
    try {
      const config = {
        onUploadProgress: ({ loaded, total }) => {
          if (total) setProgress(Math.round((loaded / total) * 100));
        },
      };
      const { data } = editing
        ? await API.put("/posts/" + post._id, body, config)
        : await API.post("/posts", body, config);
      saved.current = true;
      nav("/post/" + data.post._id, { replace: true });
      notify(
        editing
          ? "Changes saved."
          : privacy === "private" || target?.isPublic === false
            ? "Moment saved privately."
            : "Moment published.",
      );
    } catch (err) {
      report(
        requestError(
          err,
          "Couldn’t save this moment. Your writing is still here.",
        ),
      );
      wait(false);
    }
  }
  const publishButton = (
    <Button type="submit" busy={busy} disabled={busy}>
      {!busy && <Feather />}
      {busy
        ? items.some((a) => a.file) && progress < 100
          ? "Uploading " + progress + "%"
          : "Saving…"
        : editing
          ? "Save changes"
          : privacy === "private" || target?.isPublic === false
            ? "Save privately"
            : journey
              ? "Publish entry"
              : "Publish moment"}
    </Button>
  );
  return (
    <form
      className={"wrap editor" + (moment ? " moment-editor" : "")}
      onSubmit={submit}
    >
      <div className="between editor-head">
        <button
          className="link"
          type="button"
          disabled={busy}
          onClick={() => nav(cancel)}
        >
          <ArrowLeft />
          Cancel
        </button>
        {moment && <h1>{editing ? "Edit moment" : "Write a moment"}</h1>}
        <span className="meta">
          {words(content)} words · {minutes(content)} min read
        </span>
        {moment && publishButton}
      </div>
      {moment && feedback}
      <div className="desk">
        <section className="paper">
          {moment ? (
            <div className="between">
              <label className="kicker" htmlFor="moment-title">
                Title
              </label>
              <small>{title.length} / 150</small>
            </div>
          ) : (
            <h1 className="kicker">
              {editing
                ? journey
                  ? "Edit entry"
                  : "Edit moment"
                : journey
                  ? "New journey entry"
                  : "New moment"}
            </h1>
          )}
          <textarea
            id="moment-title"
            rows={1}
            className="headline"
            aria-label="Moment title"
            placeholder={moment ? "Title your moment" : "Give it a title"}
            value={title}
            maxLength={150}
            required
            disabled={busy}
            onChange={(e) => setTitle(e.target.value.replace(/[\r\n]/g, " "))}
          />
          {moment && (
            <div className="between writing-rule">
              <label className="kicker" htmlFor="story-content">
                Your story
              </label>
            </div>
          )}
          <textarea
            id="story-content"
            className="manuscript"
            aria-label="Story content"
            placeholder="Start with what you remember…"
            required
            value={content}
            disabled={busy}
            onChange={(e) => write(e.target.value)}
          />
        </section>
        <aside className="settings stack">
          {!moment && <h2>Story settings</h2>}
          <div className="preferences">
            <Field
              as="select"
              label="Collection"
              value={journey}
              disabled={
                busy ||
                (editing &&
                  Boolean(initialJourney) &&
                  (journeys.loading || Boolean(journeys.error)))
              }
              onChange={(e) => {
                // An entry can inherit privacy from its original collection.
                if (
                  editing &&
                  options.find((item) => item._id === journey)?.isPublic ===
                    false &&
                  privacy === "public"
                )
                  visibility("private");
                select(e.target.value);
                report("");
              }}
            >
              <option value="">Standalone moment</option>
              {!editing && <option value="new">Start a new journey</option>}
              {journey && journey !== "new" && !target && (
                <option value={journey}>
                  {post?.journey?.title ||
                    (journeys.loading
                      ? "Loading journey…"
                      : "Unavailable journey")}
                </option>
              )}
              {options.map((j) => (
                <option value={j._id} key={j._id}>
                  {j.title}
                </option>
              ))}
            </Field>
            {journeys.loading && <small role="status">Loading journeys…</small>}
            {journeys.error && (
              <div>
                <Alert>{journeys.error}</Alert>
                <button type="button" className="link" onClick={journeys.retry}>
                  Retry journeys
                </button>
              </div>
            )}
            {journey === "new" && (
              <Field
                label="Journey title"
                placeholder="Name your journey"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
                disabled={busy}
              />
            )}
            <Field
              as="select"
              label="Visibility"
              value={privacy}
              disabled={busy}
              onChange={(e) => visibility(e.target.value)}
              hint={
                leavingPrivate &&
                privacy === "public" &&
                target?.isPublic !== false
                  ? "Moving this entry out of its private journey will make it public."
                  : target?.isPublic === false
                    ? "This journey is private. Public moments will be visible if the journey becomes public."
                    : privacy === "private"
                      ? "Only you can open this moment. Anyone with a direct media link can view the file."
                      : undefined
              }
            >
              <option value="public">Everyone</option>
              <option value="private">Only me</option>
              {post?.privacy === "followers" && (
                <option value="followers">
                  Followers (currently only you)
                </option>
              )}
            </Field>
          </div>
          <MediaPicker items={items} onChange={setItems} disabled={busy} />
          {!moment && feedback}
          {busy && items.some((a) => a.file) && (
            <div role="status">
              <small>
                {progress === 100
                  ? "Processing files…"
                  : "Uploading " + progress + "%"}
              </small>
              <progress value={progress} max="100" />
            </div>
          )}
          {!moment && publishButton}
        </aside>
      </div>
      {blocker.state === "blocked" && (
        <Confirm
          title="Discard your writing?"
          close={() => blocker.reset()}
          action={() => blocker.proceed()}
          busy={busy}
          confirm="Discard changes"
        >
          You have unsaved changes. Leaving this page will discard them.
        </Confirm>
      )}
    </form>
  );
}

import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  MessageCircle,
  BookOpen,
  Lock,
  ArrowUpRight,
  PenLine,
  Play,
  Quote,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Avatar, Badge, Button, Tip } from "./UI";
import API, { mediaUrl, requestError } from "../services/api";
import {
  date,
  minutes,
  likes,
  comments,
  mine,
  notify,
  signedIn,
} from "../services/stories";
import { attachments, isVideo } from "../services/media";
import "./Stories.css";

export function Media({ media, title, eager = false, preview = false }) {
  const url = mediaUrl(media),
    [failed, set] = useState("");
  if (!url) return null;
  if (failed === url) return <p className="media-error">Media unavailable</p>;
  if (isVideo(media))
    return (
      <div className="film">
        <video
          aria-label={title}
          controls={!preview}
          playsInline
          preload={preview ? "none" : "metadata"}
          poster={
            preview &&
            url.includes("res.cloudinary.com/") &&
            url.includes("/video/upload/")
              ? url.replace(/\.[^./]+$/, ".jpg")
              : undefined
          }
          src={url}
          onError={() => set(url)}
        />
        {preview && <Play />}
      </div>
    );
  return (
    <img
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      src={url}
      alt={title || "Story image"}
      onError={() => set(url)}
    />
  );
}
export function Byline({ author, children }) {
  return (
    <div className="byline">
      <Avatar author={author} />
      <div>
        <strong>{author?.username || "Anonymous"}</strong>
        <div className="meta">{children}</div>
      </div>
    </div>
  );
}
export function Like({ post, onChange }) {
  const [busy, set] = useState(false);
  const active = post.likes?.some(mine);
  async function toggle() {
    if (!signedIn()) return notify("Sign in to like a moment.");
    set(true);
    try {
      const { data } = await API.put("/posts/" + post._id + "/like");
      const others = (post.likes || []).filter((id) => !mine(id));
      onChange({
        ...post,
        likesCount: data.likesCount,
        likes: data.liked
          ? [...others, localStorage.getItem("userId")]
          : others,
      });
    } catch (err) {
      notify(requestError(err, "Couldn’t update your like."));
    } finally {
      set(false);
    }
  }
  return (
    <button
      className="like"
      aria-label={
        (active ? "Unlike" : "Like") + " this moment, " + likes(post) + " likes"
      }
      aria-pressed={!!active}
      disabled={busy}
      onClick={toggle}
    >
      <Heart fill={active ? "currentColor" : "none"} />
      {likes(post)}
    </button>
  );
}

export function StoryCard({ post, onChange, own = false, tag }) {
  const path = "/post/" + post._id;
  if (post.locked)
    return (
      <article className="story locked">
        <Lock />
        <Parent journey={post.journey} />
        <h3>{post.title}</h3>
        <p>Sign in to read beyond the latest three moments.</p>
        <Button kind="outline small" to="/login">
          Sign in to read
        </Button>
      </article>
    );
  const media = mediaUrl(post.media);
  const author = post.author;
  return (
    <article className={"story" + (media ? " illustrated" : "")}>
      {media ? <Gallery post={post} preview /> : null}
      <div className="story-text">
        {own ? (
          <div className="between">
            <span className="meta">{date(post.createdAt, true)}</span>
            <Badge>
              {post.privacy === "private"
                ? "Only me"
                : post.privacy === "followers"
                  ? "Followers"
                  : "Public"}
            </Badge>
          </div>
        ) : (
          <Byline author={author}>
            {date(post.createdAt, true)} · {minutes(post.content)} min read
          </Byline>
        )}
        <Parent journey={post.journey} />{" "}
        <h3>
          <Link to={path}>{post.title}</Link>
        </h3>
        <p>{post.content}</p>
        {tag && post.ai?.tags?.length > 0 && (
          <div className="taglist">
            {post.ai.tags.slice(0, 4).map((t) => (
              <button key={t} onClick={() => tag(t)}>
                #{t}
              </button>
            ))}
          </div>
        )}
        <div className="story-end">
          {own ? (
            <span>
              <Heart />
              {likes(post)}
            </span>
          ) : (
            <Like post={post} onChange={onChange} />
          )}
          <Link
            to={path + "#comments"}
            state={{ focusComments: true }}
            aria-label={comments(post) + " comments"}
          >
            <MessageCircle />
            {comments(post)}
          </Link>
          {own && (
            <Tip label="Edit">
              <Link
                to={"/edit/" + post._id}
                className="icon"
                aria-label={"Edit " + post.title}
              >
                <PenLine />
              </Link>
            </Tip>
          )}
          <Link className="link" to={path}>
            Read <ArrowUpRight />
          </Link>
        </div>
      </div>
    </article>
  );
}
export function JourneyCard({ journey, entries, own = false }) {
  const path = "/journeys/" + journey._id;
  const cover =
    journey.coverImage || entries.find((e) => mediaUrl(e.media))?.media;
  const count = journey.momentCount ?? entries.length;
  return (
    <article className="story journey-tile">
      <Link className="crop" to={path} aria-label={"Open " + journey.title}>
        {cover ? (
          <Media media={cover} title={journey.title} preview />
        ) : (
          <img src="/hill.webp" loading="lazy" alt="" />
        )}
      </Link>
      <div className="story-text">
        <div className="between">
          <Badge>
            <BookOpen />
            {count} {count === 1 ? "moment" : "moments"}
          </Badge>
          {own && journey.isPublic === false && (
            <Lock aria-label="Private journey" />
          )}
        </div>
        <h3>
          <Link to={path}>{journey.title}</Link>
        </h3>
        <p>
          {journey.description ||
            entries.at(-1)?.content ||
            (count
              ? "Explore the timeline."
              : "The first page is still waiting.")}
        </p>
        <div className="story-end">
          <small>
            {own ? (
              date(journey.createdAt, true)
            ) : (
              <span className="row">
                <Avatar author={journey.owner} />
                {journey.owner?.username}
              </span>
            )}
          </small>
          <Link to={path} className="link">
            Open journey <ArrowUpRight />
          </Link>
        </div>
      </div>
    </article>
  );
}
export function Spotlight({ post }) {
  return (
    <article
      className={"spotlight " + (!mediaUrl(post.media) ? "text-only" : "")}
    >
      {mediaUrl(post.media) ? <Gallery post={post} preview /> : <Quote />}
      <div className="stack">
        <span className="kicker">Featured moment</span>
        <Parent journey={post.journey} />
        <h2>
          <Link to={"/post/" + post._id}>{post.title}</Link>
        </h2>
        <p>{post.content}</p>
        <div className="between">
          <Byline author={post.author}>
            {date(post.createdAt, true)} · {minutes(post.content)} min read
          </Byline>
          <Link className="link" to={"/post/" + post._id}>
            Read story <ArrowUpRight />
          </Link>
        </div>
      </div>
    </article>
  );
}

function Parent({ journey }) {
  if (!journey?._id) return null;
  return (
    <Link className="collection" to={"/journeys/" + journey._id}>
      <BookOpen />
      Part of {journey.title} <ArrowUpRight />
    </Link>
  );
}
export function Gallery({ post, preview = false, eager = false }) {
  const items = attachments(post),
    [position, set] = useState(0);
  if (!items.length) return null;
  const index = position % items.length;
  const current = (
    <Media
      key={items[index]._id}
      title={post.title}
      media={items[index]}
      preview={preview}
      eager={eager}
    />
  );
  const frame = preview ? (
    <Link
      to={"/post/" + post._id}
      className="crop"
      aria-label={"Open " + post.title}
    >
      {current}
    </Link>
  ) : (
    current
  );
  if (items.length === 1) return frame;
  const move = (step) => set((index + step + items.length) % items.length);
  return (
    <div
      className={"gallery" + (preview ? " compact" : "")}
      role="group"
      aria-label={post.title + " gallery"}
    >
      {frame}
      <div className="gallery-controls">
        <button aria-label="Previous attachment" onClick={() => move(-1)}>
          <ChevronLeft />
        </button>
        <span aria-live="polite">
          {index + 1} / {items.length}
        </span>
        <button aria-label="Next attachment" onClick={() => move(1)}>
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}

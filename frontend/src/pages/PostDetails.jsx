import { useEffect, useRef, useState } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  PenLine,
  Trash2,
  MessageCircle,
  Send,
  BookOpen,
} from "lucide-react";
import {
  Button,
  Confirm,
  State,
  Skeleton,
  Tip,
  Alert,
  Avatar,
  Badge,
} from "../components/UI";
import { Byline, Like, Gallery } from "../components/Stories";
import {
  date,
  minutes,
  mine,
  notify,
  signedIn,
  useResource,
} from "../services/stories";
import API, { getUser, mediaUrl, requestError } from "../services/api";
import "./PostDetails.css";

function Comments({ post, update }) {
  const [draft, set] = useState(""),
    [busy, wait] = useState(false),
    [error, report] = useState(""),
    [remove, ask] = useState(null);
  const { hash, state } = useLocation();
  const area = useRef();
  const comments = post.comments || [];
  useEffect(() => {
    if (hash === "#comments" || state?.focusComments) {
      area.current.scrollIntoView();
      area.current.focus({ preventScroll: true });
    }
  }, [hash, state]);
  async function add(e) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    wait(true);
    report("");
    try {
      const { data } = await API.post("/posts/" + post._id + "/comments", {
        text: draft.trim(),
      });
      update((old) => ({
        ...old,
        comments: [...(old.comments || []), data.comment],
      }));
      set("");
      notify("Comment posted.");
    } catch (err) {
      report(requestError(err, "Couldn’t post your comment."));
    } finally {
      wait(false);
    }
  }
  async function discard() {
    wait(true);
    report("");
    try {
      await API.delete("/posts/" + post._id + "/comments/" + remove);
      update((old) => ({
        ...old,
        comments: old.comments.filter((c) => c._id !== remove),
      }));
      ask(null);
      notify("Comment deleted.");
    } catch (err) {
      report(requestError(err, "Couldn’t delete the comment."));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="comments" id="comments" tabIndex={-1} ref={area}>
      <h2>
        Comments <span>{comments.length}</span>
      </h2>
      {signedIn() ? (
        <form onSubmit={add} className="reply">
          <Avatar author={getUser()} />
          <div>
            <textarea
              aria-label="Write a comment"
              placeholder="What stayed with you?"
              maxLength={1000}
              value={draft}
              disabled={busy}
              onChange={(e) => set(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                  e.currentTarget.form.requestSubmit();
              }}
            />
            <div className="between">
              <small>{draft.length} / 1000</small>
              <Button
                type="submit"
                kind="small"
                busy={!remove && busy}
                disabled={!draft.trim() || busy}
              >
                <Send />
                Post comment
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="between prompt">
          <p>Sign in to join the conversation.</p>
          <Button to="/login">Sign in</Button>
        </div>
      )}
      {!remove && <Alert>{error}</Alert>}
      {!comments.length ? (
        <p className="no-comments">
          No comments yet. Be the first to share a thought.
        </p>
      ) : (
        comments.map((c) => (
          <article className="comment" key={c._id}>
            <Avatar author={c.user} />
            <div>
              <div className="between">
                <div className="row">
                  <strong>{c.user?.username || "Anonymous"}</strong>
                  <small>{date(c.createdAt, true)}</small>
                </div>
                {mine(c.user) && (
                  <Tip label="Delete comment">
                    <Button
                      kind="icon"
                      aria-label="Delete comment"
                      disabled={busy}
                      onClick={() => {
                        report("");
                        ask(c._id);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </Tip>
                )}
              </div>
              <p>{c.text}</p>
            </div>
          </article>
        ))
      )}
      {remove && (
        <Confirm
          title="Delete comment?"
          close={() => {
            ask(null);
            report("");
          }}
          action={discard}
          busy={busy}
          error={error}
          confirm="Delete comment"
        >
          Your comment will be permanently removed.
        </Confirm>
      )}
    </section>
  );
}

export default function PostDetails() {
  const { id } = useParams(),
    nav = useNavigate();
  const {
    data: post,
    loading,
    error,
    retry,
    update,
  } = useResource("/posts/" + id);
  const [confirm, ask] = useState(false),
    [busy, wait] = useState(false),
    [problem, report] = useState("");
  if (loading) return <Skeleton />;
  if (error || !post)
    return (
      <State title="Moment unavailable" error={error} retry={retry}>
        {!signedIn() && (
          <Link to="/login" className="link">
            Sign in to read beyond the latest three stories
          </Link>
        )}
        <Link className="link" to="/blogs">
          Back to Explore
        </Link>
      </State>
    );
  const owner = mine(post.author),
    parent = post.journey;
  async function remove() {
    wait(true);
    try {
      await API.delete("/posts/" + id);
      nav(parent ? "/journeys/" + parent._id : "/profile", { replace: true });
      notify("Moment deleted.");
    } catch (err) {
      report(requestError(err, "Couldn’t delete the moment."));
      wait(false);
    }
  }
  return (
    <div className="reader section">
      <article>
        <header className="sheet stack">
          <div className="between">
            {parent ? (
              <Link to={"/journeys/" + parent._id} className="link">
                <BookOpen />
                View full journey · {parent.title}
              </Link>
            ) : (
              <Link to={owner ? "/profile" : "/blogs"} className="link">
                <ArrowLeft />
                {owner ? "My moments" : "Explore"}
              </Link>
            )}
            {owner && (
              <div className="row">
                <Button kind="outline small" to={"/edit/" + id}>
                  <PenLine />
                  Edit
                </Button>
                <Tip label="Delete moment">
                  <Button
                    kind="icon"
                    aria-label="Delete moment"
                    onClick={() => ask(true)}
                  >
                    <Trash2 />
                  </Button>
                </Tip>
              </div>
            )}
          </div>
          <h1>{post.title}</h1>
          <div className="between">
            <Byline author={post.author}>
              {date(post.createdAt)} · {minutes(post.content)} min read
            </Byline>
            {post.privacy !== "public" && post.privacy && (
              <Badge>
                {post.privacy === "private" ? "Only me" : "Followers"}
              </Badge>
            )}
          </div>
        </header>
        {mediaUrl(post.media) && (
          <figure className="cover">
            <Gallery post={post} eager />
          </figure>
        )}
        <div className="prose sheet">
          {post.content.split(/\n\s*\n/).map((para, index) => (
            <p key={index}>{para}</p>
          ))}
        </div>
        <div className="sheet reactions">
          <Like
            post={post}
            onChange={(next) =>
              update((old) => ({
                ...old,
                likes: next.likes,
                likesCount: next.likesCount,
              }))
            }
          />
          <a className="link" href="#comments">
            <MessageCircle />
            {post.comments?.length || 0} comments
          </a>
        </div>
      </article>
      <div className="sheet">
        <Comments post={post} update={update} />
      </div>
      {confirm && (
        <Confirm
          title="Delete this moment?"
          confirm="Delete moment"
          action={remove}
          close={() => ask(false)}
          error={problem}
          busy={busy}
        >
          This removes the story, its attachment and all comments. You can’t
          undo this action.
        </Confirm>
      )}
    </div>
  );
}

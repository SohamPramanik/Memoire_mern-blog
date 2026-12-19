import { useState, useRef, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Feather, Menu, X, LogOut, PenLine, ChevronDown } from "lucide-react";
import { clearSession, getUser } from "../services/api";
import { signedIn } from "../services/stories";
import { Avatar, Button, Confirm } from "./UI";
import "./NavBar.css";

function Brand() {
  return (
    <Link to="/" className="brand">
      <Feather />
      Memoire
    </Link>
  );
}
export function Footer() {
  return (
    <footer>
      <div className="wrap between">
        <Brand />
        <div className="row">
          <Link to="/blogs">Explore</Link>
          <a href="https://www.instagram.com/iam_sohxm/">Instagram</a>
          <a href="https://www.linkedin.com/in/soham-pramanik/">LinkedIn</a>
          <a href="https://github.com/SohamPramanik">GitHub</a>
        </div>
      </div>
      <div className="wrap credits">
        <span>
          © {new Date().getFullYear()} Soham Pramanik. All rights reserved.
        </span>
        <span>Designed, developed, and maintained by Soham Pramanik.</span>
        <small>
          Copyright covers Memoire’s platform and design. Stories and media
          belong to their creators.
        </small>
      </div>
    </footer>
  );
}
export default function NavBar() {
  const [user, refresh] = useState(getUser);
  useEffect(() => {
    const sync = () => refresh(getUser());
    window.addEventListener("storage", sync);
    window.addEventListener("auth-change", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("auth-change", sync);
    };
  }, []);
  const menu = useRef();
  const logged = signedIn(),
    [open, toggle] = useState(false),
    [logout, ask] = useState(false),
    nav = useNavigate(),
    location = useLocation(),
    header = useRef(),
    trigger = useRef();
  useEffect(() => {
    const outside = (e) => {
      if (
        !menu.current?.contains(e.target) &&
        !trigger.current?.contains(e.target)
      )
        toggle(false);
    };
    const escape = (e) => {
      if (e.key === "Escape" && open) {
        toggle(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const links = (
    <>
      <NavLink
        to="/"
        className={location.pathname === "/home" ? "active" : undefined}
      >
        Home
      </NavLink>
      <NavLink to="/blogs">Explore</NavLink>
    </>
  );
  return (
    <header
      className="mast"
      ref={header}
      onBlur={(e) => {
        if (e.relatedTarget && !header.current.contains(e.relatedTarget))
          toggle(false);
      }}
    >
      <div className="wrap mast-inner">
        <Brand />
        <nav aria-label="Main">{links}</nav>
        <div className="row account">
          {logged ? (
            <Button to="/create">
              <PenLine />
              Write
            </Button>
          ) : (
            <>
              <Link className="signin" to="/login">
                Sign in
              </Link>
              <Button to="/register">Get started</Button>
            </>
          )}
          <button
            ref={trigger}
            className={"menu-trigger " + (logged ? "personal" : "")}
            aria-label="Account and navigation"
            aria-expanded={open}
            onKeyDown={(e) => {
              if (["ArrowDown", "ArrowUp"].includes(e.key)) {
                e.preventDefault();
                toggle(true);
                requestAnimationFrame(() => {
                  const items = menu.current?.querySelectorAll("a,button");
                  if (!items?.length) return;
                  const index = e.key === "ArrowDown" ? 0 : items.length - 1;
                  items[index].focus();
                });
              }
            }}
            onClick={() => toggle(!open)}
          >
            {logged ? (
              <>
                <Avatar author={user} />
                <ChevronDown />
              </>
            ) : open ? (
              <X />
            ) : (
              <Menu />
            )}
          </button>
        </div>
        {open && (
          <nav
            className="popover"
            ref={menu}
            onKeyDown={(e) => {
              const items = [...e.currentTarget.querySelectorAll("a,button")];
              const i = items.indexOf(e.target);
              const next = {
                ArrowDown: i + 1,
                ArrowUp: i - 1,
                Home: 0,
                End: items.length - 1,
              }[e.key];
              if (typeof next === "number") {
                e.preventDefault();
                items[(next + items.length) % items.length].focus();
              }
            }}
            aria-label="Menu"
            onClick={() => toggle(false)}
          >
            {links}
            {logged ? (
              <>
                <NavLink to="/profile">My profile</NavLink>
                <button onClick={() => ask(true)}>
                  <LogOut /> Sign out
                </button>
              </>
            ) : (
              <NavLink to="/login">Sign in</NavLink>
            )}
          </nav>
        )}
      </div>
      {logout && (
        <Confirm
          title="Sign out?"
          confirm="Sign out"
          close={() => ask(false)}
          action={() => {
            // Leave protected routes before publishing the auth change.
            nav("/", {
              replace: true,
              flushSync: true,
              state: { signedOut: true },
            });
            clearSession();
          }}
        >
          You’ll need to sign in again to write or comment. Any unsaved work
          will be lost.
        </Confirm>
      )}
    </header>
  );
}

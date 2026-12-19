import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { Alert, Button, Field } from "./UI";
import "./AuthForm.css";
export default function AuthForm({
  register,
  values,
  onChange,
  onSubmit,
  error,
  busy,
}) {
  const [visible, show] = useState(false);
  return (
    <div className="auth wrap">
      <div className="auth-art">
        <img src="/coast.webp" alt="" />
      </div>
      <form
        onSubmit={onSubmit}
        className="stack"
        aria-label={register ? "Create account" : "Sign in"}
      >
        <div>
          <span className="kicker">Memoire</span>
          <h1>
            {register ? (
              <>
                Begin your <em>story.</em>
              </>
            ) : (
              <>
                Welcome <em>back.</em>
              </>
            )}
          </h1>
          <p>
            {register
              ? "Create a space for your moments and journeys."
              : "Sign in to pick up where you left off."}
          </p>
        </div>
        {register && (
          <Field
            name="username"
            label="Username"
            placeholder="Choose a username"
            autoComplete="username"
            value={values.username}
            required
            minLength={3}
            maxLength={30}
            onChange={onChange}
          />
        )}
        <Field
          name="email"
          label="Email address"
          type="email"
          placeholder="you@example.com"
          required
          autoComplete={register ? "email" : "username"}
          value={values.email}
          onChange={onChange}
        />
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="password">
            <input
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete={register ? "new-password" : "current-password"}
              placeholder={
                register ? "At least 8 characters" : "Enter your password"
              }
              minLength={register ? 8 : undefined}
              value={values.password}
              onChange={onChange}
              required
            />
            <button
              className="icon"
              type="button"
              onClick={() => show(!visible)}
              aria-label={visible ? "Hide password" : "Show password"}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </div>
        <Alert>{error}</Alert>
        <Button type="submit" busy={busy}>
          {register
            ? busy
              ? "Creating account…"
              : "Create account"
            : busy
              ? "Signing in…"
              : "Sign in"}
          {!busy && <ArrowRight />}
        </Button>
        <p>
          {register ? "Already have an account?" : "New to Memoire?"}{" "}
          <Link className="link" to={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </form>
    </div>
  );
}

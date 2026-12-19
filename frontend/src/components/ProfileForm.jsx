import { useEffect, useState, useRef } from "react";
import { Camera } from "lucide-react";
import { Modal, Button, Avatar, Alert, Field } from "./UI";
import API, { requestError } from "../services/api";
import { formats, validateFile, useLimits } from "../services/media";
import { notify } from "../services/stories";

export default function ProfileForm({ user, close, onSave }) {
  const input = useRef();
  const { avatarMB } = useLimits();
  const [name, rename] = useState(user.username),
    [file, choose] = useState(null),
    [avatar, show] = useState(user.avatar),
    [busy, wait] = useState(false),
    [error, report] = useState("");
  useEffect(
    () => () => {
      if (avatar?.startsWith("blob:")) URL.revokeObjectURL(avatar);
    },
    [avatar],
  );
  function photo(next) {
    const issue = next && validateFile(next, avatarMB, true);
    if (issue) return report(issue);
    choose(next);
    show(next ? URL.createObjectURL(next) : "");
    report("");
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const username = name.trim().normalize("NFC");
    if (
      username.length < 3 ||
      username.length > 30 ||
      Array.from(username).some((c) => c.charCodeAt(0) < 32)
    )
      return report("Choose a username with 3–30 characters.");
    const body = new FormData();
    body.append("username", username);
    if (file) body.append("avatar", file);
    else if (!avatar && user.avatar) body.append("removeAvatar", "true");
    wait(true);
    report("");
    try {
      const { data } = await API.put("/auth/me", body);
      onSave(data.user);
      notify("Profile updated.");
    } catch (err) {
      report(requestError(err, "Couldn’t save your profile."));
      wait(false);
    }
  }
  return (
    <Modal title="Edit profile" close={close} busy={busy}>
      <form className="stack" onSubmit={submit}>
        <div className="row photo-editor">
          <Avatar author={{ avatar, username: name }} />
          <div>
            <input
              ref={input}
              hidden
              type="file"
              accept={formats.filter((t) => t.startsWith("image/")).join(",")}
              onChange={(e) => {
                if (e.target.files.length) photo(e.target.files[0]);
                e.target.value = "";
              }}
            />
            <Button
              kind="small outline"
              disabled={busy}
              onClick={() => input.current.click()}
            >
              <Camera />
              {avatar ? "Change photo" : "Upload photo"}
            </Button>
            {avatar && (
              <button
                className="link"
                type="button"
                disabled={busy}
                onClick={() => photo(null)}
              >
                Remove photo
              </button>
            )}
          </div>
        </div>
        <small>JPG, PNG, WebP or GIF · Up to {avatarMB} MB</small>
        <Field
          label="Username"
          autoComplete="username"
          name="username"
          value={name}
          onChange={(e) => rename(e.target.value)}
          disabled={busy}
          hint="3–30 characters"
          required
        />
        <Alert>{error}</Alert>
        <div className="row">
          <Button kind="outline" disabled={busy} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" busy={busy}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

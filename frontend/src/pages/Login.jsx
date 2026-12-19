import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthForm from "../components/AuthForm";

import API, { requestError } from "../services/api";
import { notify } from "../services/stories";

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() =>
    new URLSearchParams(window.location.search).has("expired")
      ? "Your session has ended. Please sign in again."
      : "",
  );

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");

    if (!formData.email || !formData.password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await API.post("/auth/login", formData);

      const { token, user } = response.data;
      if (!token || !user?.id) throw new Error("Invalid session.");
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("userId", user.id);
      window.dispatchEvent(new Event("auth-change"));

      navigate("/profile", { replace: true });
      notify("Welcome back, " + user.username + ".");
    } catch (err) {
      setError(requestError(err, "Login failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthForm
      values={formData}
      onChange={handleChange}
      onSubmit={handleSubmit}
      error={error}
      busy={loading}
    />
  );
}
export default Login;

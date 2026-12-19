import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthForm from "../components/AuthForm";

import API, { requestError } from "../services/api";
import { notify } from "../services/stories";

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
  });

  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });

    setErrorMsg("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setErrorMsg("");
    if (formData.username.trim().length < 3) {
      return setErrorMsg("Choose a username with 3–30 characters.");
    }
    if (new TextEncoder().encode(formData.password).length > 72) {
      return setErrorMsg("Please use a password of at most 72 bytes.");
    }
    setLoading(true);

    try {
      await API.post("/auth/register", formData);

      navigate("/login");
      notify("Account created. Sign in to start writing.");
    } catch (error) {
      setErrorMsg(
        requestError(error, "Registration failed. Please try again."),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthForm
      register
      values={formData}
      onChange={handleChange}
      onSubmit={handleSubmit}
      error={errorMsg}
      busy={loading}
    />
  );
}
export default Register;

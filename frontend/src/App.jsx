import { lazy, Suspense, useEffect, useState } from "react";
import {
  createBrowserRouter,
  RouterProvider,
  Outlet,
  ScrollRestoration,
  useLocation,
} from "react-router-dom";
import NavBar, { Footer } from "./components/NavBar";
import ProtectedRoute from "./components/ProtectedRoute";
import { Button, State, Skeleton, Toast } from "./components/UI";

const Home = lazy(() => import("./pages/Home"));
const Blogs = lazy(() => import("./pages/Blogs"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Profile = lazy(() => import("./pages/Profile"));
const Details = lazy(() => import("./pages/PostDetails"));
const Journey = lazy(() => import("./pages/JourneyPage"));
const Write = lazy(() => import("./pages/CreatePost"));
const Edit = lazy(() => import("./pages/EditPost"));

function Layout() {
  const [session, set] = useState(() => localStorage.getItem("userId"));
  const { pathname } = useLocation();
  useEffect(() => {
    const refresh = () => set(localStorage.getItem("userId"));
    window.addEventListener("storage", refresh);
    window.addEventListener("auth-change", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("auth-change", refresh);
    };
  }, []);
  useEffect(() => {
    const title = {
      blogs: "Explore",
      profile: "My profile",
      journeys: "Journey",
      post: "Moment",
      login: "Sign in",
      register: "Create account",
      create: "Write",
      edit: "Edit",
    }[pathname.split("/")[1]];
    document.title = title
      ? title + " · Memoire"
      : "Memoire — Personal stories";
  }, [pathname]);
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <NavBar key={pathname + session} />
      <main id="main" tabIndex={-1}>
        <Suspense key={pathname} fallback={<Skeleton />}>
          <Outlet key={session + pathname} />
        </Suspense>
      </main>
      <Footer />
      <Toast />
      <ScrollRestoration />
    </>
  );
}
function Failure() {
  return (
    <State
      title="This page couldn’t open"
      error="Please refresh to try again."
      retry={() => window.location.reload()}
    />
  );
}
const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <Failure />,
    children: [
      { index: true, element: <Home /> },
      { path: "home", element: <Home /> },
      { path: "blogs", element: <Blogs /> },
      { path: "register", element: <Register /> },
      { path: "login", element: <Login /> },
      { path: "post/:id", element: <Details /> },
      { path: "journeys/:id", element: <Journey /> },
      ...[
        ["profile", <Profile />],

        ["create", <Write />],
        ["edit/:id", <Edit />],
      ].map(([path, page]) => ({
        path,
        element: <ProtectedRoute>{page}</ProtectedRoute>,
      })),
      {
        path: "*",
        element: (
          <State title="Page not found">
            <Button to="/blogs">Explore stories</Button>
          </State>
        ),
      },
    ],
  },
]);
export default function App() {
  return <RouterProvider router={router} />;
}

import { useState } from "react";
import useAuth from "@/utils/useAuth";

const errorMessages = {
  OAuthSignin: "Couldn’t start sign-in. Please try again.",
  OAuthCallback: "Sign-in failed after redirecting. Please try again.",
  OAuthAccountNotLinked: "This account uses a different sign-in method.",
  CredentialsSignin: "Incorrect email or password.",
  AccessDenied: "You don’t have permission to sign in.",
  Configuration: "Sign-in isn’t working right now. Please try again later.",
};

export default function SignInPage() {
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { signInWithCredentials } = useAuth();

  const onSubmit = async (event) => {
    event.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    setLoading(true);
    try {
      await signInWithCredentials({
        email,
        password,
        callbackUrl: "/clients",
        redirect: true,
      });
    } catch (err) {
      console.error("Sign in failed", err);
      setError(
        errorMessages[err.message] || "Something went wrong. Please try again.",
      );
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#F8FAFC] p-4">
      <form
        noValidate
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-sm"
      >
        <div className="mb-8">
          <div className="text-sm font-semibold text-blue-600">ScaleMore</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-gray-950">
            Welcome back
          </h1>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            Sign in to manage your SEO client portfolio.
          </p>
        </div>

        <div className="space-y-5">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Email</span>
            <input
              required
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@agency.com"
              className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">Password</span>
            <input
              required
              name="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            />
          </label>

          {error && (
            <div className="rounded-2xl bg-red-50 p-3 text-sm text-red-600">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-gray-600">
          New to ScaleMore?{" "}
          <a
            href="/account/signup"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Create an account
          </a>
        </p>
      </form>
    </div>
  );
}

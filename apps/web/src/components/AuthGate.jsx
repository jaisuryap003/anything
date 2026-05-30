import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";

async function fetchMe() {
  const response = await fetch("/api/me");
  if (!response.ok) {
    const error = new Error("Unable to load account");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export default function AuthGate({ children }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["me"],
    queryFn: fetchMe,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-6">
        <div className="rounded-2xl border border-gray-200 bg-white px-6 py-5 text-sm font-medium text-gray-600 shadow-sm">
          Loading ScaleMore...
        </div>
      </div>
    );
  }

  if (error) {
    const isUnauthorized = error.status === 401;
    const title = isUnauthorized
      ? "Sign in to continue"
      : "Something went wrong";
    const message = isUnauthorized
      ? "ScaleMore is protected with Anything User Accounts. Sign in to manage your client portfolio."
      : "We could not load your account. Please refresh the page and try again.";

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-6">
        <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-sm">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <ShieldCheck size={24} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-950">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-gray-600">{message}</p>
          <div className="mt-6 flex gap-3">
            <a
              href="/account/signin"
              className="rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Sign in
            </a>
            <a
              href="/account/signup"
              className="rounded-full border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
            >
              Create account
            </a>
          </div>
        </div>
      </div>
    );
  }

  return children(data);
}

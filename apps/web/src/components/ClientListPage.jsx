import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Building2, Plus, Search, X } from "lucide-react";
import AppShell from "@/components/AppShell";
import AuthGate from "@/components/AuthGate";

async function fetchClients({ queryKey }) {
  const [, filters] = queryKey;
  const params = new URLSearchParams();

  if (filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.search) {
    params.set("search", filters.search);
  }

  const queryString = params.toString();
  const url = queryString ? `/api/clients?${queryString}` : "/api/clients";
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Could not load clients");
  }

  return response.json();
}

async function createClient(payload) {
  const response = await fetch("/api/clients", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Could not create client");
  }

  return data;
}

function EmptyState({ onCreate }) {
  return (
    <div className="rounded-3xl border border-dashed border-gray-300 bg-white p-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
        <Building2 size={24} />
      </div>
      <h2 className="mt-5 text-lg font-semibold tracking-tight text-gray-950">
        Add your first client
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-600">
        Add client records first, then connect Google Search Console from each
        client detail page.
      </p>
      <button
        onClick={onCreate}
        className="mt-6 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
      >
        Add client
      </button>
    </div>
  );
}

function IntegrationMiniPill({ label, status }) {
  const statusClasses =
    status === "connected"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : status === "error"
        ? "border-red-200 bg-red-50 text-red-700"
        : "border-gray-200 text-gray-500";
  const dotClass =
    status === "connected"
      ? "bg-emerald-500"
      : status === "error"
        ? "bg-red-500"
        : "bg-gray-300";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${statusClasses}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {label}
    </span>
  );
}

function ClientRow({ client }) {
  const statusClass =
    client.status === "active"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-gray-100 text-gray-600";
  const createdDate = new Date(client.created_at).toLocaleDateString();
  const detailHref = `/clients/${client.id}`;
  const statuses = client.integration_statuses || {};

  return (
    <a
      href={detailHref}
      className="group block rounded-3xl border border-gray-200 bg-white p-5 transition hover:border-gray-300 hover:shadow-sm"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold tracking-tight text-gray-950">
              {client.name}
            </h3>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`}
            >
              {client.status}
            </span>
          </div>
          <div className="mt-1 text-sm text-gray-500">{client.domain}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <IntegrationMiniPill label="GSC" status={statuses.gsc} />
            <IntegrationMiniPill label="GA4" status={statuses.ga4} />
            <IntegrationMiniPill
              label="WordPress"
              status={statuses.wordpress}
            />
            <IntegrationMiniPill label="Slack" status={statuses.slack} />
            <IntegrationMiniPill label="Gmail" status={statuses.gmail} />
          </div>
        </div>
        <div className="flex items-center justify-between gap-6 md:justify-end">
          <div className="text-right">
            <div className="text-xs font-medium uppercase tracking-wide text-gray-400">
              Health
            </div>
            <div className="mt-1 text-2xl font-semibold text-gray-950">
              {client.health_score}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-medium uppercase tracking-wide text-gray-400">
              Added
            </div>
            <div className="mt-1 text-sm font-medium text-gray-700">
              {createdDate}
            </div>
          </div>
          <ArrowRight
            className="text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-500"
            size={20}
          />
        </div>
      </div>
    </a>
  );
}

function CreateClientModal({ open, onClose }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [timezone, setTimezone] = useState("America/New_York");
  const [formError, setFormError] = useState(null);

  const mutation = useMutation({
    mutationFn: createClient,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      setName("");
      setDomain("");
      setTimezone("America/New_York");
      setFormError(null);
      onClose();
      if (typeof window !== "undefined" && data?.client?.id) {
        window.location.href = `/clients/${data.client.id}`;
      }
    },
    onError: (error) => {
      console.error("Create client failed", error);
      setFormError(error.message);
    },
  });

  if (!open) {
    return null;
  }

  const isSaving = mutation.isLoading;

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError(null);
    mutation.mutate({ name, domain, timezone });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/30 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-3xl border border-gray-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-gray-950">
              Add client
            </h2>
            <p className="mt-1 text-sm leading-6 text-gray-600">
              Create the client record first. You can connect Google Search
              Console from the client detail page.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-6 space-y-5">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">
              Client name
            </span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Acme Co"
              className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">Domain</span>
            <input
              value={domain}
              onChange={(event) => setDomain(event.target.value)}
              placeholder="example.com"
              className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">Timezone</span>
            <select
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            >
              <option value="America/New_York">Eastern Time</option>
              <option value="America/Chicago">Central Time</option>
              <option value="America/Denver">Mountain Time</option>
              <option value="America/Los_Angeles">Pacific Time</option>
              <option value="Europe/London">London</option>
            </select>
          </label>

          {formError && (
            <div className="rounded-2xl bg-red-50 p-3 text-sm text-red-600">
              {formError}
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {isSaving ? "Creating..." : "Create client"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ClientListContent({ me }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const filters = useMemo(() => ({ status, search }), [status, search]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["clients", filters],
    queryFn: fetchClients,
  });

  const clients = data?.clients || [];
  const activeCount = clients.filter(
    (client) => client.status === "active",
  ).length;
  const maxClients = me?.agency?.maxClients || 50;
  const subtitle = `${activeCount} active of ${maxClients} allowed clients`;

  return (
    <AppShell me={me} active="clients">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-gray-950">
              Client List
            </h1>
            <p className="mt-2 text-sm leading-6 text-gray-600">{subtitle}</p>
          </div>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus size={18} />
            Add client
          </button>
        </div>

        <div className="mt-6 rounded-3xl border border-gray-200 bg-white p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by client or domain"
                className="w-full rounded-2xl border border-gray-200 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
              />
            </div>
            <div className="flex rounded-full border border-gray-200 bg-gray-50 p-1">
              {[
                ["all", "All"],
                ["active", "Active"],
                ["paused", "Paused"],
              ].map(([value, label]) => {
                const active = status === value;
                const buttonClass = active
                  ? "rounded-full bg-white px-4 py-2 text-sm font-semibold text-gray-950 shadow-sm"
                  : "rounded-full px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-900";
                return (
                  <button
                    key={value}
                    onClick={() => setStatus(value)}
                    className={buttonClass}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {isLoading && (
            <div className="rounded-3xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
              Loading clients...
            </div>
          )}
          {error && (
            <div className="rounded-3xl border border-red-100 bg-red-50 p-6 text-sm text-red-700">
              Could not load clients.
            </div>
          )}
          {!isLoading && !error && clients.length === 0 && (
            <EmptyState onCreate={() => setModalOpen(true)} />
          )}
          {!isLoading &&
            !error &&
            clients.map((client) => (
              <ClientRow key={client.id} client={client} />
            ))}
        </div>
      </div>
      <CreateClientModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </AppShell>
  );
}

export default function ClientListPage() {
  return <AuthGate>{(me) => <ClientListContent me={me} />}</AuthGate>;
}

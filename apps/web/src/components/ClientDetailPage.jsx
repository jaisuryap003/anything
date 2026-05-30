import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Globe2,
  Link2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Unplug,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import AuthGate from "@/components/AuthGate";

async function fetchClient(clientId) {
  const response = await fetch(`/api/clients/${clientId}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not load client");
  }

  return data;
}

async function updateClient({ clientId, payload }) {
  const response = await fetch(`/api/clients/${clientId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not update client");
  }

  return data;
}

async function fetchIntegrations(clientId) {
  const response = await fetch(`/api/clients/${clientId}/integrations`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not load integrations");
  }

  return data;
}

async function connectGsc(clientId) {
  const response = await fetch(
    `/api/clients/${clientId}/integrations/gsc/connect`,
    {
      method: "POST",
    },
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || "Could not start Google Search Console connection",
    );
  }

  return data;
}

async function disconnectGsc(clientId) {
  const response = await fetch(
    `/api/clients/${clientId}/integrations/gsc/disconnect`,
    {
      method: "POST",
    },
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not disconnect Google Search Console");
  }

  return data;
}

function StatCard({ label, value, caption }) {
  return (
    <div className="rounded-3xl border border-gray-200 bg-white p-5">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight text-gray-950">
        {value}
      </div>
      <div className="mt-1 text-sm text-gray-500">{caption}</div>
    </div>
  );
}

function getIntegrationStatusStyles(status) {
  if (status === "connected") {
    return {
      dot: "bg-emerald-500",
      pill: "bg-emerald-50 text-emerald-700",
      label: "Connected",
      icon: CheckCircle2,
    };
  }

  if (status === "error") {
    return {
      dot: "bg-red-500",
      pill: "bg-red-50 text-red-700",
      label: "Needs attention",
      icon: AlertCircle,
    };
  }

  return {
    dot: "bg-gray-300",
    pill: "bg-gray-100 text-gray-500",
    label: "Not connected",
    icon: Link2,
  };
}

function IntegrationRow({
  integration,
  onConnect,
  onDisconnect,
  isConnecting,
  isDisconnecting,
}) {
  const styles = getIntegrationStatusStyles(integration.status);
  const StatusIcon = styles.icon;
  const isGsc = integration.provider === "gsc";
  const isConnected = integration.status === "connected";
  const actionLabel = isConnected ? "Disconnect" : "Connect";
  const actionDisabled = !isGsc || isConnecting || isDisconnecting;
  const buttonLabel = isConnecting
    ? "Opening Google..."
    : isDisconnecting
      ? "Disconnecting..."
      : actionLabel;
  const metadataText = integration.metadata?.matchedSiteUrl
    ? `Property: ${integration.metadata.matchedSiteUrl}`
    : integration.status === "error" && integration.lastError
      ? integration.lastError
      : isGsc
        ? "Connect Google Search Console for this client's domain."
        : "Scheduled for a later Phase 1 release.";

  const handleClick = () => {
    if (!isGsc) {
      return;
    }

    if (isConnected) {
      onDisconnect();
      return;
    }

    onConnect();
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className={`h-2.5 w-2.5 rounded-full ${styles.dot}`} />
            <h3 className="text-sm font-semibold text-gray-900">
              {integration.name}
            </h3>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles.pill}`}
            >
              <span className="inline-flex items-center gap-1.5">
                <StatusIcon size={13} />
                {styles.label}
              </span>
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-gray-500">{metadataText}</p>
        </div>
        <button
          type="button"
          onClick={handleClick}
          disabled={actionDisabled}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isConnected ? <Unplug size={16} /> : <Link2 size={16} />}
          {isGsc ? buttonLabel : "Later"}
        </button>
      </div>
    </div>
  );
}

function ClientDetailContent({ me, clientId }) {
  const queryClient = useQueryClient();
  const [oauthNotice, setOauthNotice] = useState(null);
  const query = useQuery({
    queryKey: ["client", clientId],
    queryFn: () => fetchClient(clientId),
    enabled: Boolean(clientId),
  });
  const integrationsQuery = useQuery({
    queryKey: ["client-integrations", clientId],
    queryFn: () => fetchIntegrations(clientId),
    enabled: Boolean(clientId),
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("gsc");
    const message = params.get("message");

    if (!status) {
      return;
    }

    setOauthNotice({
      status,
      message:
        message ||
        (status === "connected"
          ? "Google Search Console is connected."
          : "Google Search Console could not be connected."),
    });
  }, []);

  const mutation = useMutation({
    mutationFn: updateClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client", clientId] });
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
    onError: (error) => {
      console.error("Client update failed", error);
    },
  });

  const connectMutation = useMutation({
    mutationFn: () => connectGsc(clientId),
    onSuccess: (data) => {
      if (typeof window !== "undefined" && data?.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      }
    },
    onError: (error) => {
      console.error("GSC connection failed", error);
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: () => disconnectGsc(clientId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["client-integrations", clientId],
      });
      queryClient.invalidateQueries({ queryKey: ["client", clientId] });
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
    onError: (error) => {
      console.error("GSC disconnect failed", error);
    },
  });

  const client = query.data?.client;
  const integrations = integrationsQuery.data?.integrations || [];
  const isPaused = client?.status === "paused";
  const nextStatus = isPaused ? "active" : "paused";
  const statusButtonLabel = isPaused ? "Reactivate client" : "Pause client";
  const StatusIcon = isPaused ? PlayCircle : PauseCircle;
  const statusPillClass = isPaused
    ? "bg-gray-100 text-gray-600"
    : "bg-emerald-50 text-emerald-700";
  const mutationSaving = mutation.isLoading;

  const handleStatusToggle = () => {
    mutation.mutate({ clientId, payload: { status: nextStatus } });
  };

  return (
    <AppShell me={me} active="clients">
      <div className="mx-auto max-w-7xl">
        <a
          href="/clients"
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-gray-900"
        >
          <ArrowLeft size={16} />
          Back to clients
        </a>

        {query.isLoading && (
          <div className="rounded-3xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
            Loading client...
          </div>
        )}
        {query.error && (
          <div className="rounded-3xl border border-red-100 bg-red-50 p-6 text-sm text-red-700">
            {query.error.message}
          </div>
        )}

        {oauthNotice && (
          <div
            className={`mb-5 rounded-3xl border p-4 text-sm font-medium ${
              oauthNotice.status === "connected"
                ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                : "border-red-100 bg-red-50 text-red-700"
            }`}
          >
            {oauthNotice.message}
          </div>
        )}

        {connectMutation.error && (
          <div className="mb-5 rounded-3xl border border-red-100 bg-red-50 p-4 text-sm font-medium text-red-700">
            {connectMutation.error.message}
          </div>
        )}

        {disconnectMutation.error && (
          <div className="mb-5 rounded-3xl border border-red-100 bg-red-50 p-4 text-sm font-medium text-red-700">
            {disconnectMutation.error.message}
          </div>
        )}

        {client && (
          <div>
            <div className="rounded-3xl border border-gray-200 bg-white p-6">
              <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-3xl font-semibold tracking-tight text-gray-950">
                      {client.name}
                    </h1>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusPillClass}`}
                    >
                      {client.status}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-gray-500">
                    <span className="inline-flex items-center gap-2">
                      <Globe2 size={16} />
                      {client.domain}
                    </span>
                    <span>{client.timezone}</span>
                  </div>
                </div>

                <button
                  onClick={handleStatusToggle}
                  disabled={mutationSaving}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
                >
                  <StatusIcon size={18} />
                  {mutationSaving ? "Saving..." : statusButtonLabel}
                </button>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-4">
              <StatCard
                label="Health"
                value={client.health_score}
                caption="Starts at 0 until data sync"
              />
              <StatCard
                label="Pending approvals"
                value="0"
                caption="Approval Queue ships next"
              />
              <StatCard
                label="Content items"
                value="0"
                caption="Content Pipeline ships later"
              />
              <StatCard
                label="Reports"
                value="0"
                caption="Reports ship later"
              />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <section className="rounded-3xl border border-gray-200 bg-white p-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                    <Building2 size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-gray-950">
                      Client foundation
                    </h2>
                    <p className="text-sm text-gray-500">
                      The client record is ready, and Google Search Console can
                      now be connected on the right.
                    </p>
                  </div>
                </div>

                <dl className="mt-6 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-gray-50 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Domain
                    </dt>
                    <dd className="mt-2 text-sm font-semibold text-gray-900">
                      {client.domain}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-gray-50 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Timezone
                    </dt>
                    <dd className="mt-2 text-sm font-semibold text-gray-900">
                      {client.timezone}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-gray-50 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Status
                    </dt>
                    <dd className="mt-2 text-sm font-semibold text-gray-900">
                      {client.status}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-gray-50 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                      Client ID
                    </dt>
                    <dd className="mt-2 truncate text-sm font-semibold text-gray-900">
                      {client.id}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-3xl border border-gray-200 bg-white p-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-gray-950">
                      Integrations
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Phase 1B connects Google Search Console. Other approved
                      MVP integrations stay visible but disabled.
                    </p>
                  </div>
                  <RefreshCw
                    size={18}
                    className={
                      integrationsQuery.isFetching
                        ? "text-blue-500"
                        : "text-gray-300"
                    }
                  />
                </div>
                <div className="mt-5 space-y-3">
                  {integrationsQuery.isLoading && (
                    <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
                      Loading integrations...
                    </div>
                  )}
                  {integrationsQuery.error && (
                    <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                      {integrationsQuery.error.message}
                    </div>
                  )}
                  {!integrationsQuery.isLoading &&
                    !integrationsQuery.error &&
                    integrations.map((integration) => (
                      <IntegrationRow
                        key={integration.provider}
                        integration={integration}
                        onConnect={() => connectMutation.mutate()}
                        onDisconnect={() => disconnectMutation.mutate()}
                        isConnecting={connectMutation.isLoading}
                        isDisconnecting={disconnectMutation.isLoading}
                      />
                    ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function ClientDetailPage({ clientId }) {
  return (
    <AuthGate>
      {(me) => <ClientDetailContent me={me} clientId={clientId} />}
    </AuthGate>
  );
}

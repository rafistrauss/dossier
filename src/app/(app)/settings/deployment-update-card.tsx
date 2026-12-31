"use client";

import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { DeploymentUpdateStatus } from "@/lib/deployment-update";

import { deployUpdate } from "./deployment-update-action";

const messages: Record<DeploymentUpdateStatus, string> = {
  ready: "Deploys the latest stable release with Pi changes. Dossier may briefly restart.",
  pending: "Update queued or in progress. Builds can take 15 minutes or more. This page will reconnect after the restart.",
  updated: "Deployment completed.",
  current: "The latest stable release and Pi changes are already deployed.",
  blocked: "Check the Pi branch and finish any pending changes or merges before retrying.",
  conflict: "The new release conflicts with Pi changes. Resolve the merge on the Pi before deploying.",
  failed: "Deployment failed. See the Pi update service log for details.",
};

export function DeploymentUpdateCard({ initial }: { initial: DeploymentUpdateStatus }) {
  const [status, setStatus] = useState(initial);
  const [error, setError] = useState(false);
  const [submitting, startTransition] = useTransition();

  useEffect(() => {
    if (status !== "pending") return;

    const controller = new AbortController();
    const interval = window.setInterval(async () => {
      try {
        const response = await fetch("/api/deployment-update", { signal: controller.signal });
        if (!response.ok) return;
        const result: { status: DeploymentUpdateStatus | null } = await response.json();
        if (!controller.signal.aborted && result.status && result.status !== "pending") {
          setStatus(result.status);
          if (result.status === "updated") window.location.reload();
        }
      } catch {
        // The app can be offline briefly while the replacement container starts.
      }
    }, 5000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [status]);

  const blocked = status === "conflict" || status === "blocked";

  return (
    <Card padding="none" className="flex flex-wrap items-center justify-between gap-3 px-7 py-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">Deploy Dossier update</span>
        {blocked && (
          <strong role="alert" className="text-sm text-amber-700 dark:text-amber-400">
            Automatic deployment blocked
          </strong>
        )}
        <p role="status" className="text-meta text-muted">
          {error ? "Couldn’t queue an update. Try again." : messages[status]}
        </p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        disabled={submitting || status === "pending"}
        onClick={() => {
          setError(false);
          startTransition(async () => {
            try {
              const result = await deployUpdate({});
              if (result.ok) {
                setStatus("pending");
                return;
              }
            } catch {
              // The request may have failed before it reached the server.
            }
            setError(true);
          });
        }}
      >
        {blocked ? "Retry deployment" : "Deploy update"}
      </Button>
    </Card>
  );
}

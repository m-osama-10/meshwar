"use client";
import { useTransition } from "react";
import { Ban, CheckCircle2, Shield } from "lucide-react";
import { setCustomerActiveAction, promoteToAdminAction } from "@/app/actions/admin";

export function CustomerRowActions({ profileId, isActive, role, labels }: {
  profileId: string; isActive: boolean; role: string;
  labels: { block: string; unblock: string; promote: string };
}) {
  const [pending, start] = useTransition();
  if (role !== "customer") return <span className="badge-brand">{role}</span>;
  return (
    <div className="flex items-center gap-1.5">
      {isActive ? (
        <button
          title={labels.block}
          disabled={pending}
          onClick={() => start(() => setCustomerActiveAction(profileId, false).then(() => undefined))}
          className="btn-ghost !p-1.5 text-coral-600 hover:bg-coral-50"
        >
          <Ban className="size-4" />
        </button>
      ) : (
        <button
          title={labels.unblock}
          disabled={pending}
          onClick={() => start(() => setCustomerActiveAction(profileId, true).then(() => undefined))}
          className="btn-ghost !p-1.5 text-lime-700 hover:bg-lime-50"
        >
          <CheckCircle2 className="size-4" />
        </button>
      )}
      <button
        title={labels.promote}
        disabled={pending}
        onClick={() => start(() => promoteToAdminAction(profileId).then(() => undefined))}
        className="btn-ghost !p-1.5 text-brand-600 hover:bg-brand-50"
      >
        <Shield className="size-4" />
      </button>
    </div>
  );
}

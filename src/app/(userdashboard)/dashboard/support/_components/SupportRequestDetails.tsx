"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, CalendarDays, Download, Folder, Headset, Paperclip, Send, UserRound,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import { StatusBadge } from "./StatusBadge";

type Attachment = { id: string; originalName: string; sizeBytes: number };

type Reply = {
  id: string;
  authorType: "ORGANIZER" | "PLATFORM_ADMIN" | "SYSTEM";
  content: string;
  createdAt: string;
};

type Ticket = {
  ticketId: string;
  subject: string;
  category: string;
  status: string;
  description: string;
  createdAt: string;
  attachments: Attachment[];
  replies: Reply[];
};

type ApiResponse<T> = {
  success?: boolean;
  message?: string | string[];
  data?: T;
};

const panel = "rounded-2xl border border-[#EDF0F7] bg-white px-4 py-4 sm:px-5";
const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeStyle: "short",
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : `${dateFormat.format(date)} • ${timeFormat.format(date)}`;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function supportRequest<T>(
  path: string,
  token: string | undefined,
  fallback: string,
  options?: RequestInit,
) {
  if (!token) throw new Error("Your session is missing. Please sign in again.");

  const headers = new Headers(options?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_API_URL}${path}`, {
    ...options,
    headers,
  });
  const result = (await response.json().catch(() => ({}))) as ApiResponse<T>;
  if (!response.ok || !result.success || !result.data) {
    const message = Array.isArray(result.message) ? result.message.join(", ") : result.message;
    throw new Error(message || fallback);
  }
  return result.data;
}

function AttachmentDownload({
  attachment,
  path,
  token,
}: {
  attachment: Attachment;
  path: string;
  token?: string;
}) {
  const download = useMutation({
    mutationFn: async () => {
      const result = await supportRequest<{ downloadUrl: string }>(
        `${path}/attachments/${encodeURIComponent(attachment.id)}/download?disposition=attachment`,
        token,
        "Unable to download the attachment.",
      );
      const url = new URL(result.downloadUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("Invalid attachment download link.");
      }
      return url.href;
    },
    onSuccess: (url) => {
      // The storage service supplies Content-Disposition for this cross-origin download.
      const link = document.createElement("a");
      link.href = url;
      link.rel = "noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <li>
      <button
        type="button"
        onClick={() => download.mutate()}
        disabled={download.isPending}
        aria-label={`Download ${attachment.originalName}`}
        aria-busy={download.isPending}
        className="flex min-h-10 w-full items-center gap-2.5 rounded-xl border border-[#E4EAF8] bg-[#F8FAFF] px-3 py-2 text-left text-sm font-medium text-[#364260] hover:bg-[#EEF2FF] disabled:opacity-60"
      >
        <Paperclip className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 break-words">
          {attachment.originalName} ({formatSize(attachment.sizeBytes)})
        </span>
        <Download className="size-4 shrink-0" aria-hidden="true" />
      </button>
    </li>
  );
}

function ConversationMessage({
  authorType,
  createdAt,
  userPhoto,
  children,
}: {
  authorType: Reply["authorType"];
  createdAt: string;
  userPhoto?: string | null;
  children: React.ReactNode;
}) {
  const isUser = authorType === "ORGANIZER";

  return (
    <li className="relative flex items-start gap-3.5">
      <Avatar className="ring-4 ring-white" aria-hidden="true">
        {isUser && userPhoto && <AvatarImage src={userPhoto} alt="" className="object-cover" />}
        <AvatarFallback className={isUser ? "bg-[#E9EDF5] text-[#414E70]" : "bg-[#42ADB5] text-white"}>
          {isUser ? <UserRound className="size-5" /> : <span className="text-lg font-semibold italic">N</span>}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#141936]">
          {isUser ? "You" : authorType === "SYSTEM" ? "System" : "Support Team"}
        </p>
        <time dateTime={createdAt} className="block text-xs text-[#637094]">{formatDate(createdAt)}</time>
        <div className={`mt-2 w-fit max-w-[70ch] rounded-xl px-3.5 py-3 text-sm leading-relaxed text-[#24314D] [overflow-wrap:anywhere] ${isUser ? "bg-[#E4EDFF]" : "bg-[#EFF2F8]"}`}>
          {children}
        </div>
      </div>
    </li>
  );
}

export function SupportRequestDetails({ requestId }: { requestId: string }) {
  const { data: session, status } = useSession();
  const token = session?.user.accessToken;
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const path = `/support/requests/${encodeURIComponent(requestId)}`;
  const queryKey = ["support-request-details", session?.user.organizationId, session?.user.id, requestId];

  const detailsQuery = useQuery({
    queryKey,
    enabled: status === "authenticated" && Boolean(token),
    queryFn: ({ signal }) => supportRequest<Ticket>(path, token, "Unable to load request details.", { signal }),
  });

  const reply = useMutation({
    mutationFn: (content: string) => supportRequest<Ticket>(
      `${path}/replies`,
      token,
      "Unable to send your reply.",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      },
    ),
    onSuccess: async (ticket) => {
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, ticket);
      setDraft("");
      void queryClient.invalidateQueries({ queryKey: ["support-requests"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const details = token ? detailsQuery.data : undefined;
  const canReply = ["OWNER", "ADMIN", "MEMBER"].includes(session?.user.role ?? "");
  const descriptionHtml = details ? sanitizeHtml(details.description) : "";

  function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (content && canReply && details && details.status !== "CLOSED" && !reply.isPending) {
      reply.mutate(content);
    }
  }

  return (
    <div className="w-full min-w-0 px-2.5 pb-5 pt-1 text-[#141936] sm:px-3">
      <Link href="/dashboard/support" className="mb-1.5 inline-flex min-h-9 items-center gap-2 rounded px-1.5 text-xs font-semibold text-[#414E70] hover:text-[#264AFF]">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to Support
      </Link>

      {status === "loading" || detailsQuery.isLoading ? (
        <div className={panel} role="status">
          <div className="h-24 animate-pulse rounded-xl bg-[#F5F7FF]" />
          <span className="sr-only">Loading request details</span>
        </div>
      ) : !details ? (
        <div className={panel}>
          <p role="alert">
            {token ? detailsQuery.error?.message ?? "Unable to load request details." : "Please sign in to view this support request."}
          </p>
          {token && (
            <Button variant="outline" className="mt-3" onClick={() => void detailsQuery.refetch()}>
              Try Again
            </Button>
          )}
        </div>
      ) : (
        <>
          <header className={`${panel} sm:pt-7`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#EDF3FF] text-[#2765F1] sm:size-[60px]">
                  <Headset className="size-7 sm:size-8" aria-hidden="true" />
                </div>
                <div className="min-w-0 break-words [overflow-wrap:anywhere]">
                  <p className="text-base font-bold leading-tight sm:text-xl">Ticket {details.ticketId}</p>
                  <h1 className="mt-1 text-lg font-bold leading-tight sm:text-2xl">{details.subject}</h1>
                </div>
              </div>
              <StatusBadge status={details.status} detailed />
            </div>
            <div className="mt-5 flex flex-wrap gap-y-2 text-sm font-medium text-[#59648B]">
              <span className="mr-3 inline-flex items-center gap-2.5 border-r border-[#E4EAF8] pr-3 sm:mr-5 sm:pr-5">
                <Folder className="size-[18px]" aria-hidden="true" />
                {details.category === "ACCOUNT" ? "Account & Access" : details.category.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}
              </span>
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="size-[18px]" aria-hidden="true" />
                <time dateTime={details.createdAt}>{formatDate(details.createdAt)}</time>
              </span>
            </div>
          </header>

          <section className={panel}>
            <h2 className="text-lg font-semibold">Your Request</h2>
            <div
              className="mt-3 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere] [&_a]:text-[#264AFF] [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: descriptionHtml }}
            />
            {details.attachments.length > 0 && (
              <ul className="mt-4 space-y-2" aria-label="Attachments">
                {details.attachments.map((attachment) => (
                  <AttachmentDownload key={attachment.id} attachment={attachment} path={path} token={token} />
                ))}
              </ul>
            )}
          </section>

          <section className={panel}>
            <h2 className="text-lg font-semibold">Conversation</h2>
            <ol className="relative mt-6 space-y-5 before:absolute before:bottom-5 before:left-5 before:top-5 before:w-px before:bg-[#E4EAF8]">
              <ConversationMessage authorType="ORGANIZER" createdAt={details.createdAt} userPhoto={session?.user.profileImage}>
                <div
                  className="whitespace-pre-wrap [&_a]:text-[#264AFF] [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                  dangerouslySetInnerHTML={{ __html: descriptionHtml }}
                />
              </ConversationMessage>
              {details.replies.map((message) => (
                <ConversationMessage key={message.id} authorType={message.authorType} createdAt={message.createdAt} userPhoto={session?.user.profileImage}>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </ConversationMessage>
              ))}
            </ol>
            {details.status === "CLOSED" ? (
              <p className="mt-5 border-t border-[#E4EAF8] pt-4 text-sm text-[#59648B]">This request is closed.</p>
            ) : canReply && (
              <form onSubmit={sendReply} className="mt-5 border-t border-[#E4EAF8] pt-4">
                <div className="rounded-xl border border-[#E4EAF8] bg-[#F8FAFF] p-1 focus-within:border-[#5B7FF0]">
                  <textarea
                    aria-label="Write a reply"
                    placeholder="Write a reply..."
                    rows={2}
                    maxLength={5000}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    disabled={reply.isPending}
                    className="block w-full resize-y bg-transparent p-2 text-sm outline-none placeholder:text-[#59648B]"
                  />
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      disabled={!draft.trim() || reply.isPending}
                      className="h-9 gap-2 rounded-[10px] bg-[#2F6CEF] px-3 text-sm text-white hover:bg-[#2958D1]"
                    >
                      <Send className="size-4" aria-hidden="true" />
                      {reply.isPending ? "Sending..." : "Send Reply"}
                    </Button>
                  </div>
                </div>
              </form>
            )}
          </section>
        </>
      )}
    </div>
  );
}

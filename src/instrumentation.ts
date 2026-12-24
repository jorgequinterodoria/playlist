import type { Instrumentation } from "next";
import { logServerError, safeRequestPath } from "@/lib/server/logger";

export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest?: unknown }).digest ?? "")
      : "";

  logServerError("request.unhandled", "Unhandled server request error", error, {
    method: request.method,
    path: safeRequestPath(request.path),
    routePath: context.routePath,
    routeType: context.routeType,
    routerKind: context.routerKind,
    renderSource: context.renderSource,
    revalidateReason: context.revalidateReason,
    digest: digest || undefined,
  });
};

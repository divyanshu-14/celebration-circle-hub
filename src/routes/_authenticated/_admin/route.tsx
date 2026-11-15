import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { meQuery } from "@/lib/party-data";

// UI gate only — the database rules are what actually restrict admin data.
export const Route = createFileRoute("/_authenticated/_admin")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery());
    if (!me?.isAdmin) throw redirect({ to: "/dashboard" });
  },
  component: () => <Outlet />,
});

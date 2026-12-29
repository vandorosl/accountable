import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MapPinOff } from "lucide-react";
import { createBrowserRouter, Link, RouterProvider } from "react-router";
import { EmptyState } from "./components/EmptyState";
import { Layout, PageHeader } from "./components/Layout";
import { ToastProvider } from "./components/Toasts";
import { ContactPage } from "./pages/ContactPage";
import { ContactsPage } from "./pages/ContactsPage";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { DealsPage } from "./pages/DealsPage";
import { OrganizationPage } from "./pages/OrganizationPage";
import { OrganizationsPage } from "./pages/OrganizationsPage";
import { PipelinePage } from "./pages/PipelinePage";

function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <div className="panel">
        <EmptyState icon={MapPinOff} text="There's nothing at this address." action={<Link to="/" className="btn btn-secondary">Go to the dashboard</Link>} />
      </div>
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Dashboard /> },
      { path: "/organizations", element: <OrganizationsPage /> },
      { path: "/organizations/:id", element: <OrganizationPage /> },
      { path: "/contacts", element: <ContactsPage /> },
      { path: "/contacts/:id", element: <ContactPage /> },
      { path: "/deals", element: <DealsPage /> },
      { path: "/deals/:id", element: <DealPage /> },
      { path: "/pipeline", element: <PipelinePage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 5_000 },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  );
}

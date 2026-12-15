import { createFileRoute } from "@tanstack/react-router";
import { RivetApp } from "@/components/rivet/app";

export const Route = createFileRoute("/entity/$num")({
  component: EntityPage,
});

function EntityPage() {
  const { num } = Route.useParams();
  return <RivetApp entityKey={decodeURIComponent(num)} />;
}

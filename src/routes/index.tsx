import { createFileRoute } from "@tanstack/react-router";
import { RivetApp } from "@/components/rivet/app";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <RivetApp />;
}

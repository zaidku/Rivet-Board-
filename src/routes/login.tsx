import { createFileRoute } from "@tanstack/react-router";
import { LoginScreen } from "@/components/rivet/login";

export const Route = createFileRoute("/login")({ component: LoginScreen });

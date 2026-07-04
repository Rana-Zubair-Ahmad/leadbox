import Link from "next/link";
import { MessageSquare, Users, BarChart3, Zap } from "lucide-react";
import { APP_NAME, APP_TAGLINE } from "@leadbox/shared";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/layout/site-header";
import { ApiStatusBadge } from "@/components/layout/api-status-badge";

const features = [
  {
    icon: MessageSquare,
    title: "WhatsApp-first",
    description: "Capture and respond to leads directly from WhatsApp conversations.",
  },
  {
    icon: Users,
    title: "Team collaboration",
    description: "Assign leads, share notes, and coordinate follow-ups across your team.",
  },
  {
    icon: BarChart3,
    title: "Sales analytics",
    description: "Track conversion rates, pipeline health, and team performance.",
  },
  {
    icon: Zap,
    title: "Multi-channel",
    description: "Facebook, Instagram, website forms, phone — all in one inbox.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 py-24 text-center">
          <ApiStatusBadge />
          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">
            {APP_TAGLINE}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Manage leads from WhatsApp, social media, and your website in one place.
            Assign, track, and convert — built for growing SMB teams.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Button size="lg" asChild>
              <Link href="/register">Start free trial</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/dashboard">View dashboard</Link>
            </Button>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-border bg-muted/30 py-24">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-bold">Everything you need to close more deals</h2>
            <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, title, description }) => (
                <div key={title} className="rounded-xl border border-border bg-card p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Social proof placeholder */}
        <section className="py-16 text-center">
          <p className="text-sm text-muted-foreground">
            Trusted by growing businesses worldwide
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-8 opacity-40">
            {["Acme Co", "Bright Labs", "Nova Retail", "Summit Group"].map((name) => (
              <span key={name} className="text-lg font-semibold">
                {name}
              </span>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} {APP_NAME}. Milestone 1 — Foundation scaffold.
      </footer>
    </div>
  );
}

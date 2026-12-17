import { Link } from "@tanstack/react-router";
import { ArrowRight, Fingerprint, Flag, Siren, Users } from "lucide-react";

const steps = [
  {
    icon: Users,
    title: "Create your circle",
    body: "Invite the people you trust. Invitations only reach registered accounts.",
  },
  {
    icon: Fingerprint,
    title: "Verify before you act",
    body: "Send a single-use request. Only the chosen person can answer it.",
  },
  {
    icon: Flag,
    title: "Keep the record",
    body: "Every request and response stays in your family history.",
  },
];

const features = [
  {
    icon: Fingerprint,
    title: "Identity verification",
    body: "A one-time challenge, stored only as a hash.",
  },
  {
    icon: Users,
    title: "Family protection",
    body: "Requests live in your circle, not in a group chat.",
  },
  {
    icon: Siren,
    title: "Emergency requests",
    body: "Money and safety asks are confirmed before anyone acts.",
  },
  {
    icon: Flag,
    title: "Scam reporting",
    body: "Report impersonation with privately stored evidence.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="border-b border-border py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
          How it works
        </p>
        <h2 className="mt-3 max-w-xl font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          One circle, one source of truth
        </h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map((step, i) => (
            <div key={step.title} className="rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent">
                  <step.icon className="h-5 w-5 text-accent-foreground" />
                </span>
                <span className="font-heading text-sm font-semibold text-muted-foreground">
                  0{i + 1}
                </span>
              </div>
              <h3 className="mt-4 text-sm font-semibold">{step.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FeaturesSection() {
  return (
    <section id="features" className="border-b border-border py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
          Features
        </p>
        <h2 className="mt-3 max-w-xl font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          Everything needed to answer &ldquo;is this real?&rdquo;
        </h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <div key={feature.title} className="rounded-2xl border border-border bg-card p-5">
              <feature.icon className="h-5 w-5 text-primary" />
              <h3 className="mt-4 text-sm font-semibold">{feature.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {feature.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-6 text-center">
        <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          Give your family one place to check
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          Create a circle and make verification the habit.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/register"
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-colors hover:bg-primary/90"
          >
            Get started
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center justify-center rounded-xl border border-border bg-card px-6 py-3.5 text-sm font-semibold transition-colors hover:bg-secondary"
          >
            Log in
          </Link>
        </div>
      </div>
    </section>
  );
}
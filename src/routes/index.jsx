import { createFileRoute } from "@tanstack/react-router";
import LandingNav from "@/components/landing/LandingNav";
import Hero from "@/components/landing/Hero";
import { FeaturesSection, FinalCta, HowItWorks } from "@/components/landing/LandingSections";
import Footer from "@/components/landing/Footer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TrustCircle — Trust the person, not just the message" },
      {
        name: "description",
        content:
          "TrustCircle helps families verify identity, stop impersonation scams, and confirm emergency requests before money ever moves.",
      },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <LandingNav />
      <main>
        <Hero />
        <HowItWorks />
        <FeaturesSection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
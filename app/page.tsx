import Nav from "@/components/landing/Nav";
import Hero from "@/components/landing/Hero";
import AutoSection from "@/components/landing/AutoSection";
import SynthesisSection from "@/components/landing/SynthesisSection";
import Capabilities from "@/components/landing/Capabilities";
import Creative from "@/components/landing/Creative";
import Pricing from "@/components/landing/Pricing";
import Waitlist from "@/components/landing/Waitlist";
import Footer from "@/components/landing/Footer";

export default function LandingPage() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <AutoSection />
        <SynthesisSection />
        <Capabilities />
        <Creative />
        <Pricing />
        <Waitlist />
      </main>
      <Footer />
    </>
  );
}

import { MotionConfig } from "motion/react";
import BankPrivacySection from "../components/BankPrivacySection";
import FeatureStorytellingSection from "../components/FeatureStorytellingSection";
import HeroSection from "../components/HeroSection";
import HowItWorksSection from "../components/HowItWorksSection";
import LandingNavbar from "../components/LandingNavbar";
import MoneyPlaygroundSection from "../components/MoneyPlaygroundSection";
import RevealOnScroll from "../components/RevealOnScroll";
import SecurityFaqSection from "../components/SecurityFaqSection";
import VisualizationShowcaseSection from "../components/VisualizationShowcaseSection";

export default function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-canvas text-ink-primary">
        <LandingNavbar />
        <main>
          <HeroSection />
          <FeatureStorytellingSection />
          <VisualizationShowcaseSection />
          <RevealOnScroll>
            <MoneyPlaygroundSection />
          </RevealOnScroll>
          <RevealOnScroll>
            <BankPrivacySection />
          </RevealOnScroll>
          <RevealOnScroll>
            <HowItWorksSection />
          </RevealOnScroll>
          <RevealOnScroll>
            <SecurityFaqSection />
          </RevealOnScroll>
        </main>
      </div>
    </MotionConfig>
  );
}

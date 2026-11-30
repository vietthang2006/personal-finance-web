import BankPrivacySection from "../components/BankPrivacySection";
import FeatureBentoSection from "../components/FeatureBentoSection";
import HeroSection from "../components/HeroSection";
import LandingNavbar from "../components/LandingNavbar";
import SavingsCalculatorWidget from "../components/SavingsCalculatorWidget";
import SecurityFaqSection from "../components/SecurityFaqSection";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      <LandingNavbar />
      <main>
        <HeroSection />
        <BankPrivacySection />
        <FeatureBentoSection />
        <SavingsCalculatorWidget />
        <SecurityFaqSection />
      </main>
    </div>
  );
}

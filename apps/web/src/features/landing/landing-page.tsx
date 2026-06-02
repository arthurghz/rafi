import { SiteHeader } from './sections/site-header';
import { HeroSection } from './sections/hero-section';
import { DemoSection } from './sections/demo-section';
import { FeaturesSection } from './sections/features-section';
import { RealtimeSection } from './sections/realtime-section';
import { PricingSection } from './sections/pricing-section';
import { TestimonialsSection } from './sections/testimonials-section';
import { CtaSection } from './sections/cta-section';
import { SiteFooter } from './sections/site-footer';

export function LandingPage() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="flex-1">
        <HeroSection />
        <DemoSection />
        <FeaturesSection />
        <RealtimeSection />
        <PricingSection />
        <TestimonialsSection />
        <CtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}

import Navbar from './Navbar';
import Hero from './Hero';
import TrustBar from './TrustBar';
import Features from './Features';
import Timeline from './Timeline';
import DashboardPreview from './DashboardPreview';
import Pricing from './Pricing';
import CTA from './CTA';
import Footer from './Footer';
import DeferredBackground from '@/components/ui/DeferredBackground';

// Decorative noise texture (512x512 PNG, ~220 KB) drawn at 2% opacity over the
// whole page. Loaded after the window load event through the image optimizer.
const GRAIN_TEXTURE =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuA-w0ECrdPUClZb6gh1smo2d9WBZZJ8DVqKiwXf4YNG688arpPx9_dh3g55TsOLos73OSgyZPn65qOgmiAL_qUUo5IG--t215sZbRYaw1HQYlGMemrRA3dsjxWIK7FBAJkerQ7ssnV_d3wA1rqDsTlY0d_Yj3LY1kBFcXdedV_bP1s6kWG6Ir-LJjUc-1MeU_lttnDqKsssl8N7YPe2JuhOXmi6UmFYwYxXEdL4zlQKgG1zL5e2vbwYWWrouCyYgr7WVQihq5GlE8s';

export default function NewLandingPage() {
  return (
    <>
      <DeferredBackground className="grain-overlay" mode="idle" optimize={384} quality={50} src={GRAIN_TEXTURE} aria-hidden="true" />
      <div className="min-h-screen landing-theme-wrapper">
        <Navbar />
        <main>
          <Hero />
          <TrustBar />
          <Features />
          <Timeline />
          <DashboardPreview />
          <Pricing />
          <CTA />
        </main>
        <Footer />
      </div>
    </>
  );
}

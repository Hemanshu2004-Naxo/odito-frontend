"use client";

import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect } from 'react';
import ParticleField from '@/components/landing/ParticleField';
import Hero from '@/components/landing/Hero';
import ARIAChat from '@/components/onboarding/ARIAChat';
import TrustBar from '@/components/landing/TrustBar';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

export default function OnboardingPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, hasProjects, checkProjectExistence } = useAuth();

  // "Add project" from the dashboard opens this page. Users who already have a
  // project get a close button back to the dashboard; a brand-new user (no
  // project yet) has nowhere to go back to, so it stays hidden for them.
  // Nothing is saved until the chat's last step creates the project and moves
  // on to processing, so closing earlier leaves no half-made project behind.
  useEffect(() => {
    if (isAuthenticated && hasProjects === null) checkProjectExistence().catch(() => {});
  }, [isAuthenticated, hasProjects, checkProjectExistence]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  // NOTE (Phase 15.5): this used to also redirect to /pricing on mount when
  // getRemainingCredits(user) <= 0, using AuthContext's user snapshot — a
  // value that's only refreshed on auth events, not live. Two problems:
  // it fired on stale data, and /pricing has no working upgrade path for
  // an authenticated user (dead end #2, on top of the one this phase
  // fixes). The credit check now happens inside ARIAChat itself, right
  // before project creation, using a fresh subscription fetch — with an
  // inline Upgrade CTA instead of a redirect. See ARIAChat.jsx.

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-foreground">Loading...</div>
      </div>
    );
  }

  // Don't render if not authenticated
  if (!isAuthenticated) {
    return null;
  }

  const handleChatComplete = () => {
    router.push('/processing');
  };

  return (
    <div className="min-h-screen bg-bg relative overflow-hidden">
      {/* Background gradients */}
      <div className="absolute inset-0">
        {/* Radial purple glow at top */}
        <div 
          className="absolute top-0 left-1/2 transform -translate-x-1/2 w-[800px] h-[400px] rounded-full opacity-18"
          style={{
            background: 'radial-gradient(circle, rgba(124,58,237,0.18) 0%, transparent 70%)'
          }}
        />
        
        {/* Radial cyan glow at bottom right */}
        <div 
          className="absolute bottom-0 right-0 w-[600px] h-[300px] rounded-full opacity-10"
          style={{
            background: 'radial-gradient(circle, rgba(0,229,255,0.1) 0%, transparent 70%)'
          }}
        />
      </div>

      {/* Particle Field */}
      <ParticleField />

      {hasProjects === true && (
        <Button
          variant="outline"
          size="icon-lg"
          className="tap-target absolute top-4 right-4 z-20 sm:top-6 sm:right-6"
          title="Cancel and go back to the dashboard"
          aria-label="Cancel adding a project and go back to the dashboard"
          onClick={() => router.push('/app/dashboard')}
        >
          <X strokeWidth={2.5} aria-hidden="true" />
        </Button>
      )}

      {/* Main Content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12">
        <Hero />
        <ARIAChat onComplete={handleChatComplete} />
        <TrustBar />
      </div>
    </div>
  );
}

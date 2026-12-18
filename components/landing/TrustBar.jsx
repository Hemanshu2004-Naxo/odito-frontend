import Image from 'next/image';

// Onboarding footer: the odito wordmark, deep colours on light themes and the
// bright variant on dark (same pair and toggle as components/sidebar/SidebarHeader.jsx).
const TrustBar = () => {
  return (
    <div className="trust-row">
      <div className="trust-badge">
        <Image src="/logo/odito-logo-on-light.png" alt="odito" width={1200} height={424} sizes="68px" className="block object-contain dark:hidden" style={{ height: 24, width: 'auto' }} />
        <Image src="/logo/odito-logo-on-dark.png" alt="" aria-hidden="true" width={1200} height={424} sizes="68px" className="hidden object-contain dark:block" style={{ height: 24, width: 'auto' }} />
      </div>
    </div>
  );
};

export default TrustBar;

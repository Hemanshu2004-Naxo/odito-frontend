import Image from 'next/image';

/**
 * ODITO's chat avatar: the brand mark, deep colours on light themes and the
 * bright variant on dark (same pair and toggle as components/sidebar/SidebarHeader.jsx).
 */
export default function OditoAvatar() {
  return (
    <div className="chat-avatar chat-avatar--logo" aria-hidden="true">
      <Image src="/logo/odito-mark-on-light.png" alt="" width={512} height={512} sizes="40px" className="block object-contain dark:hidden" />
      <Image src="/logo/odito-mark-on-dark.png" alt="" width={512} height={512} sizes="40px" className="hidden object-contain dark:block" />
    </div>
  );
}

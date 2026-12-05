import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const APP_BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Leonida Atlas — GTA VI Companion Map",
  description:
    "Explore community-mapped locations by story chapter. Track your progress and in-game wallet on your phone.",
  applicationName: "Leonida Atlas",
  manifest: `${APP_BASE_PATH}/manifest.webmanifest`,
  appleWebApp: {
    capable: true,
    title: "Leonida Atlas",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: `${APP_BASE_PATH}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
      { url: `${APP_BASE_PATH}/icons/icon-512.png`, sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: `${APP_BASE_PATH}/icons/apple-touch-icon.png`, sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b1016",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0b1016] text-[#e6edf3]">
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}

/**
 * Registers the service worker.
 *
 * Registration is skipped in development because a cached shell would
 * shadow live edits. On iOS the worker only controls the app once it has
 * been launched from the home screen, which is the standard PWA behaviour.
 */
function ServiceWorkerRegistrar() {
  if (process.env.NODE_ENV !== "production") return null;

  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', function () {
              navigator.serviceWorker.register('${APP_BASE_PATH}/sw.js', {
                scope: '${APP_BASE_PATH}/'
              }).catch(function () {});
            });
          }
        `,
      }}
    />
  );
}

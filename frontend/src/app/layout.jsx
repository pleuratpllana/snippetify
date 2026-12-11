import "@/global.css";
import Providers from "./providers";

export const metadata = {
  title: { default: "Snippetify — Your code, organized", template: "%s | Snippetify" },
  description: "Save, organize, and rediscover your code snippets in one place.",
  applicationName: "Snippetify",
  ...(process.env.NEXT_PUBLIC_SITE_URL
    ? { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL) }
    : {}),
  openGraph: { title: "Snippetify", description: "Save, organize, and rediscover your code snippets in one place.", type: "website" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><Providers>{children}</Providers></body>
    </html>
  );
}

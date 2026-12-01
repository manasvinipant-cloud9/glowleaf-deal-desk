import "./globals.css";
export const metadata = { title: "Glowleaf Deal Desk", description: "Upload once. Hear back once." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}

import "@fontsource-variable/inter";
import "./style.css";
import "./studies.css";
import "./public-library.css";
import "./accounts.css";
export const metadata = {
  title: "Mandate · Political intelligence",
  description: "Politics is not a spectator sport.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

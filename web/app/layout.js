import "./globals.css";

export const metadata = {
  title: "Agency Content Studio — Brand-Aware AI Copywriting",
  description: "Multi-client content studio powered by LangGraph, Supermemory v5, and MCP",
};

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

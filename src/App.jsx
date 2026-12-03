import Navbar from "./components/Navbar";

export default function App() {
  return (
    <div style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc" }}>
      <Navbar />

      <main id="home" style={{ maxWidth: "1200px", margin: "0 auto", padding: "64px 20px" }}>
        <h1 style={{ fontSize: "2.5rem", marginBottom: "12px" }}>
          Welcome to Tracker
        </h1>
        <p style={{ color: "#94a3b8", fontSize: "1.05rem", maxWidth: "600px", lineHeight: 1.6 }}>
          Responsive Navbar ready hai. Ab aap iske neeche apne web page ke baaki sections build kar sakte hain.
        </p>
      </main>
    </div>
  );
}
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DocumentsPage from "./pages/DocumentsPage";
import SemanticSearch from "./components/search/SemanticSearch";
import RagChat from "./components/RagChat";
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/search" element={<SemanticSearch />} />
        <Route path="/chat" element={<RagChat />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
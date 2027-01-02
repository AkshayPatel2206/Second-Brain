import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import axiosInstance from "../../api/axios";
import { FileText, Database, Sparkles, Gauge } from "lucide-react";

const AnalyticsStatsBar = () => {
    const { documents } = useSelector((state) => state.documents);

    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const syncKey = useMemo(() => {
        const completedCount = documents.filter(
            (d) => d.status?.toUpperCase() === "COMPLETED"
        ).length;
        const failedCount = documents.filter(
            (d) => d.status?.toUpperCase() === "FAILED"
        ).length;
        return `${documents.length}-${completedCount}-${failedCount}`;
    }, [documents]);

    useEffect(() => {
        const controller = new AbortController();

        const fetchSummary = async () => {
            try {
                setError("");
                const { data } = await axiosInstance.get("/analytics/summary", {
                    signal: controller.signal,
                });
                setSummary(data.summary);
            } catch (err) {
                if (err.code === "ERR_CANCELED") return;
                setError(
                    err.response?.data?.message ||
                        "Analytics unavailable"
                );
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        fetchSummary();

        return () => controller.abort();
    }, [syncKey]);

    if (loading && !summary) {
        return (
            <div className="analytics-grid" aria-label="Loading analytics">
                {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="analytics-card analytics-skeleton">
                        <div className="analytics-skeleton-line short" />
                        <div className="analytics-skeleton-line big" />
                        <div className="analytics-skeleton-line" />
                    </div>
                ))}
            </div>
        );
    }

    if (error && !summary) {
        return null;
    }

    const docs = summary?.documents || {};
    const chunks = summary?.chunks || {};
    const chat = summary?.chat || {};

    const totalDocs = docs.total_documents ?? 0;
    const totalNotes = docs.total_notes ?? 0;
    const totalItems = totalDocs + totalNotes;
    const embeddedChunks = chunks.embedded_chunks ?? 0;
    const totalChunks = chunks.total_chunks ?? 0;
    const totalQueries = chat.total_queries ?? 0;
    const totalConversations = chat.total_conversations ?? 0;
    const avgLatencyMs = chat.avg_latency_ms ?? 0;
    const avgRetrievedChunks = chat.avg_retrieved_chunks ?? 0;

    const cards = [
        {
            label: "Knowledge Items",
            value: totalItems,
            sub: `${totalDocs} docs • ${totalNotes} notes`,
            icon: <FileText size={16} />,
            tone: "purple",
        },
        {
            label: "Indexed Vectors",
            value: embeddedChunks,
            sub: `of ${totalChunks} total chunks`,
            icon: <Database size={16} />,
            tone: "blue",
        },
        {
            label: "AI Queries Served",
            value: totalQueries,
            sub: `across ${totalConversations} ${totalConversations === 1 ? "chat" : "chats"}`,
            icon: <Sparkles size={16} />,
            tone: "green",
        },
        {
            label: "Avg RAG Latency",
            value: totalQueries > 0 ? `${avgLatencyMs} ms` : "—",
            sub:
                totalQueries > 0
                    ? `avg ${avgRetrievedChunks} chunks / query`
                    : "No queries recorded yet",
            icon: <Gauge size={16} />,
            tone: "amber",
        },
    ];

    return (
        <section className="analytics-grid" aria-label="Knowledge base analytics">
            {cards.map((card) => (
                <div key={card.label} className="analytics-card">
                    <div className="analytics-card-top">
                        <span className="analytics-label">{card.label}</span>
                        <span className={`analytics-icon ${card.tone}`}>
                            {card.icon}
                        </span>
                    </div>
                    <div className="analytics-value">{card.value}</div>
                    <div className="analytics-sub">{card.sub}</div>
                </div>
            ))}
        </section>
    );
};

export default AnalyticsStatsBar;

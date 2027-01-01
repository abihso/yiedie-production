import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "@iconify/react";
import { MobileBottomNav } from "../../components/mobile-bottom-nav";
import { api, normalizeMediaUrl, type PostReport, type User } from "../../lib/api";

const AdminReports = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [reports, setReports] = useState<PostReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void api.me()
      .then(async (currentUser) => {
        if (currentUser.role !== "admin") {
          navigate("/home", { replace: true });
          return;
        }
        const response = await api.postReports();
        if (!active) return;
        setUser(currentUser);
        setReports(response.reports);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause && typeof cause === "object" && "status" in cause && cause.status === 401) {
          navigate("/", { replace: true });
          return;
        }
        setError(cause instanceof Error ? cause.message : "Unable to load reports.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const review = async (report: PostReport, action: "dismiss" | "remove") => {
    if (busyId) return;
    setBusyId(report.id);
    setError("");
    setNotice("");
    try {
      await api.reviewPostReport(report.id, action);
      setReports((current) => current.filter((item) => item.id !== report.id && item.postId !== report.postId));
      setNotice(action === "remove" ? "Post removed from the feed and report closed." : "Report dismissed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to review this report.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f3f7ff] px-3 py-5 pb-24 sm:px-5">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#1900FF]">Yiedie admin</p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#0A0332]">Post reports</h1>
          <p className="mt-1 text-sm text-slate-600">Review posts reported by the community.</p>
        </div>
        <button type="button" onClick={() => navigate("/dashboard/admin")} className="rounded-full border border-[#1900FF] px-4 py-2 text-sm font-semibold text-[#1900FF] hover:bg-[#1900FF]/5">
          Admin dashboard
        </button>
      </header>

      <main className="mx-auto mt-5 max-w-5xl space-y-3">
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
        {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        {loading ? (
          <p className="rounded-xl border bg-white p-5 text-sm text-slate-600">Loading reports…</p>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl border bg-white p-8 text-center">
            <Icon icon="bi:check2-circle" className="mx-auto h-8 w-8 text-emerald-600" />
            <p className="mt-2 font-semibold text-[#0A0332]">No pending reports</p>
            <p className="mt-1 text-sm text-slate-600">New reports will appear here.</p>
          </div>
        ) : (
          reports.map((report) => (
            <article key={report.id} className="rounded-2xl border bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-[#0A0332]">Reported post by {report.authorName}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Reported by {report.reporterName} · {new Date(report.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Pending review</span>
              </div>
              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm font-semibold text-[#0A0332]">Reason: {report.reason || "No reason provided"}</p>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-800">{report.body || "This post has no text."}</p>
              {report.mediaUrl && (
                report.mediaType === "video" ? (
                  <video src={normalizeMediaUrl(report.mediaUrl) ?? report.mediaUrl} controls className="mt-3 max-h-80 w-full rounded-lg bg-black" />
                ) : (
                  <img src={normalizeMediaUrl(report.mediaUrl) ?? report.mediaUrl} alt="Reported post attachment" className="mt-3 max-h-80 w-full rounded-lg object-contain" />
                )
              )}
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t pt-3">
                <button type="button" disabled={busyId !== null} onClick={() => void review(report, "dismiss")} className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">
                  Dismiss report
                </button>
                <button type="button" disabled={busyId !== null} onClick={() => void review(report, "remove")} className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {busyId === report.id ? "Working…" : "Remove post"}
                </button>
              </div>
            </article>
          ))
        )}
      </main>
      {user && <MobileBottomNav />}
    </div>
  );
};

export default AdminReports;

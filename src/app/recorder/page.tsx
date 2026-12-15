import { RecorderWorkspace } from "@/components/recorder-workspace";

export default function RecorderPage() {
  return <main className="app-shell recorder-shell"><section className="main-area"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>Recorder &amp; Meetings</strong></div></header><div className="content-wrap"><RecorderWorkspace /></div></section></main>;
}

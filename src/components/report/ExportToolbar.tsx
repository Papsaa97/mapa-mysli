import { FileJson, FileText, Printer, RotateCcw } from 'lucide-react';
import type { MindMapReport } from '../../types/mindMap';
import {
  buildExportFilename,
  exportReportToJson,
  exportReportToMarkdown,
  triggerFileDownload,
} from '../../utils/export';

export interface ExportToolbarProps {
  report: MindMapReport;
  onNewTest: () => void;
}

export function ExportToolbar({ report, onNewTest }: ExportToolbarProps) {
  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleExportMarkdown = () => {
    const filename = buildExportFilename(report, 'md');
    const content = exportReportToMarkdown(report);
    triggerFileDownload(filename, content, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    const filename = buildExportFilename(report, 'json');
    const content = exportReportToJson(report);
    triggerFileDownload(filename, content, 'application/json;charset=utf-8');
  };

  return (
    <section
      id="sekce-export"
      aria-label="Export a akce reportu"
      className="no-print scroll-mt-24 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:scroll-mt-36 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="export-print-btn"
            onClick={handlePrint}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-bold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Tisk / Uložit jako PDF</span>
          </button>

          <button
            type="button"
            data-testid="export-md-btn"
            onClick={handleExportMarkdown}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
          >
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Exportovat Markdown (.md)</span>
          </button>

          <button
            type="button"
            data-testid="export-json-btn"
            onClick={handleExportJson}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
          >
            <FileJson className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Exportovat JSON</span>
          </button>
        </div>

        <button
          type="button"
          data-testid="new-test-btn"
          onClick={onNewTest}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
        >
          <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Nový test / Zpět na úvod</span>
        </button>
      </div>
    </section>
  );
}

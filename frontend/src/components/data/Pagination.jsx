import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../common";

export default function Pagination({ pagination, onPageChange }) {
  const { page = 1, page_size = 20, total_items = 0, total_pages = 0 } =
    pagination || {};

  if (total_items === 0) return null;

  const start = (page - 1) * page_size + 1;
  const end = Math.min(page * page_size, total_items);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200">
      <p className="text-sm text-slate-600">
        Showing <span className="font-medium text-slate-900">{start}</span>–
        <span className="font-medium text-slate-900">{end}</span> of{" "}
        <span className="font-medium text-slate-900">{total_items}</span>{" "}
        entries
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>Previous</span>
        </Button>
        <span className="text-sm font-medium text-slate-700 px-2">
          Page {page} of {Math.max(total_pages, 1)}
        </span>
        <Button
          variant="secondary"
          disabled={page >= total_pages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

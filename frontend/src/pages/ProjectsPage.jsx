import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, LayoutGrid, List, ArrowUpRight, Calendar, FolderKanban } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { SearchBar } from '../components/ui/SearchBar';
import { DataTable } from '../components/ui/DataTable';
import { Select } from '../components/ui/FormInput';
import { EmptyState, LoadingState, ErrorState } from '../components/ui/States';

const STATUS_OPTIONS = [
  'All Statuses',
  'Intake Captured',
  'Awaiting Client Review',
  'Brief Proposed',
  'Brief Approved',
  'Changes Requested',
  'In Progress',
  'Completed',
  'Archived',
];

function formatDate(value) {
  if (!value) return 'No deadline';
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function ProjectsPage() {
  const navigate = useNavigate();
  const {
    projects,
    projectsLoading,
    projectsError,
    fetchProjects,
    setActiveProjectId,
    globalSearch,
    setGlobalSearch,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [viewMode, setViewMode] = useState('grid');

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'All Statuses' || p.status === statusFilter;
      const clientName = p.client?.client_name || '';
      const matchesQuery =
        !q ||
        p.project_name.toLowerCase().includes(q) ||
        clientName.toLowerCase().includes(q) ||
        p.project_code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [projects, statusFilter, globalSearch]);

  const openProject = (project) => {
    setActiveProjectId(project.id);
    navigate(`/projects/${project.id}`);
  };

  const columns = [
    {
      key: 'project_name',
      label: 'Project',
      render: (row) => (
        <div className="min-w-[200px]">
          <div className="font-semibold br-text-primary">{row.project_name}</div>
          <div className="text-xs br-text-muted">
            {row.client?.client_name || 'No client'} · <span className="font-mono">{row.project_code}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (row) => <span className="text-xs br-text-secondary">{row.category}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge label={row.status} dot />,
    },
    {
      key: 'deadline',
      label: 'Deadline',
      render: (row) => (
        <span className="text-xs br-text-muted tabular-nums whitespace-nowrap">
          {formatDate(row.deadline)}
        </span>
      ),
    },
    {
      key: 'updated_at',
      label: 'Last updated',
      render: (row) => (
        <span className="text-xs br-text-muted tabular-nums whitespace-nowrap">
          {formatDate(row.updated_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          iconRight={ArrowUpRight}
          onClick={(e) => {
            e.stopPropagation();
            openProject(row);
          }}
        >
          Open
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b br-border">
        <div>
          <div className="br-label-eyebrow">Module 01 · Workspace &amp; Intake</div>
          <h1 className="br-editorial-heading text-4xl br-text-primary mt-1">Projects</h1>
          <p className="text-sm br-text-muted mt-1">
            Client engagements stored in your workspace with preserved original requests.
          </p>
        </div>
        <Button icon={Plus} onClick={() => navigate('/projects/new')}>
          New project
        </Button>
      </header>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <SearchBar
          value={globalSearch}
          onChange={setGlobalSearch}
          placeholder="Search by project name, client, code, or category..."
          className="flex-1"
        />
        <div className="flex items-center gap-2 shrink-0">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-48 text-xs py-2"
            aria-label="Filter projects by status"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </Select>
          <div className="inline-flex rounded-lg border br-border bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                viewMode === 'grid' ? 'bg-[var(--bg-subtle)] br-text-primary' : 'br-text-muted'
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                viewMode === 'table' ? 'bg-[var(--bg-subtle)] br-text-primary' : 'br-text-muted'
              }`}
              aria-label="Table view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {projectsError && (
        <ErrorState
          title="Could not load projects"
          message={projectsError}
          onRetry={() => fetchProjects()}
        />
      )}

      {projectsLoading && projects.length === 0 ? (
        <LoadingState label="Fetching your projects..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={projects.length === 0 ? 'No projects yet' : 'No projects match your filter'}
          description={
            projects.length === 0
              ? 'Create a project to preserve your client’s raw request verbatim and start requirement analysis.'
              : 'Try clearing the search query or choosing a different status filter.'
          }
          actionLabel={projects.length === 0 ? 'Create project' : undefined}
          onAction={projects.length === 0 ? () => navigate('/projects/new') : undefined}
        />
      ) : viewMode === 'table' ? (
        <Card padding="p-0">
          <DataTable columns={columns} data={filtered} onRowClick={openProject} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => openProject(p)}
              className="br-surface rounded-xl p-5 text-left flex flex-col justify-between gap-4 hover:border-[var(--border-strong)] hover:shadow-sm transition-all cursor-pointer group"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono br-text-muted">{p.project_code}</span>
                  <StatusBadge label={p.status} dot />
                </div>
                <h3 className="text-base font-semibold br-text-primary mt-2.5 group-hover:text-[var(--brand-primary)] transition-colors">
                  {p.project_name}
                </h3>
                <p className="text-xs br-text-muted mt-0.5">
                  {p.client?.client_name || 'No client'} · {p.category}
                </p>
                <p className="text-xs br-text-secondary mt-3 line-clamp-3 leading-relaxed">
                  {p.original_request}
                </p>
              </div>
              <div className="pt-3 border-t br-border flex items-center justify-between gap-2 text-[11px] br-text-muted">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDate(p.deadline)}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[var(--brand-primary)]">
                  Workspace <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

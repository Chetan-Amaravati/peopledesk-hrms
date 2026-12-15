import React, { memo, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/style.css';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  GitBranch,
  Layers,
  Lock,
  Mail,
  Maximize2,
  Minimize2,
  Network,
  Phone,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { Badge, Button, Card } from '../components/ui/index.js';
import { maskEmail, maskMobile } from '../lib/formatters.js';
import { getTeamSubtreeIds, wouldCreateManagerCycle } from '../lib/v2Rules.js';
import {
  buildOrgHierarchyGraph,
  getDepartmentAccent,
} from '../lib/orgChart.js';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

const OrgEmployeeNode = memo(function OrgEmployeeNode({ data, selected }) {
  const {
    employee,
    deptAccent,
    directCount,
    totalTeamCount,
    isCollapsed,
    isSearchMatch,
    isOnHighlightedChain,
    dimmed,
    onToggleCollapse,
  } = data;

  return (
    <div
      className={`w-[246px] rounded-2xl border bg-white dark:bg-slate-900 shadow-sm transition-all duration-150 overflow-hidden select-none ${
        selected
          ? 'border-[#0F8B8D] ring-2 ring-[#0F8B8D]/40 shadow-lg'
          : isSearchMatch
          ? 'border-amber-500 ring-2 ring-amber-400/50 shadow-lg'
          : isOnHighlightedChain
          ? 'border-[#0F8B8D]/70 shadow-md'
          : 'border-slate-200/90 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
      } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !bg-slate-400 dark:!bg-slate-500 !border-0"
      />
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!w-2 !h-2 !bg-slate-400 dark:!bg-slate-500 !border-0"
      />

      {/* Department accent bar */}
      <div className="h-1.5 w-full" style={{ backgroundColor: deptAccent }} />

      <div className="p-3 space-y-2.5">
        <div className="flex items-start gap-2.5">
          <div
            className="h-9 w-9 rounded-xl text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-xs"
            style={{ backgroundColor: deptAccent }}
          >
            {getInitials(employee.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {employee.name}
              </div>
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  employee.status === 'Active'
                    ? 'bg-emerald-500'
                    : employee.status === 'Notice Period'
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                }`}
                title={employee.status}
              />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {employee.designation}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: deptAccent }}
            />
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
              {employee.department}
            </span>
            <span className="text-[10px] font-mono text-slate-400">· {employee.id}</span>
          </div>

          {directCount > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse?.(employee.id);
              }}
              title={isCollapsed ? `Expand ${totalTeamCount} reports` : 'Collapse subtree'}
              className="nodrag nopan inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:border-[#0F8B8D] px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              {isCollapsed ? (
                <>
                  <ChevronRight className="h-3 w-3 text-[#0F8B8D]" />
                  <span>+{totalTeamCount}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3 w-3 text-slate-500" />
                  <span>{directCount}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2 !h-2 !bg-slate-400 dark:!bg-slate-500 !border-0"
      />
      <Handle
        id="trunk"
        type="source"
        position={Position.Bottom}
        style={{ left: 16 }}
        className="!w-2 !h-2 !bg-slate-400 dark:!bg-slate-500 !border-0"
      />
    </div>
  );
});

const NODE_TYPES = { orgNode: OrgEmployeeNode };

function OrgChartCanvas() {
  const { session, company, state, dispatch, logAudit, showToast } = useHrms();
  const { theme } = useTheme();
  const { fitView } = useReactFlow();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [collapsedIds, setCollapsedIds] = useState([]);
  const [selectedEmpId, setSelectedEmpId] = useState(null);
  const [revealedMap, setRevealedMap] = useState({});

  const isHrAdmin = session?.role === 'hr_admin';
  const managerSubtreeSet = useMemo(() => {
    if (session?.role !== 'manager') return null;
    return new Set([session.empId, ...getTeamSubtreeIds(state.employees, session.empId)]);
  }, [session?.role, session?.empId, state.employees]);

  // Open requested employee (?emp=...) or default to company CEO when workspace loads
  useEffect(() => {
    const paramEmp = searchParams.get('emp');
    if (paramEmp && state.employees.some((e) => e.id === paramEmp)) {
      setSelectedEmpId(paramEmp);
      setSearchParams({}, { replace: true });
      return;
    }
    if (!selectedEmpId || !state.employees.some((e) => e.id === selectedEmpId)) {
      const rootCeo =
        state.employees.find((e) => !e.managerId && e.status !== 'Exited') ||
        state.employees[0];
      setSelectedEmpId(rootCeo?.id || null);
    }
  }, [company.id, state.employees, searchParams, setSearchParams]);

  const toggleCollapse = (empId) => {
    setCollapsedIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  // Auto-uncollapse ancestors whenever a search query is active so matches remain visible
  const effectiveCollapsedIds = useMemo(() => {
    if (!searchQuery.trim()) return collapsedIds;
    return [];
  }, [collapsedIds, searchQuery]);

  const graph = useMemo(() => {
    const built = buildOrgHierarchyGraph(state.employees, {
      collapsedIds: effectiveCollapsedIds,
      searchQuery,
      deptFilter,
    });
    return {
      ...built,
      nodes: built.nodes.map((node) => ({
        ...node,
        selected: node.id === selectedEmpId,
        data: {
          ...node.data,
          onToggleCollapse: toggleCollapse,
        },
      })),
    };
  }, [state.employees, effectiveCollapsedIds, searchQuery, deptFilter, selectedEmpId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (graph.matchingIds.length > 0 && searchQuery.trim()) {
        setSelectedEmpId(graph.matchingIds[0]);
        fitView({
          nodes: graph.matchingIds.map((id) => ({ id })),
          duration: 320,
          padding: 0.4,
        });
      } else {
        fitView({ duration: 280, padding: 0.14 });
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [graph.nodes.length, company.id, searchQuery, fitView]);

  const departments = useMemo(() => {
    const set = new Set(
      state.employees.filter((e) => e.status !== 'Exited').map((e) => e.department)
    );
    return Array.from(set);
  }, [state.employees]);

  const selectedEmployee = useMemo(
    () => state.employees.find((e) => e.id === selectedEmpId) || null,
    [state.employees, selectedEmpId]
  );

  const selectedRelations = useMemo(() => {
    if (!selectedEmployee) return null;
    const manager = selectedEmployee.managerId
      ? state.employees.find((e) => e.id === selectedEmployee.managerId) || null
      : null;
    const directReports = state.employees.filter(
      (e) => e.managerId === selectedEmployee.id && e.status !== 'Exited'
    );
    return { manager, directReports };
  }, [selectedEmployee, state.employees]);

  const handleRevealContact = (empId) => {
    const key = `${empId}:contact`;
    const revealed = Boolean(revealedMap[key]);
    setRevealedMap((prev) => ({ ...prev, [key]: !revealed }));
    if (!revealed) {
      logAudit(
        'Reveal Sensitive Field',
        `${empId} (Org Chart Contact)`,
        'Masked',
        `Revealed by ${session?.roleLabel || 'User'}`
      );
      showToast('Contact details revealed & logged to Audit Log.', 'info');
    }
  };

  const handleCollapseToDeptHeads = () => {
    const l2AndL3Managers = state.employees
      .filter((e) => (e.level === 2 || e.level === 3) && state.employees.some((c) => c.managerId === e.id))
      .map((e) => e.id);
    setCollapsedIds(l2AndL3Managers);
  };

  const handleReassignManager = (empId, newMgrId) => {
    if (wouldCreateManagerCycle(state.employees, empId, newMgrId || null)) {
      showToast('Circular reporting blocked: manager cannot report to a subordinate.', 'error');
      return;
    }
    dispatch({ type: 'REASSIGN_MANAGER', payload: { empId, newManagerId: newMgrId || null } });
    showToast('Reporting hierarchy updated live.', 'success');
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Single-Row Control Bar */}
      <Card bodyClassName="px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find person, role or ID..."
                aria-label="Search org chart"
                className="pl-9 pr-3 py-1.5 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Highlight department in org chart"
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <Badge tone="teal">
              {graph.stats.totalNodes} visible · {graph.stats.maxDepth} levels
            </Badge>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCollapsedIds([])}
              title="Expand all reporting branches"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Expand All
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCollapseToDeptHeads}
              title="Collapse teams under Department Heads"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              Top Levels
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fitView({ duration: 300, padding: 0.14 })}
            >
              <Layers className="h-3.5 w-3.5" />
              Fit View
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Canvas + Side Person Card (Fits cleanly inside 720p & 900p viewports) */}
      <div className="flex gap-4 items-stretch h-[calc(100vh-190px)] min-h-[470px]">
        <div className="flex-1 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden relative">
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            nodeTypes={NODE_TYPES}
            onNodeClick={(_, node) => setSelectedEmpId(node.id)}
            fitView
            minZoom={0.12}
            maxZoom={1.5}
            nodesDraggable={false}
            nodesConnectable={false}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              color={theme === 'dark' ? '#334155' : '#CBD5E1'}
              gap={22}
              size={1}
            />
            <Panel position="top-left">
              <div className="flex items-center gap-1.5 flex-wrap rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-700 px-2.5 py-1.5 shadow-xs">
                {departments.map((dept) => {
                  const active = deptFilter === dept;
                  const color = getDepartmentAccent(dept);
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => setDeptFilter(active ? 'All' : dept)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                      {dept}
                    </button>
                  );
                })}
              </div>
            </Panel>
            <Controls
              showInteractive={false}
              className="!bg-white dark:!bg-slate-800 !border-slate-200 dark:!border-slate-700 !rounded-xl !shadow-sm"
            />
            <MiniMap
              pannable
              zoomable
              nodeColor={(n) => n.data?.deptAccent || '#0F8B8D'}
              maskColor={theme === 'dark' ? 'rgba(15, 23, 42, 0.75)' : 'rgba(241, 245, 249, 0.7)'}
              className="!bg-white dark:!bg-slate-900 !border !border-slate-200 dark:!border-slate-700 !rounded-xl"
            />
          </ReactFlow>
        </div>

        {/* Selected Employee Side Card */}
        {selectedEmployee && selectedRelations && (
          <aside className="w-[340px] shrink-0 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Network className="h-3.5 w-3.5 text-[#0F8B8D]" />
                Org Inspector
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmpId(null)}
                aria-label="Close inspector"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Person Header */}
              <div className="flex items-center gap-3">
                <div
                  className="h-12 w-12 rounded-2xl text-white flex items-center justify-center text-sm font-bold shrink-0 shadow-sm"
                  style={{ backgroundColor: getDepartmentAccent(selectedEmployee.department) }}
                >
                  {getInitials(selectedEmployee.name)}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white truncate">
                    {selectedEmployee.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {selectedEmployee.designation}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <Badge tone="navy">{selectedEmployee.department}</Badge>
                    <span className="text-[11px] font-mono text-slate-400">{selectedEmployee.id}</span>
                  </div>
                </div>
              </div>

              {/* Contact (Masked by Default) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Lock className="h-3 w-3" /> Contact
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRevealContact(selectedEmployee.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F8B8D] hover:underline cursor-pointer"
                  >
                    {revealedMap[`${selectedEmployee.id}:contact`] ? (
                      <>
                        <EyeOff className="h-3 w-3" /> Hide
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" /> Reveal
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">
                      {revealedMap[`${selectedEmployee.id}:contact`]
                        ? selectedEmployee.mobile
                        : maskMobile(selectedEmployee.mobile)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {revealedMap[`${selectedEmployee.id}:contact`]
                        ? selectedEmployee.email
                        : maskEmail(selectedEmployee.email)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Reporting Manager */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <GitBranch className="h-3.5 w-3.5 text-[#0F8B8D]" />
                  Reporting Line
                </div>

                {selectedRelations.manager ? (
                  <button
                    type="button"
                    onClick={() => setSelectedEmpId(selectedRelations.manager.id)}
                    className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-[#0F8B8D] p-2.5 transition-colors cursor-pointer"
                  >
                    <div className="text-[10px] text-slate-400">Reports to</div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {selectedRelations.manager.name} ({selectedRelations.manager.id})
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {selectedRelations.manager.designation}
                    </div>
                  </button>
                ) : (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 text-xs text-slate-600 dark:text-slate-300">
                    Top of Organization Hierarchy (CEO)
                  </div>
                )}

                {isHrAdmin && (
                  <div className="pt-1">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Change Reporting Manager (HR Admin)
                    </label>
                    <select
                      value={selectedEmployee.managerId || ''}
                      onChange={(e) => handleReassignManager(selectedEmployee.id, e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                    >
                      <option value="">None (Top Executive)</option>
                      {state.employees
                        .filter((m) => m.id !== selectedEmployee.id && m.status !== 'Exited')
                        .map((m) => {
                          const createsCycle = wouldCreateManagerCycle(
                            state.employees,
                            selectedEmployee.id,
                            m.id
                          );
                          return (
                            <option key={m.id} value={m.id} disabled={createsCycle}>
                              {m.name} ({m.id}){createsCycle ? ' — subordinate (blocked)' : ''}
                            </option>
                          );
                        })}
                    </select>
                  </div>
                )}
              </div>

              {/* Direct Team Members */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  Direct Reports ({selectedRelations.directReports.length})
                </div>

                {selectedRelations.directReports.length === 0 ? (
                  <p className="text-xs text-slate-400">No direct reports.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedRelations.directReports.map((rep) => (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => setSelectedEmpId(rep.id)}
                        className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 hover:border-[#0F8B8D] px-2.5 py-2 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {rep.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {rep.designation}
                          </div>
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {(session?.role === 'ceo' ||
              session?.role === 'hr_admin' ||
              (session?.role === 'manager' && managerSubtreeSet?.has(selectedEmployee.id))) && (
              <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50">
                <Link to={`/employees?emp=${selectedEmployee.id}`}>
                  <Button size="sm" className="w-full">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Full 6-Tab Profile
                  </Button>
                </Link>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

export function OrgChartPage() {
  return (
    <ReactFlowProvider>
      <OrgChartCanvas />
    </ReactFlowProvider>
  );
}

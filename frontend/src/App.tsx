import { useCallback, useEffect, useState } from 'react';
import { DataTable } from './components/DataTable';
import { FarmerMasterPage } from './components/FarmerMasterPage';
import { FilterBar } from './components/FilterBar';
import { Header, type AppPage } from './components/Header';
import { Pagination } from './components/Pagination';
import { RecordDetailModal } from './components/RecordDetailModal';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { SummaryCards } from './components/SummaryCards';
import { useRecordsDashboard } from './hooks/useRecordsDashboard';
import { useTheme } from './hooks/useTheme';
import type { MilkRecord, TableDensity } from './types/record';

function getPageFromLocation(): AppPage {
  if (typeof window === 'undefined') return 'dashboard';
  return window.location.pathname.startsWith('/farmers') ? 'farmers' : 'dashboard';
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const dashboard = useRecordsDashboard();

  const [currentPage, setCurrentPage] = useState<AppPage>(getPageFromLocation);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [density, setDensity] = useState<TableDensity>('comfortable');
  const [selectedRecord, setSelectedRecord] = useState<MilkRecord | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPage(getPageFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = useCallback((page: AppPage) => {
    setCurrentPage(page);
    const targetPath = page === 'farmers' ? '/farmers' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, []);

  const isFiltered = Boolean(dashboard.filters.shift || dashboard.filters.stationId.trim());

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        currentPage={currentPage}
        collapsed={sidebarCollapsed}
        onNavigate={handleNavigate}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          currentPage={currentPage}
          onNavigate={handleNavigate}
          apiReachable={dashboard.apiReachable}
          health={dashboard.health}
          realtimeStatus={dashboard.realtimeStatus}
          lastReceivedAt={dashboard.summary.lastReceivedAt}
          isRefreshing={dashboard.isRefreshing}
          theme={theme}
          onRefresh={() => void dashboard.refreshAll()}
          onToggleTheme={toggleTheme}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1680px] flex-1 space-y-4 px-4 py-5 sm:px-6">
          {currentPage === 'farmers' ? (
            <FarmerMasterPage />
          ) : (
            <>
              <SummaryCards
                summary={dashboard.summary}
                isFiltered={isFiltered}
                isLoading={dashboard.isLoading}
              />

              <FilterBar
                filters={dashboard.filters}
                stations={dashboard.stations}
                totalMatching={dashboard.pagination.totalRecords}
                pendingNewCount={dashboard.pendingNewCount}
                onApplyFilters={dashboard.applyFilters}
                onClearFilters={dashboard.clearFilters}
                onRemoveFilter={dashboard.removeFilter}
                onJumpToLatest={dashboard.jumpToLatest}
              />

              <DataTable
                records={dashboard.records}
                sortBy={dashboard.sortBy}
                sortOrder={dashboard.sortOrder}
                density={density}
                isLoading={dashboard.isLoading}
                error={dashboard.error}
                isFiltered={isFiltered}
                highlightedIds={dashboard.highlightedIds}
                onSort={dashboard.handleSort}
                onRetry={() => void dashboard.refreshAll()}
                onClearFilters={dashboard.clearFilters}
                onSelectRecord={setSelectedRecord}
              />

              <Pagination
                pagination={dashboard.pagination}
                onPageChange={dashboard.setPage}
                onLimitChange={dashboard.handleLimitChange}
              />
            </>
          )}
        </main>
      </div>

      <RecordDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
        density={density}
        onChangeDensity={setDensity}
        realtimeEnabled={dashboard.realtimeEnabled}
        onToggleRealtime={dashboard.setRealtimeEnabled}
        realtimeStatus={dashboard.realtimeStatus}
        health={dashboard.health}
      />
    </div>
  );
}

export default App;

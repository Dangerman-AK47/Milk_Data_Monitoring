import { useState } from 'react';
import { DataTable } from './components/DataTable';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { Pagination } from './components/Pagination';
import { RecordDetailModal } from './components/RecordDetailModal';
import { SettingsModal } from './components/SettingsModal';
import { SummaryCards } from './components/SummaryCards';
import { useRecordsDashboard } from './hooks/useRecordsDashboard';
import { useTheme } from './hooks/useTheme';
import type { MilkRecord, TableDensity } from './types/record';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const dashboard = useRecordsDashboard();

  const [density, setDensity] = useState<TableDensity>('comfortable');
  const [selectedRecord, setSelectedRecord] = useState<MilkRecord | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const isFiltered = Boolean(dashboard.filters.shift || dashboard.filters.stationId.trim());

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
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

      <main className="mx-auto max-w-[1680px] space-y-4 px-4 py-5 sm:px-6">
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
      </main>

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

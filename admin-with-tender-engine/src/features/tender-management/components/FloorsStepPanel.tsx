import { useState } from 'react';
import { Copy } from 'lucide-react';
import {
  AnswerState,
  BuildingFloor,
  FloorScopeStatus,
  FloorType,
  ProjectBuilding,
  ScopeId,
} from '../types/domain';
import { ANSWER_STATE_OPTIONS } from '../domain/catalog';
import {
  FLOOR_SCOPE_STATUS_OPTIONS,
  FLOOR_TYPE_OPTIONS,
  defaultFloorName,
  getFloorsToDropOnCountChange,
  getVisibleFloorsForBuilding,
  hasBuildingData,
  reconcileBuildingFloors,
} from '../domain/buildings';
import { NumberStepper } from './NumberStepper';

interface FloorsStepPanelProps {
  buildings: ProjectBuilding[];
  activeScopes: ScopeId[];
  onUpdateBuilding: (buildingId: string, updater: (prev: ProjectBuilding) => ProjectBuilding) => void;
  onCopyFromBuilding: (sourceBuildingId: string, targetBuildingId: string) => void;
  onConfirmAction: (req: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  }) => void;
}

export function FloorsStepPanel({
  buildings,
  activeScopes,
  onUpdateBuilding,
  onCopyFromBuilding,
  onConfirmAction,
}: FloorsStepPanelProps) {
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>(
    buildings[0]?.id ?? ''
  );
  const [copySourceId, setCopySourceId] = useState<string>('');

  const isMultiScope = activeScopes.length > 1;
  const activeBuilding =
    buildings.find((b) => b.id === selectedBuildingId) ?? buildings[0];

  if (!activeBuilding) return null;

  const visibleFloors = getVisibleFloorsForBuilding(activeBuilding);
  const otherBuildings = buildings.filter((b) => b.id !== activeBuilding.id);

  const applyBasementDecision = (nextAns: AnswerState) => {
    onUpdateBuilding(activeBuilding.id, (prev) => {
      const nextBasementCount =
        nextAns === 'yes' ? Math.max(1, prev.basementFloorsCount || 1) : prev.basementFloorsCount;
      return {
        ...prev,
        basement: nextAns,
        basementFloorsCount: nextBasementCount,
        floors: reconcileBuildingFloors(
          prev.floors,
          nextAns,
          nextBasementCount,
          prev.aboveGroundFloorsCount
        ),
      };
    });
  };

  const applyBasementCount = (nextCount: number) => {
    const safeNext = Math.max(0, nextCount);
    const check = getFloorsToDropOnCountChange(
      activeBuilding,
      safeNext,
      activeBuilding.aboveGroundFloorsCount
    );
    const commit = () => {
      onUpdateBuilding(activeBuilding.id, (prev) => ({
        ...prev,
        basementFloorsCount: safeNext,
        floors: reconcileBuildingFloors(
          prev.floors,
          prev.basement,
          safeNext,
          prev.aboveGroundFloorsCount
        ),
      }));
    };
    if (check.hasData && safeNext < activeBuilding.basementFloorsCount) {
      onConfirmAction({
        title: 'تقليل عدد أدوار القبو',
        message: `سيتم إخفاء ${check.dropped.length} دور يحتوي على بيانات محفوظة. هل تريد المتابعة؟`,
        confirmLabel: 'متابعة',
        onConfirm: commit,
      });
    } else {
      commit();
    }
  };

  const applyAboveGroundCount = (nextCount: number) => {
    const safeNext = Math.max(1, nextCount);
    const check = getFloorsToDropOnCountChange(
      activeBuilding,
      activeBuilding.basementFloorsCount,
      safeNext
    );
    const commit = () => {
      onUpdateBuilding(activeBuilding.id, (prev) => ({
        ...prev,
        aboveGroundFloorsCount: safeNext,
        floors: reconcileBuildingFloors(
          prev.floors,
          prev.basement,
          prev.basementFloorsCount,
          safeNext
        ),
      }));
    };
    if (check.hasData && safeNext < activeBuilding.aboveGroundFloorsCount) {
      onConfirmAction({
        title: 'تقليل عدد الأدوار فوق الأرض',
        message: `سيتم إخفاء ${check.dropped.length} دور يحتوي على بيانات محفوظة. هل تريد المتابعة؟`,
        confirmLabel: 'متابعة',
        onConfirm: commit,
      });
    } else {
      commit();
    }
  };

  const updateFloor = (
    floorId: string,
    patch: Partial<BuildingFloor>
  ) => {
    onUpdateBuilding(activeBuilding.id, (prev) => ({
      ...prev,
      floors: prev.floors.map((f) => (f.id === floorId ? { ...f, ...patch } : f)),
    }));
  };

  const handleFloorTypeChange = (floor: BuildingFloor, nextType: FloorType) => {
    onUpdateBuilding(activeBuilding.id, (prev) => {
      const seq =
        prev.floors.filter((f) => f.floorType === nextType && f.id !== floor.id).length + 1;
      return {
        ...prev,
        floors: prev.floors.map((f) => {
          if (f.id !== floor.id) return f;
          return {
            ...f,
            floorType: nextType,
            name: f.isCustomName ? f.name : defaultFloorName(nextType, seq),
            repeatCount: nextType === 'typical' ? Math.max(1, f.repeatCount || 1) : 1,
          };
        }),
      };
    });
  };

  const handleTriggerCopy = () => {
    if (!copySourceId) return;
    const targetHasData = hasBuildingData(activeBuilding);
    const commit = () => {
      onCopyFromBuilding(copySourceId, activeBuilding.id);
      setCopySourceId('');
    };
    if (targetHasData) {
      const source = buildings.find((b) => b.id === copySourceId);
      onConfirmAction({
        title: 'نسخ من مبنى آخر',
        message: `سيتم استبدال بيانات الأدوار في «${activeBuilding.name}» ببيانات «${source?.name ?? ''}». هل تريد المتابعة؟`,
        confirmLabel: 'نسخ واستبدال',
        onConfirm: commit,
      });
    } else {
      commit();
    }
  };

  return (
    <div className="space-y-4">
      {/* Building selector tabs when multiple buildings */}
      {buildings.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {buildings.map((b) => {
            const selected = b.id === activeBuilding.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBuildingId(b.id)}
                className={`min-h-[38px] shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer ${
                  selected
                    ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                    : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328]'
                }`}
              >
                {b.name}
                {b.identicalCount > 1 && (
                  <span className="mr-1.5 font-mono opacity-80">×{b.identicalCount}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBE8] pb-3">
          <h3 className="text-sm font-semibold text-[#1F2328]">
            {activeBuilding.name}
          </h3>

          {otherBuildings.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={copySourceId}
                onChange={(e) => setCopySourceId(e.target.value)}
                aria-label="نسخ من مبنى آخر"
                className="min-h-[36px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-xs text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
              >
                <option value="">نسخ من مبنى آخر</option>
                {otherBuildings.map((ob) => (
                  <option key={ob.id} value={ob.id}>
                    {ob.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!copySourceId}
                onClick={handleTriggerCopy}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D9D9D4] bg-[#F7F7F4] px-3 text-xs font-medium text-[#1F2328] hover:bg-[#EBEBE8] disabled:opacity-40 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-[#2F5D62]" />
                نسخ
              </button>
            </div>
          )}
        </div>

        {/* Basement decision & counters */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 items-end">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#5C636B]">قبو</span>
            <div className="flex items-center gap-1.5">
              {ANSWER_STATE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={activeBuilding.basement === opt.value}
                  onClick={() => applyBasementDecision(opt.value)}
                  className={`flex-1 min-h-[40px] rounded-lg border px-2 text-xs font-medium transition cursor-pointer ${
                    activeBuilding.basement === opt.value
                      ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                      : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {activeBuilding.basement === 'yes' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                عدد أدوار القبو
              </label>
              <NumberStepper
                value={activeBuilding.basementFloorsCount}
                min={1}
                max={20}
                onChange={applyBasementCount}
                ariaLabel="عدد أدوار القبو"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
              عدد الأدوار فوق الأرض
            </label>
            <NumberStepper
              value={activeBuilding.aboveGroundFloorsCount}
              min={1}
              max={150}
              onChange={applyAboveGroundCount}
              ariaLabel="عدد الأدوار فوق الأرض"
            />
          </div>
        </div>

        {/* Floors Table */}
        <div className="overflow-x-auto rounded-xl border border-[#EBEBE8]">
          <table className="w-full min-w-[640px] text-right text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#EBEBE8] bg-[#F7F7F4] text-xs font-medium text-[#5C636B]">
                <th className="px-3 py-2.5">اسم الدور</th>
                <th className="px-3 py-2.5">نوع الدور</th>
                <th className="px-3 py-2.5 w-28">عدد التكرار</th>
                <th className="px-3 py-2.5 w-40">مساحة البناء (م²)</th>
                {isMultiScope && <th className="px-3 py-2.5 w-44">الحالة</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBE8]">
              {visibleFloors.map((floor) => {
                const isTypical = floor.floorType === 'typical';
                return (
                  <tr key={floor.id} className="bg-[#FEFEFC]">
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={floor.name}
                        onChange={(e) =>
                          updateFloor(floor.id, {
                            name: e.target.value,
                            isCustomName: true,
                          })
                        }
                        aria-label="اسم الدور"
                        className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-xs sm:text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={floor.floorType}
                        onChange={(e) =>
                          handleFloorTypeChange(floor, e.target.value as FloorType)
                        }
                        aria-label="نوع الدور"
                        className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-xs sm:text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                      >
                        {FLOOR_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      {isTypical ? (
                        <input
                          type="number"
                          dir="ltr"
                          min={1}
                          max={200}
                          value={floor.repeatCount}
                          aria-label="عدد التكرار"
                          onChange={(e) => {
                            const n = parseInt(e.target.value, 10);
                            updateFloor(floor.id, {
                              repeatCount: Number.isFinite(n) && n > 0 ? n : 1,
                            });
                          }}
                          className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-center text-xs sm:text-sm tabular-nums text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                        />
                      ) : (
                        <span className="block text-center text-[#788088] tabular-nums">1</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        dir="ltr"
                        min={0}
                        step="any"
                        value={floor.areaSqm}
                        aria-label="مساحة البناء (م²)"
                        onChange={(e) =>
                          updateFloor(floor.id, { areaSqm: e.target.value })
                        }
                        className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-xs sm:text-sm tabular-nums text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                      />
                    </td>
                    {isMultiScope && (
                      <td className="px-3 py-2">
                        <select
                          value={floor.scopeStatus}
                          onChange={(e) =>
                            updateFloor(floor.id, {
                              scopeStatus: e.target.value as FloorScopeStatus,
                            })
                          }
                          aria-label="حالة الدور"
                          className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-xs text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                        >
                          <option value="">غير محدد</option>
                          {FLOOR_SCOPE_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

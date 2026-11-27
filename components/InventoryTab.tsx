import React, { useState, useEffect, useMemo } from 'react';
import { User, InventoryGroup, InventoryItem, InventoryTransaction, Partner, Customer, InventoryCheck } from '../types';
import { 
  subscribeToInventoryItems, 
  subscribeToInventoryGroups,
  subscribeToInventoryTransactions,
  subscribeToInventoryChecks,
  subscribeToPartners,
  subscribeToCustomers,
  apiAddInventoryGroup,
  apiUpdateInventoryGroup,
  apiReorderInventoryGroups,
  apiDeleteInventoryGroup,
  apiMoveInventoryItemsToGroup,
  apiAddInventoryItem,
  apiUpdateInventoryItem,
  apiDeleteInventoryItem,
  apiAddInventoryTransaction,
  apiUpdateInventoryTransaction,
  apiDeleteInventoryTransaction,
  apiAddPartnerTransaction,
  apiDeletePartnerTransaction,
  apiDeleteCustomerTransaction,
  apiAddInventoryCheck
} from '../services/storageService';
import { 
  IconPlus, 
  IconX, 
  IconTrash, 
  IconEdit, 
  IconCheck,
  IconSearch,
  IconHistory, 
  IconClipboardCheck,
  IconLayers,
  IconArrowUp,
  IconArrowDown,
  IconArrowRightLeft
} from './Icons';

interface InventoryTabProps {
  currentUser: User;
}

function removeVietnameseTones(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function matchesSearch(text: string | undefined | null, query: string): boolean {
  if (!query.trim()) return true;
  if (!text) return false;
  const qLower = query.toLowerCase().trim();
  const qNorm = removeVietnameseTones(qLower);
  return text.toLowerCase().includes(qLower) || removeVietnameseTones(text).includes(qNorm);
}

interface SelectOption {
  id: string;
  name: string;
  subLabel?: string;
}

function SearchableSelect({ 
  options, 
  value, 
  onChange, 
  placeholder 
}: { 
  options: SelectOption[], 
  value: string, 
  onChange: (val: string) => void, 
  placeholder: string 
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedOption = options.find(o => o.id === value);
  const filteredOptions = options.filter(
    o => matchesSearch(o.name, searchTerm) || matchesSearch(o.subLabel, searchTerm)
  );

  return (
    <div className="relative" ref={wrapperRef}>
      <div 
        className="w-full border border-gray-300 rounded-xl px-3.5 py-2 outline-none focus-within:border-blue-500 bg-white flex items-center cursor-text min-h-[42px]"
        onClick={() => setIsOpen(true)}
      >
        {isOpen ? (
          <input 
            autoFocus
            type="text" 
            className="w-full outline-none bg-transparent text-sm" 
            placeholder="Tìm kiếm..." 
            value={searchTerm} 
            onChange={e => setSearchTerm(e.target.value)}
          />
        ) : (
          <div className="w-full truncate text-sm text-gray-900">
            {selectedOption ? selectedOption.name : <span className="text-gray-400">{placeholder}</span>}
          </div>
        )}
      </div>
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
          {filteredOptions.length > 0 ? filteredOptions.map(o => (
            <div 
              key={o.id} 
              className={`px-3.5 py-2 hover:bg-blue-50 cursor-pointer text-sm text-gray-700 ${value === o.id ? 'bg-blue-50 font-medium text-blue-700' : ''}`}
              onClick={() => {
                onChange(o.id);
                setSearchTerm('');
                setIsOpen(false);
              }}
            >
              <div className="truncate">{o.name}</div>
              {o.subLabel && (
                <div className="text-[11px] text-gray-400 truncate">{o.subLabel}</div>
              )}
            </div>
          )) : (
            <div className="px-4 py-2.5 text-gray-500 text-sm">Không tìm thấy kết quả</div>
          )}
        </div>
      )}
    </div>
  );
}

function CurrencyInput({ value, onChange, label, required = false, readOnly = false, compact = false }: any) {
  const displayValue = value !== '' && value !== undefined && value !== null
    ? new Intl.NumberFormat('vi-VN').format(Number(value))
    : '';
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly) return;
    const rawValue = e.target.value.replace(/\./g, '').replace(/,/g, '');
    if (rawValue === '') { onChange(''); return; }
    const num = parseInt(rawValue, 10);
    if (!isNaN(num)) onChange(num.toString());
  };
  return (
    <div>
      {label && (
        <label className={`block font-medium mb-1 ${compact ? 'text-xs text-gray-500' : 'text-sm text-gray-700'}`}>
          {label}
        </label>
      )}
      <input 
        type="text" 
        value={displayValue} 
        onChange={handleChange} 
        placeholder="0"
        className={`w-full border border-gray-300 outline-none focus:border-blue-500 ${
          compact ? 'rounded-lg px-3 py-2 text-sm min-h-[42px]' : 'rounded-xl px-4 py-2.5'
        } ${readOnly ? 'bg-gray-100' : 'bg-white'}`} 
        required={required} 
        readOnly={readOnly}
      />
    </div>
  );
}

export default function InventoryTab({ currentUser }: InventoryTabProps) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [groups, setGroups] = useState<InventoryGroup[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [checks, setChecks] = useState<InventoryCheck[]>([]);

  // Search & Group filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');

  // Bulk selection on table for quick group reassignment
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [bulkTargetGroupId, setBulkTargetGroupId] = useState<string>('');
  const [isMovingBulk, setIsMovingBulk] = useState(false);

  // Modals
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showCheckModal, setShowCheckModal] = useState(false);
  const [showCheckHistoryModal, setShowCheckHistoryModal] = useState(false);
  const [groupModalTab, setGroupModalTab] = useState<'manage' | 'transfer' | null>(null);
  const [selectedStockCardItem, setSelectedStockCardItem] = useState<any | null>(null);

  useEffect(() => {
    const unsubItems = subscribeToInventoryItems(currentUser.companyId, setItems);
    const unsubGroups = subscribeToInventoryGroups(currentUser.companyId, setGroups);
    const unsubTxs = subscribeToInventoryTransactions(currentUser.companyId, setTransactions);
    const unsubPartners = subscribeToPartners(currentUser.companyId, setPartners);
    const unsubCustomers = subscribeToCustomers(currentUser.companyId, setCustomers);
    const unsubChecks = subscribeToInventoryChecks(currentUser.companyId, setChecks);

    return () => {
      unsubItems();
      unsubGroups();
      unsubTxs();
      unsubPartners();
      unsubCustomers();
      unsubChecks();
    };
  }, [currentUser.companyId]);

  const groupMap = useMemo(() => {
    const map = new Map<string, { group: InventoryGroup; index: number }>();
    groups.forEach((g, idx) => map.set(g.id, { group: g, index: idx }));
    return map;
  }, [groups]);

  // Compute stock & sort by configured group order
  const inventoryStock = useMemo(() => {
    const sortTxByLatest = (a: InventoryTransaction, b: InventoryTransaction) =>
      new Date(b.date).getTime() - new Date(a.date).getTime() ||
      new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();

    const mapped = items.map(item => {
      const itemTxs = transactions.filter(t => t.itemId === item.id);
      const imports = itemTxs.filter(t => t.type === 'IMPORT');
      const exports = itemTxs.filter(t => t.type === 'EXPORT');
      
      const totalImportQty = imports.reduce((sum, t) => sum + t.quantity, 0);
      const totalExportQty = exports.reduce((sum, t) => sum + t.quantity, 0);
      const stock = Math.round((totalImportQty - totalExportQty) * 100) / 100;

      const latestImport = [...imports].sort(sortTxByLatest)[0];
      const latestTx = [...itemTxs].sort(sortTxByLatest)[0];
      const latestDate = latestTx ? latestTx.date : '';

      const unitPrice = latestImport ? latestImport.unitPrice : 0;
      const supplierId = latestImport ? latestImport.partnerId : undefined;
      const supplierName = partners.find(p => p.id === supplierId)?.name || '';
      const note = latestImport ? latestImport.note : '';

      const groupEntry = item.groupId ? groupMap.get(item.groupId) : undefined;
      const effectiveGroupId = groupEntry ? groupEntry.group.id : null;
      const groupName = groupEntry ? groupEntry.group.name : 'Chưa phân nhóm';
      const groupSortIndex = groupEntry ? groupEntry.index : Number.MAX_SAFE_INTEGER;

      return {
        ...item,
        effectiveGroupId,
        groupName,
        groupSortIndex,
        stock,
        unitPrice,
        totalPrice: stock * unitPrice,
        supplierName,
        note,
        latestDate
      };
    });

    return mapped.sort((a, b) => {
      if (a.groupSortIndex !== b.groupSortIndex) {
        return a.groupSortIndex - b.groupSortIndex;
      }
      return a.name.localeCompare(b.name, 'vi', { numeric: true });
    });
  }, [items, transactions, partners, groupMap]);

  // Apply search & group filter
  const filteredInventoryStock = useMemo(() => {
    return inventoryStock.filter(item => {
      if (groupFilter === 'UNGROUPED' && item.effectiveGroupId !== null) return false;
      if (groupFilter !== 'ALL' && groupFilter !== 'UNGROUPED' && item.effectiveGroupId !== groupFilter) {
        return false;
      }
      if (!searchTerm.trim()) return true;
      return (
        matchesSearch(item.name, searchTerm) ||
        matchesSearch(item.groupName, searchTerm) ||
        matchesSearch(item.supplierName, searchTerm) ||
        matchesSearch(item.unit, searchTerm) ||
        matchesSearch(item.note, searchTerm)
      );
    });
  }, [inventoryStock, groupFilter, searchTerm]);

  // Group filtered items into ordered sections for display
  const groupedSections = useMemo(() => {
    const sections: {
      key: string;
      groupId: string | null;
      title: string;
      items: typeof filteredInventoryStock;
      totalValue: number;
    }[] = [];

    groups.forEach(g => {
      const sectionItems = filteredInventoryStock.filter(i => i.effectiveGroupId === g.id);
      if (sectionItems.length > 0 || groupFilter === g.id) {
        sections.push({
          key: g.id,
          groupId: g.id,
          title: g.name,
          items: sectionItems,
          totalValue: sectionItems.reduce((sum, i) => sum + i.totalPrice, 0)
        });
      }
    });

    const ungroupedItems = filteredInventoryStock.filter(i => i.effectiveGroupId === null);
    if (ungroupedItems.length > 0 || groupFilter === 'UNGROUPED') {
      sections.push({
        key: 'UNGROUPED',
        groupId: null,
        title: 'Chưa phân nhóm',
        items: ungroupedItems,
        totalValue: ungroupedItems.reduce((sum, i) => sum + i.totalPrice, 0)
      });
    }

    return sections;
  }, [groups, filteredInventoryStock, groupFilter]);

  // Keep selectedItemIds clean if items are deleted
  useEffect(() => {
    const validSet = new Set(items.map(i => i.id));
    setSelectedItemIds(prev => prev.filter(id => validSet.has(id)));
  }, [items]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount);
  };

  const handleDeleteItem = async (id: string) => {
    if (window.confirm('Bạn có chắc chắn muốn xóa mặt hàng này? Các giao dịch liên quan sẽ không bị xóa.')) {
      await apiDeleteInventoryItem(id);
    }
  };

  const handleQuickChangeItemGroup = async (item: InventoryItem, newGroupId: string) => {
    await apiUpdateInventoryItem({
      id: item.id,
      companyId: item.companyId,
      name: item.name,
      unit: item.unit,
      createdAt: item.createdAt,
      groupId: newGroupId || null
    });
  };

  const toggleSelectItem = (id: string) => {
    setSelectedItemIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const allFilteredSelected =
    filteredInventoryStock.length > 0 &&
    filteredInventoryStock.every(i => selectedItemIds.includes(i.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredInventoryStock.map(i => i.id));
      setSelectedItemIds(prev => prev.filter(id => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedItemIds, ...filteredInventoryStock.map(i => i.id)]);
      setSelectedItemIds(Array.from(merged));
    }
  };

  const handleBulkMoveSelected = async () => {
    if (selectedItemIds.length === 0) return;
    setIsMovingBulk(true);
    try {
      const targetId = bulkTargetGroupId === '__UNGROUPED__' || bulkTargetGroupId === '' ? null : bulkTargetGroupId;
      await apiMoveInventoryItemsToGroup(selectedItemIds, targetId);
      setSelectedItemIds([]);
    } catch (error) {
      console.error('Error moving items to group:', error);
      alert('Có lỗi xảy ra khi chuyển nhóm hàng hóa.');
    } finally {
      setIsMovingBulk(false);
    }
  };

  const ungroupedTotalCount = inventoryStock.filter(i => i.effectiveGroupId === null).length;

  let runningRowNumber = 0;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 animate-in fade-in duration-500">
      {/* Header & Main Actions */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Quản lý Kho</h1>
          <p className="text-sm text-gray-500 mt-1">
            Tổng hợp các mặt hàng trong kho ({inventoryStock.length} mặt hàng • {groups.length} nhóm)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button 
            onClick={() => setGroupModalTab('manage')}
            className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors text-sm font-medium shadow-sm"
          >
            <IconLayers className="w-4 h-4" /> Nhóm Hàng Hóa
            {groups.length > 0 && (
              <span className="bg-white/20 text-white text-xs px-1.5 py-0.5 rounded-full">
                {groups.length}
              </span>
            )}
          </button>
          <button 
            onClick={() => setGroupModalTab('transfer')}
            className="flex items-center gap-2 bg-teal-50 text-teal-700 border border-teal-200 px-3.5 py-2 rounded-lg hover:bg-teal-100 transition-colors text-sm font-medium"
            title="Chuyển đổi hàng hóa giữa các nhóm"
          >
            <IconArrowRightLeft className="w-4 h-4" /> Chuyển Nhóm
          </button>
          <button 
            onClick={() => setShowCheckHistoryModal(true)}
            className="flex items-center gap-2 bg-indigo-100 text-indigo-700 px-4 py-2 rounded-lg hover:bg-indigo-200 transition-colors text-sm font-medium"
          >
            <IconHistory className="w-4 h-4" /> Lịch sử kiểm kho
          </button>
          <button 
            onClick={() => setShowCheckModal(true)}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
          >
            <IconClipboardCheck className="w-4 h-4" /> Kiểm Kho
          </button>
          <button 
            onClick={() => setShowHistoryModal(true)}
            className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors text-sm font-medium"
          >
            <IconHistory className="w-4 h-4" /> Lịch sử
          </button>
          <button 
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
          >
            <IconPlus className="w-4 h-4" /> Nhập Hàng
          </button>
          <button 
            onClick={() => setShowExportModal(true)}
            className="flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors text-sm font-medium"
          >
            <IconPlus className="w-4 h-4" /> Xuất Hàng
          </button>
        </div>
      </div>

      {/* Search & Group Filter Toolbar */}
      <div className="bg-white p-3.5 rounded-xl shadow-sm border border-gray-100 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <IconSearch className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Tìm kiếm nhanh hàng hóa trong kho (tên hàng, nhóm, nhà cung cấp, ghi chú...)"
            className="w-full border border-gray-200 rounded-xl pl-10 pr-9 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
              title="Xóa tìm kiếm"
            >
              <IconX className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={groupFilter}
            onChange={e => setGroupFilter(e.target.value)}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 bg-white text-gray-700 font-medium min-w-[200px]"
          >
            <option value="ALL">Tất cả nhóm hàng ({inventoryStock.length})</option>
            {groups.map(g => {
              const cnt = inventoryStock.filter(i => i.effectiveGroupId === g.id).length;
              return (
                <option key={g.id} value={g.id}>
                  {g.name} ({cnt})
                </option>
              );
            })}
            <option value="UNGROUPED">Chưa phân nhóm ({ungroupedTotalCount})</option>
          </select>

          {(searchTerm || groupFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setGroupFilter('ALL');
              }}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium px-2 py-1 whitespace-nowrap"
            >
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Quick Bulk Group Transfer Bar (when checkboxes are selected) */}
      {selectedItemIds.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 text-sm font-medium text-emerald-900">
            <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">
              {selectedItemIds.length}
            </span>
            <span>mặt hàng đang chọn — chuyển sang nhóm:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              value={bulkTargetGroupId}
              onChange={e => setBulkTargetGroupId(e.target.value)}
              className="border border-emerald-300 rounded-lg px-3 py-2 text-sm bg-white text-gray-800 outline-none focus:border-emerald-600 flex-1 sm:min-w-[200px]"
            >
              <option value="">-- Chưa phân nhóm --</option>
              {groups.map(g => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isMovingBulk}
              onClick={handleBulkMoveSelected}
              className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              {isMovingBulk ? 'Đang chuyển...' : 'Áp dụng chuyển nhóm'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedItemIds([])}
              className="text-gray-600 hover:text-gray-800 px-3 py-2 rounded-lg text-sm hover:bg-emerald-100/60 transition-colors"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Inventory Table (Grouped & Sorted by Configured Groups) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-100">
              <tr>
                <th className="px-3 py-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    title="Chọn tất cả để chuyển nhóm nhanh"
                    className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                </th>
                <th className="px-3 py-3">STT</th>
                <th className="px-3 py-3">Ngày tháng</th>
                <th className="px-4 py-3">Tên mặt hàng</th>
                <th className="px-3 py-3">Nhóm hàng</th>
                <th className="px-3 py-3 text-center">Đơn vị</th>
                <th className="px-4 py-3 text-right">Số lượng</th>
                <th className="px-4 py-3 text-right">Đơn giá</th>
                <th className="px-4 py-3 text-right">Tổng tiền</th>
                <th className="px-4 py-3">Nhà cung cấp</th>
                <th className="px-4 py-3">Ghi chú</th>
                <th className="px-3 py-3 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {groupedSections.map(section => (
                <React.Fragment key={section.key}>
                  {/* Group Section Header */}
                  <tr
                    className={
                      section.groupId
                        ? 'bg-emerald-50/70 border-y border-emerald-100'
                        : 'bg-gray-100/70 border-y border-gray-200'
                    }
                  >
                    <td colSpan={12} className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <IconLayers
                            className={`w-4 h-4 ${
                              section.groupId ? 'text-emerald-600' : 'text-gray-500'
                            }`}
                          />
                          <span
                            className={`font-bold text-sm ${
                              section.groupId ? 'text-emerald-900' : 'text-gray-700'
                            }`}
                          >
                            {section.title}
                          </span>
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                              section.groupId
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-gray-200 text-gray-700'
                            }`}
                          >
                            {section.items.length} mặt hàng
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-gray-600">
                          Tổng giá trị nhóm:{' '}
                          <span className="text-gray-900 font-bold">
                            {formatCurrency(section.totalValue)} đ
                          </span>
                        </div>
                      </div>
                    </td>
                  </tr>

                  {/* Items inside Group */}
                  {section.items.map(item => {
                    runningRowNumber += 1;
                    const isChecked = selectedItemIds.includes(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-gray-50 transition-colors ${
                          isChecked ? 'bg-emerald-50/30' : ''
                        }`}
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectItem(item.id)}
                            className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-3 text-gray-500">{runningRowNumber}</td>
                        <td className="px-3 py-3 text-gray-600 whitespace-nowrap">
                          {item.latestDate ? new Date(item.latestDate).toLocaleDateString('vi-VN') : '-'}
                        </td>
                        <td
                          className="px-4 py-3 font-medium text-blue-600 cursor-pointer hover:underline"
                          onClick={() => setSelectedStockCardItem(item)}
                        >
                          {item.name}
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={item.effectiveGroupId || ''}
                            onChange={e => handleQuickChangeItemGroup(item, e.target.value)}
                            title="Đổi nhóm hàng hóa"
                            className={`text-xs font-medium rounded-lg px-2.5 py-1.5 border outline-none cursor-pointer transition-colors max-w-[170px] ${
                              item.effectiveGroupId
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:border-emerald-400'
                                : 'bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <option value="">Chưa phân nhóm</option>
                            {groups.map(g => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-3 text-center text-gray-600">{item.unit}</td>
                        <td className="px-4 py-3 text-right font-medium text-blue-600">{item.stock}</td>
                        <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(item.unitPrice)}</td>
                        <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(item.totalPrice)}</td>
                        <td className="px-4 py-3 text-gray-600">{item.supplierName}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{item.note}</td>
                        <td className="px-3 py-3 text-center">
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Xóa mặt hàng"
                          >
                            <IconTrash className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {section.items.length === 0 && (
                    <tr>
                      <td colSpan={12} className="px-4 py-6 text-center text-gray-400 text-sm italic">
                        Chưa có mặt hàng nào trong nhóm này
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}

              {filteredInventoryStock.length === 0 && groupedSections.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-gray-500">
                    {inventoryStock.length === 0
                      ? 'Chưa có mặt hàng nào trong kho'
                      : 'Không tìm thấy mặt hàng nào phù hợp với từ khóa tìm kiếm'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {groupModalTab && (
        <InventoryGroupModal
          initialTab={groupModalTab}
          onClose={() => setGroupModalTab(null)}
          currentUser={currentUser}
          groups={groups}
          inventoryStock={inventoryStock}
        />
      )}

      {showImportModal && (
        <ImportModal 
          onClose={() => setShowImportModal(false)}
          currentUser={currentUser}
          items={inventoryStock}
          groups={groups}
          partners={partners}
        />
      )}

      {showExportModal && (
        <ExportModal 
          onClose={() => setShowExportModal(false)}
          currentUser={currentUser}
          items={inventoryStock}
          customers={customers}
          inventoryStock={inventoryStock}
        />
      )}

      {showHistoryModal && (
        <HistoryModal 
          onClose={() => setShowHistoryModal(false)}
          transactions={transactions}
          items={items}
          partners={partners}
          customers={customers}
        />
      )}

      {showCheckModal && (
        <InventoryCheckModal 
          onClose={() => setShowCheckModal(false)}
          currentUser={currentUser}
          inventoryStock={inventoryStock}
          transactions={transactions}
        />
      )}

      {showCheckHistoryModal && (
        <CheckHistoryModal 
          onClose={() => setShowCheckHistoryModal(false)}
          checks={checks}
        />
      )}

      {selectedStockCardItem && (
        <StockCardModal 
          onClose={() => setSelectedStockCardItem(null)}
          item={selectedStockCardItem}
          groups={groups}
          transactions={transactions.filter(t => t.itemId === selectedStockCardItem.id)}
          partners={partners}
          customers={customers}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}

/* ============================================================================
 * MODAL QUẢN LÝ NHÓM HÀNG HÓA & CHUYỂN ĐỔI NHÓM HÀNG LOẠT
 * ============================================================================ */
function InventoryGroupModal({
  initialTab,
  onClose,
  currentUser,
  groups,
  inventoryStock
}: {
  initialTab: 'manage' | 'transfer';
  onClose: () => void;
  currentUser: User;
  groups: InventoryGroup[];
  inventoryStock: any[];
}) {
  const [activeTab, setActiveTab] = useState<'manage' | 'transfer'>(initialTab);

  // Tab 1: Manage Groups (Add, Edit, Reorder, Delete)
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState('');
  const [isSavingGroup, setIsSavingGroup] = useState(false);

  // Tab 2: Bulk Transfer Items Between Groups
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [transferSearch, setTransferSearch] = useState('');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [targetGroupId, setTargetGroupId] = useState<string>('');
  const [isTransferring, setIsTransferring] = useState(false);

  useEffect(() => {
    if (groups.length > 0 && targetGroupId === '') {
      setTargetGroupId(groups[0].id);
    }
  }, [groups]);

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;

    if (groups.some(g => g.name.toLowerCase() === trimmed.toLowerCase())) {
      alert('Tên nhóm hàng hóa này đã tồn tại!');
      return;
    }

    setIsSavingGroup(true);
    try {
      const nextOrder = groups.length > 0 ? Math.max(...groups.map(g => g.order ?? 0)) + 1 : 0;
      const newGroup: InventoryGroup = {
        id: `inv_grp_${Date.now()}`,
        companyId: currentUser.companyId,
        name: trimmed,
        order: nextOrder,
        createdAt: new Date().toISOString()
      };
      await apiAddInventoryGroup(newGroup);
      setNewGroupName('');
    } catch (error) {
      console.error('Error adding inventory group:', error);
      alert('Có lỗi xảy ra khi thêm nhóm hàng hóa.');
    } finally {
      setIsSavingGroup(false);
    }
  };

  const handleSaveEditGroup = async (group: InventoryGroup) => {
    const trimmed = editingGroupName.trim();
    if (!trimmed) return;
    if (groups.some(g => g.id !== group.id && g.name.toLowerCase() === trimmed.toLowerCase())) {
      alert('Tên nhóm hàng hóa này đã tồn tại!');
      return;
    }
    await apiUpdateInventoryGroup({ ...group, name: trimmed });
    setEditingGroupId(null);
    setEditingGroupName('');
  };

  const handleMoveGroupOrder = async (index: number, direction: 'up' | 'down') => {
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= groups.length) return;
    const reordered = [...groups];
    const temp = reordered[index];
    reordered[index] = reordered[swapIndex];
    reordered[swapIndex] = temp;
    await apiReorderInventoryGroups(reordered);
  };

  const handleDeleteGroup = async (group: InventoryGroup) => {
    const affectedIds = inventoryStock
      .filter(i => i.effectiveGroupId === group.id)
      .map(i => i.id);

    const confirmMsg =
      affectedIds.length > 0
        ? `Bạn có chắc chắn muốn xóa nhóm "${group.name}"?\n${affectedIds.length} mặt hàng trong nhóm này sẽ được chuyển về "Chưa phân nhóm" (không bị xóa hàng hóa).`
        : `Bạn có chắc chắn muốn xóa nhóm "${group.name}"?`;

    if (!window.confirm(confirmMsg)) return;
    await apiDeleteInventoryGroup(group.id, affectedIds);
  };

  const filteredTransferItems = useMemo(() => {
    return inventoryStock.filter(item => {
      if (sourceFilter === 'UNGROUPED' && item.effectiveGroupId !== null) return false;
      if (sourceFilter !== 'ALL' && sourceFilter !== 'UNGROUPED' && item.effectiveGroupId !== sourceFilter) {
        return false;
      }
      return (
        matchesSearch(item.name, transferSearch) ||
        matchesSearch(item.groupName, transferSearch) ||
        matchesSearch(item.unit, transferSearch)
      );
    });
  }, [inventoryStock, sourceFilter, transferSearch]);

  const allTransferFilteredChecked =
    filteredTransferItems.length > 0 &&
    filteredTransferItems.every(i => checkedIds.includes(i.id));

  const toggleAllTransferFiltered = () => {
    if (allTransferFilteredChecked) {
      const removeSet = new Set(filteredTransferItems.map(i => i.id));
      setCheckedIds(prev => prev.filter(id => !removeSet.has(id)));
    } else {
      const merged = new Set([...checkedIds, ...filteredTransferItems.map(i => i.id)]);
      setCheckedIds(Array.from(merged));
    }
  };

  const toggleTransferItem = (id: string) => {
    setCheckedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleConfirmTransfer = async () => {
    if (checkedIds.length === 0) {
      alert('Vui lòng chọn ít nhất 1 hàng hóa cần chuyển nhóm.');
      return;
    }
    setIsTransferring(true);
    try {
      const destGroupId = targetGroupId === '__UNGROUPED__' || targetGroupId === '' ? null : targetGroupId;
      await apiMoveInventoryItemsToGroup(checkedIds, destGroupId);
      setCheckedIds([]);
    } catch (error) {
      console.error('Error transferring items:', error);
      alert('Có lỗi xảy ra khi chuyển đổi nhóm hàng hóa.');
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-emerald-50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-600 text-white rounded-xl">
              <IconLayers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-emerald-950">Nhóm Hàng Hóa</h3>
              <p className="text-xs text-emerald-700">
                Quản lý danh mục nhóm, thứ tự sắp xếp kho và chuyển đổi nhóm hàng hóa
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-emerald-600 hover:text-emerald-800 p-2 hover:bg-emerald-100 rounded-full transition-all"
          >
            <IconX className="w-6 h-6" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex border-b border-gray-200 bg-gray-50 px-4 pt-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`px-4 py-2.5 text-sm font-semibold rounded-t-xl border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'manage'
                ? 'border-emerald-600 text-emerald-700 bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <IconLayers className="w-4 h-4" /> Danh sách nhóm ({groups.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('transfer')}
            className={`px-4 py-2.5 text-sm font-semibold rounded-t-xl border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'transfer'
                ? 'border-emerald-600 text-emerald-700 bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <IconArrowRightLeft className="w-4 h-4" /> Chuyển đổi nhóm hàng hóa
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'manage' ? (
            <>
              {/* Add Group Form */}
              <form onSubmit={handleAddGroup} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                  placeholder="Nhập tên nhóm hàng hóa mới (VD: Phụ kiện, Ván gỗ, Thiết bị bếp...)"
                  className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <button
                  type="submit"
                  disabled={isSavingGroup || !newGroupName.trim()}
                  className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 shrink-0"
                >
                  <IconPlus className="w-4 h-4" /> Thêm nhóm
                </button>
              </form>

              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-xs text-blue-800">
                <strong>Mẹo sắp xếp:</strong> Bảng Quản lý Kho sẽ tự động sắp xếp các mặt hàng theo đúng thứ tự các nhóm dưới đây. Dùng nút mũi tên lên/xuống để thay đổi thứ tự ưu tiên hiển thị.
              </div>

              {/* Group List */}
              <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100">
                {groups.map((group, idx) => {
                  const count = inventoryStock.filter(i => i.effectiveGroupId === group.id).length;
                  const isEditing = editingGroupId === group.id;

                  return (
                    <div
                      key={group.id}
                      className="p-3.5 bg-white hover:bg-gray-50 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>

                        {isEditing ? (
                          <div className="flex items-center gap-2 flex-1">
                            <input
                              autoFocus
                              type="text"
                              value={editingGroupName}
                              onChange={e => setEditingGroupName(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveEditGroup(group);
                                } else if (e.key === 'Escape') {
                                  setEditingGroupId(null);
                                }
                              }}
                              className="flex-1 border border-emerald-400 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-emerald-100"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEditGroup(group)}
                              className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-emerald-700 flex items-center gap-1"
                            >
                              <IconCheck className="w-3.5 h-3.5" /> Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingGroupId(null)}
                              className="bg-gray-100 text-gray-600 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-gray-200"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-semibold text-gray-900 truncate">{group.name}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 shrink-0">
                              {count} mặt hàng
                            </span>
                          </div>
                        )}
                      </div>

                      {!isEditing && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveGroupOrder(idx, 'up')}
                            title="Đưa nhóm lên trên"
                            className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <IconArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === groups.length - 1}
                            onClick={() => handleMoveGroupOrder(idx, 'down')}
                            title="Đưa nhóm xuống dưới"
                            className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <IconArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGroupId(group.id);
                              setEditingGroupName(group.name);
                            }}
                            title="Đổi tên nhóm"
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <IconEdit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGroup(group)}
                            title="Xóa nhóm"
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <IconTrash className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {groups.length === 0 && (
                  <div className="p-8 text-center text-gray-500 text-sm">
                    Chưa có nhóm hàng hóa nào. Hãy nhập tên nhóm ở ô bên trên và bấm <strong>Thêm nhóm</strong>.
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Tab 2: Bulk Transfer Items Between Groups */
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Lọc theo nhóm hiện tại
                  </label>
                  <select
                    value={sourceFilter}
                    onChange={e => setSourceFilter(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="ALL">Tất cả mặt hàng ({inventoryStock.length})</option>
                    <option value="UNGROUPED">
                      Chưa phân nhóm ({inventoryStock.filter(i => i.effectiveGroupId === null).length})
                    </option>
                    {groups.map(g => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({inventoryStock.filter(i => i.effectiveGroupId === g.id).length})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Tìm nhanh hàng hóa cần chuyển
                  </label>
                  <div className="relative">
                    <IconSearch className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={transferSearch}
                      onChange={e => setTransferSearch(e.target.value)}
                      placeholder="Gõ tên mặt hàng (VD: Bếp từ, Ray, Lề...)"
                      className="w-full border border-gray-300 rounded-xl pl-9 pr-8 py-2 text-sm outline-none focus:border-emerald-500"
                    />
                    {transferSearch && (
                      <button
                        type="button"
                        onClick={() => setTransferSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        <IconX className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-200 flex items-center justify-between">
                  <label className="flex items-center gap-2.5 text-sm font-medium text-gray-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allTransferFilteredChecked}
                      onChange={toggleAllTransferFiltered}
                      className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Chọn tất cả danh sách đang lọc ({filteredTransferItems.length})</span>
                  </label>
                  {checkedIds.length > 0 && (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
                      Đã chọn {checkedIds.length} mặt hàng
                    </span>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-gray-100">
                  {filteredTransferItems.map(item => {
                    const checked = checkedIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-gray-50 transition-colors ${
                          checked ? 'bg-emerald-50/50' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleTransferItem(item.id)}
                            className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-gray-900 truncate">{item.name}</div>
                            <div className="text-xs text-gray-400">
                              Đơn vị: {item.unit} • Tồn: {item.stock}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ${
                            item.effectiveGroupId
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {item.groupName}
                        </span>
                      </label>
                    );
                  })}

                  {filteredTransferItems.length === 0 && (
                    <div className="p-8 text-center text-gray-400 text-sm">
                      Không có mặt hàng nào khớp bộ lọc.
                    </div>
                  )}
                </div>
              </div>

              {/* Target Group Action Footer */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="text-sm font-medium text-emerald-950">
                  Chuyển <strong>{checkedIds.length}</strong> hàng hóa đã chọn sang nhóm:
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <select
                    value={targetGroupId}
                    onChange={e => setTargetGroupId(e.target.value)}
                    className="border border-emerald-300 rounded-xl px-3.5 py-2 text-sm bg-white text-gray-900 font-medium outline-none focus:border-emerald-600 min-w-[200px]"
                  >
                    {groups.map(g => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                    <option value="__UNGROUPED__">-- Chưa phân nhóm --</option>
                  </select>
                  <button
                    type="button"
                    disabled={isTransferring || checkedIds.length === 0}
                    onClick={handleConfirmTransfer}
                    className="bg-emerald-600 text-white px-5 py-2 rounded-xl text-sm font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {isTransferring ? 'Đang chuyển...' : 'Xác nhận chuyển nhóm'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * MODAL THẺ KHO CHI TIẾT
 * ============================================================================ */
function StockCardModal({ onClose, item, groups, transactions, partners, customers, currentUser }: any) {
  const [editingTx, setEditingTx] = useState<InventoryTransaction | null>(null);

  const sortedTxs = [...transactions].sort(
    (a, b) =>
      new Date(b.date).getTime() - new Date(a.date).getTime() ||
      new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  const groupName = groups?.find((g: InventoryGroup) => g.id === item.groupId)?.name || 'Chưa phân nhóm';

  const handleDeleteTx = async (tx: InventoryTransaction) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bản ghi này? Các công nợ liên quan cũng sẽ bị xóa.')) return;

    try {
      if (tx.linkedTransactionId) {
        if (tx.type === 'IMPORT') {
          await apiDeletePartnerTransaction(tx.linkedTransactionId);
        } else {
          await apiDeletePartnerTransaction(tx.linkedTransactionId);
          await apiDeleteCustomerTransaction(tx.linkedTransactionId).catch(() => {});
        }
      }
      await apiDeleteInventoryTransaction(tx.id);
    } catch (error) {
      console.error("Error deleting transaction:", error);
      alert("Có lỗi xảy ra khi xóa bản ghi");
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-5xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <div>
            <h3 className="font-bold text-lg text-gray-900">Thẻ Kho: {item.name}</h3>
            <p className="text-sm text-gray-500">
              Đơn vị: {item.unit} • Nhóm: <span className="font-medium text-emerald-700">{groupName}</span>
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-200 rounded-full transition-all">
            <IconX className="w-6 h-6" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3">Ngày tháng</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3 text-right">Số lượng</th>
                  <th className="px-4 py-3 text-right">Đơn giá</th>
                  <th className="px-4 py-3 text-right">Thành tiền</th>
                  <th className="px-4 py-3">Đối tác / Công trình</th>
                  <th className="px-4 py-3">Người thực hiện</th>
                  <th className="px-4 py-3">Ghi chú</th>
                  <th className="px-4 py-3 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedTxs.map((tx) => {
                  const partner = partners.find((p: any) => p.id === tx.partnerId);
                  const customer = customers.find((c: any) => c.id === tx.customerId);
                  return (
                    <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-600">{new Date(tx.date).toLocaleDateString('vi-VN')}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${tx.type === 'IMPORT' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                          {tx.type === 'IMPORT' ? 'Nhập' : 'Xuất'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">{tx.quantity}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(tx.unitPrice)}</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(tx.totalPrice)}</td>
                      <td className="px-4 py-3 text-gray-600">{partner?.name || customer?.name || '-'}</td>
                      <td className="px-4 py-3 text-gray-600">{tx.executor || '-'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{tx.note}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex justify-center gap-2">
                          <button onClick={() => setEditingTx(tx)} className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors">
                            <IconEdit className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDeleteTx(tx)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                            <IconTrash className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {sortedTxs.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                      Chưa có giao dịch nào cho mặt hàng này
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {editingTx && (
        <EditTransactionModal 
          onClose={() => setEditingTx(null)}
          transaction={editingTx}
          currentUser={currentUser}
          itemName={item.name}
        />
      )}
    </div>
  );
}

function EditTransactionModal({ onClose, transaction, currentUser, itemName }: any) {
  const [date, setDate] = useState(transaction.date);
  const [quantity, setQuantity] = useState(transaction.quantity.toString());
  const [unitPrice, setUnitPrice] = useState(transaction.unitPrice.toString());
  const [note, setNote] = useState(transaction.note);
  const [executor, setExecutor] = useState(transaction.executor || currentUser.name);

  const totalPrice = (Number(quantity) || 0) * (Number(unitPrice) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (transaction.linkedTransactionId) {
        if (transaction.type === 'IMPORT') {
          await apiAddPartnerTransaction({
            id: transaction.linkedTransactionId,
            companyId: currentUser.companyId,
            partnerId: transaction.partnerId,
            productId: 'INVENTORY_IMPORT',
            date,
            quantity: Number(quantity),
            purchaseAmount: totalPrice,
            paidAmount: 0,
            content: `Nhập kho: ${itemName} (Sửa đổi)`,
            executor: executor,
            note,
            createdAt: transaction.createdAt,
            createdBy: transaction.createdBy
          });
        } else {
          await apiAddPartnerTransaction({
            id: transaction.linkedTransactionId,
            companyId: currentUser.companyId,
            partnerId: '',
            productId: 'INVENTORY_EXPORT',
            customerId: transaction.customerId,
            date,
            quantity: Number(quantity),
            purchaseAmount: totalPrice,
            paidAmount: 0,
            content: `Xuất kho: ${itemName} (Sửa đổi)`,
            executor: executor,
            note,
            createdAt: transaction.createdAt,
            createdBy: transaction.createdBy
          });
          await apiDeleteCustomerTransaction(transaction.linkedTransactionId).catch(() => {});
        }
      }

      await apiUpdateInventoryTransaction({
        ...transaction,
        date,
        quantity: Number(quantity),
        unitPrice: Number(unitPrice),
        totalPrice,
        note,
        executor: executor
      });

      onClose();
    } catch (error) {
      console.error("Error updating transaction:", error);
      alert("Có lỗi xảy ra khi cập nhật bản ghi");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[60] p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
          <h3 className="font-bold text-gray-900 text-lg">Sửa Giao Dịch</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-200 rounded-full transition-all">
            <IconX className="w-6 h-6" />
          </button>
        </div>
        <div className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ngày tháng</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500" required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Số lượng</label>
                <input type="number" min="0" step="0.01" value={quantity} onChange={e => setQuantity(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500" required />
              </div>
              <CurrencyInput label="Đơn giá" value={unitPrice} onChange={setUnitPrice} required={true} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tổng tiền</label>
              <div className="w-full border border-gray-300 rounded-xl px-4 py-2.5 bg-gray-100 text-gray-900 font-bold">
                {new Intl.NumberFormat('vi-VN').format(totalPrice)}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Người thực hiện</label>
              <input type="text" value={executor} onChange={e => setExecutor(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú</label>
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500"></textarea>
            </div>
            <button type="submit" className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-colors mt-2">
              Lưu Thay Đổi
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * MODAL NHẬP HÀNG (HỖ TRỢ NHẬP NHIỀU HÀNG HÓA CÙNG LÚC + CHỌN NHÓM KHI TẠO MỚI)
 * ============================================================================ */
function ImportModal({ onClose, currentUser, items, groups, partners }: any) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [partnerId, setPartnerId] = useState('');
  const [note, setNote] = useState('');
  const [executor, setExecutor] = useState(currentUser.name);
  const [isPaidDirectly, setIsPaidDirectly] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [importRows, setImportRows] = useState([
    { id: `row_${Date.now()}`, itemId: '', quantity: '', unitPrice: '' }
  ]);

  // Inline "Thêm hàng hóa mới" state (supports targeting a specific row)
  const [addingForRowId, setAddingForRowId] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('');
  const [newItemGroupId, setNewItemGroupId] = useState<string>('');
  const [isAddingItem, setIsAddingItem] = useState(false);

  // Merge newly created items locally right away in case snapshot takes a tick
  const [localCreatedItems, setLocalCreatedItems] = useState<any[]>([]);
  const combinedItems = useMemo(() => {
    const existingIds = new Set(items.map((i: any) => i.id));
    const extras = localCreatedItems.filter(li => !existingIds.has(li.id));
    return [...items, ...extras];
  }, [items, localCreatedItems]);

  const itemSelectOptions: SelectOption[] = useMemo(() => {
    return combinedItems.map((i: any) => {
      const grpName =
        i.groupName ||
        groups.find((g: InventoryGroup) => g.id === i.groupId)?.name ||
        'Chưa phân nhóm';
      return {
        id: i.id,
        name: i.name,
        subLabel: `ĐVT: ${i.unit} • Nhóm: ${grpName}`
      };
    });
  }, [combinedItems, groups]);

  const addImportRow = () => {
    setImportRows(prev => [
      ...prev,
      { id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, itemId: '', quantity: '', unitPrice: '' }
    ]);
  };

  const removeImportRow = (rowId: string) => {
    setImportRows(prev => prev.filter(r => r.id !== rowId));
    if (addingForRowId === rowId) {
      setAddingForRowId(null);
    }
  };

  const updateImportRow = (rowId: string, field: 'itemId' | 'quantity' | 'unitPrice', value: string) => {
    setImportRows(prev =>
      prev.map(row => {
        if (row.id !== rowId) return row;
        const updated = { ...row, [field]: value };
        if (field === 'itemId') {
          const found = combinedItems.find((i: any) => i.id === value);
          if (found && !row.unitPrice && found.unitPrice > 0) {
            updated.unitPrice = found.unitPrice.toString();
          }
        }
        return updated;
      })
    );
  };

  const openAddNewItemPanel = (targetRowId: string) => {
    if (addingForRowId === targetRowId) {
      setAddingForRowId(null);
      return;
    }
    setAddingForRowId(targetRowId);
    setNewItemName('');
    setNewItemUnit('');
    setNewItemGroupId(groups.length > 0 ? groups[0].id : '');
  };

  const handleSaveNewItem = async () => {
    if (!newItemName.trim() || !newItemUnit.trim()) {
      alert('Vui lòng nhập đầy đủ Tên hàng hóa và Đơn vị tính.');
      return;
    }
    setIsAddingItem(true);
    try {
      const chosenGroup = groups.find((g: InventoryGroup) => g.id === newItemGroupId);
      const newItem: InventoryItem = {
        id: Date.now().toString(),
        companyId: currentUser.companyId,
        name: newItemName.trim(),
        unit: newItemUnit.trim(),
        groupId: newItemGroupId || null,
        createdAt: new Date().toISOString()
      };
      await apiAddInventoryItem(newItem);

      setLocalCreatedItems(prev => [
        ...prev,
        {
          ...newItem,
          groupName: chosenGroup ? chosenGroup.name : 'Chưa phân nhóm',
          stock: 0,
          unitPrice: 0
        }
      ]);

      if (addingForRowId && addingForRowId !== '__HEADER__') {
        updateImportRow(addingForRowId, 'itemId', newItem.id);
      } else {
        const emptyRow = importRows.find(r => !r.itemId);
        if (emptyRow) {
          updateImportRow(emptyRow.id, 'itemId', newItem.id);
        } else {
          setImportRows(prev => [
            ...prev,
            { id: `row_${Date.now()}`, itemId: newItem.id, quantity: '', unitPrice: '' }
          ]);
        }
      }

      setAddingForRowId(null);
      setNewItemName('');
      setNewItemUnit('');
    } catch (error) {
      console.error('Error creating new item:', error);
      alert('Có lỗi xảy ra khi thêm hàng hóa mới.');
    } finally {
      setIsAddingItem(false);
    }
  };

  const calculateRowTotal = (row: { quantity: string; unitPrice: string }) => {
    return (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0);
  };

  const calculateGrandTotal = () => {
    return importRows.reduce((sum, row) => sum + calculateRowTotal(row), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerId) {
      alert('Vui lòng chọn đối tác (nhà cung cấp).');
      return;
    }

    const validRows = importRows.filter(r => r.itemId && Number(r.quantity) > 0);
    if (validRows.length === 0) {
      alert('Vui lòng chọn ít nhất 1 mặt hàng và nhập số lượng lớn hơn 0.');
      return;
    }

    const incompleteRow = importRows.find(
      r => (r.itemId && !(Number(r.quantity) > 0)) || (!r.itemId && (r.quantity || r.unitPrice))
    );
    if (incompleteRow) {
      alert('Có dòng hàng hóa chưa chọn tên mặt hàng hoặc chưa nhập số lượng hợp lệ. Vui lòng kiểm tra lại hoặc xóa dòng trống.');
      return;
    }

    setIsSubmitting(true);
    try {
      const baseTime = Date.now();
      const createdAtIso = new Date().toISOString();

      await Promise.all(
        validRows.map(async (row, idx) => {
          const selectedItem = combinedItems.find((i: any) => i.id === row.itemId);
          const itemName = selectedItem ? selectedItem.name : 'Hàng hóa';
          const qty = Number(row.quantity);
          const uPrice = Number(row.unitPrice) || 0;
          const rowTotal = qty * uPrice;

          const partnerTxId = `${baseTime}_${idx}_p`;
          const inventoryTxId = `${baseTime}_${idx}_i`;

          await apiAddPartnerTransaction({
            id: partnerTxId,
            companyId: currentUser.companyId,
            partnerId,
            productId: 'INVENTORY_IMPORT',
            date,
            quantity: qty,
            purchaseAmount: rowTotal,
            paidAmount: isPaidDirectly ? rowTotal : 0,
            content: `Nhập kho: ${itemName}`,
            executor: executor || currentUser.name,
            note,
            createdAt: createdAtIso,
            createdBy: currentUser.id
          });

          await apiAddInventoryTransaction({
            id: inventoryTxId,
            companyId: currentUser.companyId,
            type: 'IMPORT',
            date,
            itemId: row.itemId,
            quantity: qty,
            unitPrice: uPrice,
            totalPrice: rowTotal,
            partnerId,
            note,
            executor: executor || currentUser.name,
            createdAt: createdAtIso,
            createdBy: currentUser.id,
            linkedTransactionId: partnerTxId
          });
        })
      );

      onClose();
    } catch (error) {
      console.error('Error importing items:', error);
      alert('Có lỗi xảy ra khi lưu phiếu nhập hàng.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-blue-50/70 shrink-0">
          <div>
            <h3 className="font-bold text-lg text-gray-900">Nhập Hàng Vào Kho</h3>
            <p className="text-xs text-gray-500">Hỗ trợ nhập nhiều mặt hàng cùng lúc</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-200 rounded-full transition-all"
          >
            <IconX className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <form id="import-form" onSubmit={handleSubmit} className="space-y-5">
            {/* Common Info: Date & Partner */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Ngày tháng</label>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-3.5 py-2 outline-none focus:border-blue-500 min-h-[42px] text-sm"
                  required
                />
              </div>

              <div className="md:col-span-8">
                <label className="block text-sm font-medium text-gray-700 mb-1">Đối tác (Nhà cung cấp)</label>
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                  <div className="flex-1">
                    <SearchableSelect
                      options={partners}
                      value={partnerId}
                      onChange={setPartnerId}
                      placeholder="-- Chọn đối tác --"
                    />
                  </div>
                  {partnerId && (
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer select-none bg-blue-50 border border-blue-100 px-3 py-2 rounded-xl shrink-0">
                      <input
                        type="checkbox"
                        checked={isPaidDirectly}
                        onChange={e => setIsPaidDirectly(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                      />
                      Đã thanh toán
                    </label>
                  )}
                </div>
              </div>
            </div>

            {/* Multi-Item List Section */}
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <h4 className="font-semibold text-gray-900 text-sm">
                  Danh sách mặt hàng nhập ({importRows.length})
                </h4>
                <button
                  type="button"
                  onClick={() => openAddNewItemPanel('__HEADER__')}
                  className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition-colors"
                >
                  <IconPlus className="w-3.5 h-3.5" /> Tạo hàng hóa mới trong kho
                </button>
              </div>

              {/* Header-triggered New Item Panel */}
              {addingForRowId === '__HEADER__' && (
                <NewInventoryItemInlineBox
                  newItemName={newItemName}
                  setNewItemName={setNewItemName}
                  newItemUnit={newItemUnit}
                  setNewItemUnit={setNewItemUnit}
                  newItemGroupId={newItemGroupId}
                  setNewItemGroupId={setNewItemGroupId}
                  groups={groups}
                  isAddingItem={isAddingItem}
                  onSave={handleSaveNewItem}
                  onCancel={() => setAddingForRowId(null)}
                />
              )}

              <div className="space-y-3">
                {importRows.map((row, idx) => {
                  const selectedItem = combinedItems.find((i: any) => i.id === row.itemId);
                  return (
                    <div
                      key={row.id}
                      className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm relative space-y-3"
                    >
                      {importRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeImportRow(row.id)}
                          title="Xóa dòng này"
                          className="absolute -top-2.5 -right-2.5 bg-red-100 text-red-600 rounded-full p-1 border border-red-200 hover:bg-red-200 transition-colors shadow-sm"
                        >
                          <IconTrash className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                        {/* Item Select + '+' button */}
                        <div className="md:col-span-5">
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-medium text-gray-500">
                              Mặt hàng #{idx + 1}
                            </label>
                            {selectedItem && (
                              <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                ĐVT: {selectedItem.unit} • Tồn: {selectedItem.stock ?? 0}
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1.5">
                            <div className="flex-1 min-w-0">
                              <SearchableSelect
                                options={itemSelectOptions}
                                value={row.itemId}
                                onChange={val => updateImportRow(row.id, 'itemId', val)}
                                placeholder="-- Chọn hàng hóa --"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => openAddNewItemPanel(row.id)}
                              title="Thêm hàng hóa mới vào kho"
                              className={`px-3 rounded-xl border transition-colors shrink-0 flex items-center justify-center ${
                                addingForRowId === row.id
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-blue-50 text-blue-600 border-blue-100 hover:bg-blue-100'
                              }`}
                            >
                              <IconPlus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Quantity */}
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1">
                            Số lượng
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0"
                            value={row.quantity}
                            onChange={e => updateImportRow(row.id, 'quantity', e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-blue-500 text-sm min-h-[42px]"
                            required
                          />
                        </div>

                        {/* Unit Price */}
                        <div className="md:col-span-3">
                          <CurrencyInput
                            compact={true}
                            label="Giá tiền (1 đơn vị)"
                            value={row.unitPrice}
                            onChange={(val: string) => updateImportRow(row.id, 'unitPrice', val)}
                            required={true}
                          />
                        </div>

                        {/* Row Total */}
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1">
                            Thành tiền
                          </label>
                          <div className="w-full border border-gray-100 rounded-lg px-2.5 py-2 bg-gray-50 text-gray-900 font-semibold text-sm text-right min-h-[42px] flex items-center justify-end overflow-hidden">
                            {new Intl.NumberFormat('vi-VN').format(calculateRowTotal(row))}
                          </div>
                        </div>
                      </div>

                      {/* Row-triggered New Item Panel */}
                      {addingForRowId === row.id && (
                        <NewInventoryItemInlineBox
                          newItemName={newItemName}
                          setNewItemName={setNewItemName}
                          newItemUnit={newItemUnit}
                          setNewItemUnit={setNewItemUnit}
                          newItemGroupId={newItemGroupId}
                          setNewItemGroupId={setNewItemGroupId}
                          groups={groups}
                          isAddingItem={isAddingItem}
                          onSave={handleSaveNewItem}
                          onCancel={() => setAddingForRowId(null)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addImportRow}
                className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200/70 px-4 py-2 rounded-xl transition-colors"
              >
                <IconPlus className="w-4 h-4" /> Thêm mặt hàng khác
              </button>
            </div>

            {/* Footer Inputs: Executor, Note & Grand Total */}
            <div className="flex flex-col md:flex-row justify-between items-stretch md:items-end border-t border-gray-100 pt-4 gap-4">
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Người thực hiện</label>
                  <input
                    type="text"
                    value={executor}
                    onChange={e => setExecutor(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú</label>
                  <input
                    type="text"
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    placeholder="Ghi chú phiếu nhập..."
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 text-sm"
                  />
                </div>
              </div>

              <div className="text-right shrink-0 bg-blue-50/60 px-4 py-2.5 rounded-xl border border-blue-100">
                <label className="block text-xs font-medium text-gray-600 mb-0.5">Tổng tiền nhập</label>
                <div className="text-2xl font-bold text-blue-600">
                  {new Intl.NumberFormat('vi-VN').format(calculateGrandTotal())} đ
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Submit Bar */}
        <div className="p-4 border-t border-gray-100 shrink-0 bg-white">
          <button
            type="submit"
            form="import-form"
            disabled={isSubmitting}
            className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {isSubmitting
              ? 'Đang lưu phiếu nhập...'
              : `Lưu Nhập Hàng (${importRows.filter(r => r.itemId).length || importRows.length} mặt hàng)`}
          </button>
        </div>
      </div>
    </div>
  );
}

/* Hộp tạo nhanh Hàng hóa mới kèm ô chọn Nhóm hàng hóa */
function NewInventoryItemInlineBox({
  newItemName,
  setNewItemName,
  newItemUnit,
  setNewItemUnit,
  newItemGroupId,
  setNewItemGroupId,
  groups,
  isAddingItem,
  onSave,
  onCancel
}: {
  newItemName: string;
  setNewItemName: (v: string) => void;
  newItemUnit: string;
  setNewItemUnit: (v: string) => void;
  newItemGroupId: string;
  setNewItemGroupId: (v: string) => void;
  groups: InventoryGroup[];
  isAddingItem: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-200 space-y-3 animate-in fade-in duration-150">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-blue-900 uppercase tracking-wide">
          Thêm hàng hóa mới vào kho
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="text-gray-400 hover:text-gray-600 p-0.5"
        >
          <IconX className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Tên hàng hóa mới *</label>
          <input
            type="text"
            placeholder="Tên hàng hóa mới..."
            value={newItemName}
            onChange={e => setNewItemName(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Đơn vị tính *</label>
          <input
            type="text"
            placeholder="Đơn vị (VD: Cái, Bộ, Tấm...)"
            value={newItemUnit}
            onChange={e => setNewItemUnit(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Nhóm hàng hóa</label>
          <select
            value={newItemGroupId}
            onChange={e => setNewItemGroupId(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:border-blue-500"
          >
            <option value="">-- Chưa phân nhóm --</option>
            {groups.map(g => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-200/70 transition-colors"
        >
          Hủy
        </button>
        <button
          type="button"
          disabled={isAddingItem}
          onClick={onSave}
          className="bg-blue-600 text-white px-4 py-1.5 rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
        >
          {isAddingItem ? 'Đang lưu...' : 'Lưu hàng hóa'}
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * MODAL XUẤT HÀNG
 * ============================================================================ */
function ExportModal({ onClose, currentUser, items, customers, inventoryStock }: any) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [customerId, setCustomerId] = useState('');
  const [note, setNote] = useState('');
  const [executor, setExecutor] = useState(currentUser.name);

  const [exportItems, setExportItems] = useState([
    { id: Date.now().toString(), itemId: '', quantity: '', unitPrice: '' }
  ]);

  const itemSelectOptions: SelectOption[] = useMemo(() => {
    return items.map((i: any) => ({
      id: i.id,
      name: i.name,
      subLabel: `Tồn: ${i.stock ?? 0} ${i.unit} • Nhóm: ${i.groupName || 'Chưa phân nhóm'}`
    }));
  }, [items]);

  const addExportItemRow = () => {
    setExportItems([...exportItems, { id: Date.now().toString(), itemId: '', quantity: '', unitPrice: '' }]);
  };

  const removeExportItemRow = (id: string) => {
    setExportItems(exportItems.filter(item => item.id !== id));
  };

  const updateExportItem = (id: string, field: string, value: string) => {
    setExportItems(exportItems.map((item: any) => {
      if (item.id === id) {
        const newItem = { ...item, [field]: value };
        if (field === 'itemId') {
          const selectedStockItem = inventoryStock.find((i: any) => i.id === value);
          if (selectedStockItem && !newItem.unitPrice) {
            newItem.unitPrice = selectedStockItem.unitPrice.toString();
          }
        }
        return newItem;
      }
      return item;
    }));
  };

  const calculateTotalForRow = (item: any) => {
    return (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  };

  const calculateTotalAll = () => {
    return exportItems.reduce((acc: number, item: any) => acc + calculateTotalForRow(item), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      alert("Vui lòng chọn công trình");
      return;
    }

    const validItems = exportItems.filter((item: any) => item.itemId && item.quantity);
    if (validItems.length === 0) {
      alert("Vui lòng nhập ít nhất 1 mặt hàng cần xuất");
      return;
    }

    for (const item of validItems) {
      const selectedStockItem = inventoryStock.find((i: any) => i.id === item.itemId);
      const maxQuantity = selectedStockItem ? selectedStockItem.stock : 0;
      const exportQty = Number(item.quantity);
      if (exportQty > maxQuantity) {
        const selectedItem = items.find((i: any) => i.id === item.itemId);
        alert(`Số lượng xuất (${exportQty}) của mặt hàng ${selectedItem?.name} không được lớn hơn số lượng tồn kho (${maxQuantity})`);
        return;
      }
    }
    
    const customerTxId = Date.now().toString();
    const itemNames = validItems.map((vi: any) => items.find((i: any) => i.id === vi.itemId)?.name).filter(Boolean);
    const content = `Xuất kho: ${itemNames.join(', ')}`;
    const totalAmount = calculateTotalAll();
    const totalQuantity = validItems.reduce((sum: number, item: any) => sum + (Number(item.quantity) || 0), 0);

    await apiAddPartnerTransaction({
      id: customerTxId,
      companyId: currentUser.companyId,
      partnerId: '',
      productId: 'INVENTORY_EXPORT',
      customerId,
      date,
      quantity: totalQuantity,
      purchaseAmount: totalAmount,
      paidAmount: 0,
      content: content,
      executor: executor,
      note,
      createdAt: new Date().toISOString(),
      createdBy: currentUser.id
    });

    let idx = 1;
    for (const item of validItems) {
      const inventoryTxId = (Date.now() + idx).toString();
      idx++;
      await apiAddInventoryTransaction({
        id: inventoryTxId,
        companyId: currentUser.companyId,
        type: 'EXPORT',
        date,
        itemId: item.itemId,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        totalPrice: calculateTotalForRow(item),
        customerId,
        note,
        executor: executor,
        createdAt: new Date().toISOString(),
        createdBy: currentUser.id,
        linkedTransactionId: customerTxId
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <h3 className="font-bold text-lg text-gray-900">Xuất Hàng</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-200 rounded-full transition-all">
            <IconX className="w-6 h-6" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <form id="export-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ngày tháng</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full border border-gray-300 rounded-xl px-3.5 py-2 outline-none focus:border-blue-500 min-h-[42px] text-sm" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Công Trình</label>
                <SearchableSelect 
                  options={customers}
                  value={customerId}
                  onChange={setCustomerId}
                  placeholder="-- Chọn công trình --"
                />
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="font-medium text-gray-900">Danh sách mặt hàng xuất</h4>
              </div>
              
              <div className="space-y-3">
                {exportItems.map((item) => {
                  const selectedStockItem = inventoryStock.find((i: any) => i.id === item.itemId);
                  const maxQuantity = selectedStockItem ? selectedStockItem.stock : 0;
                  
                  return (
                    <div key={item.id} className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm relative">
                      {exportItems.length > 1 && (
                        <button 
                          type="button"
                          onClick={() => removeExportItemRow(item.id)}
                          className="absolute -top-2 -right-2 bg-red-100 text-red-600 rounded-full p-1 border border-red-200 hover:bg-red-200 transition-colors"
                        >
                          <IconTrash className="w-4 h-4" />
                        </button>
                      )}
                      
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-5">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Tên hàng hóa</label>
                          <div className="relative">
                            <SearchableSelect 
                              options={itemSelectOptions}
                              value={item.itemId}
                              onChange={(val: string) => updateExportItem(item.id, 'itemId', val)}
                              placeholder="-- Chọn hàng hóa --"
                            />
                            {item.itemId && (
                              <div className="absolute right-0 top-[-20px] text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                Tồn: {maxQuantity} {items.find((i: any) => i.id === item.itemId)?.unit}
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Số lượng</label>
                          <input 
                            type="number" 
                            min="0" 
                            max={maxQuantity}
                            step="0.01" 
                            value={item.quantity} 
                            onChange={e => updateExportItem(item.id, 'quantity', e.target.value)} 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-blue-500 text-sm min-h-[42px]" 
                            required 
                          />
                        </div>
                        
                        <div className="md:col-span-3">
                          <CurrencyInput 
                            compact={true}
                            label="Đơn giá" 
                            value={item.unitPrice} 
                            onChange={(val: string) => updateExportItem(item.id, 'unitPrice', val)} 
                            required={true} 
                          />
                        </div>
                        
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Thành tiền</label>
                          <div className="w-full border border-gray-100 rounded-lg px-2 py-2 bg-gray-50 text-gray-900 font-medium text-sm text-right min-h-[42px] flex items-center justify-end overflow-hidden text-ellipsis">
                            {new Intl.NumberFormat('vi-VN').format(calculateTotalForRow(item))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              <button 
                type="button" 
                onClick={addExportItemRow}
                className="flex items-center gap-1 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-2 rounded-lg transition-colors"
              >
                <IconPlus className="w-4 h-4" /> Thêm mặt hàng khác
              </button>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-end border-t border-gray-100 pt-4 gap-4">
              <div className="flex-1 w-full">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Người thực hiện</label>
                    <input type="text" value={executor} onChange={e => setExecutor(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú</label>
                    <textarea value={note} onChange={e => setNote(e.target.value)} rows={1} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500"></textarea>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <label className="block text-sm font-medium text-gray-700 mb-1">Tổng tiền xuất</label>
                <div className="text-2xl font-bold text-orange-600">
                  {new Intl.NumberFormat('vi-VN').format(calculateTotalAll())} đ
                </div>
              </div>
            </div>

          </form>
        </div>
        <div className="p-4 border-t border-gray-100 shrink-0 bg-white">
          <button type="submit" form="export-form" className="w-full bg-orange-600 text-white font-bold py-3 rounded-xl hover:bg-orange-700 transition-colors">
            Lưu Xuất Hàng
          </button>
        </div>
      </div>
    </div>
  );
}

function HistoryModal({ onClose, transactions, items, partners, customers }: any) {
  const fortyFiveDaysAgo = new Date();
  fortyFiveDaysAgo.setDate(fortyFiveDaysAgo.getDate() - 45);

  const recentTxs = transactions
    .filter((tx: any) => new Date(tx.date) >= fortyFiveDaysAgo)
    .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime() || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-6xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <div>
            <h3 className="font-bold text-lg text-gray-900">Lịch sử xuất nhập hàng (45 ngày gần nhất)</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-200 rounded-full transition-all">
            <IconX className="w-6 h-6" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3">Ngày tháng</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3">Tên mặt hàng</th>
                  <th className="px-4 py-3 text-right">Số lượng</th>
                  <th className="px-4 py-3 text-right">Đơn giá</th>
                  <th className="px-4 py-3 text-right">Thành tiền</th>
                  <th className="px-4 py-3">Đối tác / Công trình</th>
                  <th className="px-4 py-3">Người thực hiện</th>
                  <th className="px-4 py-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentTxs.map((tx: any) => {
                  const item = items.find((i: any) => i.id === tx.itemId);
                  const partner = partners.find((p: any) => p.id === tx.partnerId);
                  const customer = customers.find((c: any) => c.id === tx.customerId);
                  return (
                    <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-600">{new Date(tx.date).toLocaleDateString('vi-VN')}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${tx.type === 'IMPORT' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                          {tx.type === 'IMPORT' ? 'Nhập' : 'Xuất'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900">{item?.name || '-'}</td>
                      <td className="px-4 py-3 text-right font-medium">{tx.quantity}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(tx.unitPrice)}</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(tx.totalPrice)}</td>
                      <td className="px-4 py-3 text-gray-600">{partner?.name || customer?.name || '-'}</td>
                      <td className="px-4 py-3 text-gray-600">{tx.executor || '-'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{tx.note}</td>
                    </tr>
                  );
                })}
                {recentTxs.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                      Chưa có giao dịch nào trong 45 ngày qua
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function InventoryCheckModal({ onClose, currentUser, inventoryStock, transactions }: any) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [executor, setExecutor] = useState(currentUser.name);
  const [note, setNote] = useState('');
  const [actualStocks, setActualStocks] = useState<Record<string, string>>(
    inventoryStock.reduce((acc: any, item: any) => ({ ...acc, [item.id]: item.stock.toString() }), {})
  );

  const handleStockChange = (itemId: string, value: string) => {
    setActualStocks(prev => ({ ...prev, [itemId]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm('CẢNH BÁO: Hành động này sẽ xóa toàn bộ lịch sử xuất nhập kho hiện tại và thiết lập lại số lượng tồn kho theo số lượng thực tế bạn vừa nhập. Bạn có chắc chắn muốn tiếp tục?')) {
      return;
    }

    try {
      const checkId = Date.now().toString();
      await apiAddInventoryCheck({
        id: checkId,
        companyId: currentUser.companyId,
        date,
        executor,
        note,
        createdAt: new Date().toISOString()
      });

      for (const tx of transactions) {
        await apiDeleteInventoryTransaction(tx.id);
      }

      let txTime = Date.now();
      for (const item of inventoryStock) {
        const actualQty = Number(actualStocks[item.id]) || 0;
        if (actualQty > 0) {
          txTime++;
          await apiAddInventoryTransaction({
            id: txTime.toString(),
            companyId: currentUser.companyId,
            type: 'IMPORT',
            date,
            itemId: item.id,
            quantity: actualQty,
            unitPrice: item.unitPrice,
            totalPrice: actualQty * item.unitPrice,
            note: `Kiểm kho ngày ${new Date(date).toLocaleDateString('vi-VN')}`,
            executor,
            createdAt: new Date().toISOString(),
            createdBy: currentUser.id
          });
        }
      }

      alert('Kiểm kho thành công! Số liệu đã được cập nhật.');
      onClose();
    } catch (error) {
      console.error("Error during inventory check:", error);
      alert("Có lỗi xảy ra khi kiểm kho.");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-indigo-50 shrink-0">
          <div>
            <h3 className="font-bold text-lg text-indigo-900">Kiểm Kho</h3>
            <p className="text-sm text-indigo-700">Cập nhật số lượng thực tế và làm mới dữ liệu kho</p>
          </div>
          <button onClick={onClose} className="text-indigo-400 hover:text-indigo-600 p-2 hover:bg-indigo-100 rounded-full transition-all">
            <IconX className="w-6 h-6" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <form id="check-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ngày kiểm kho</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-indigo-500" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Người thực hiện</label>
                <input type="text" value={executor} onChange={e => setExecutor(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-indigo-500" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú</label>
                <input type="text" value={note} onChange={e => setNote(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-indigo-500" placeholder="Lý do kiểm kho..." />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">STT</th>
                    <th className="px-4 py-3">Tên mặt hàng</th>
                    <th className="px-4 py-3">Nhóm hàng</th>
                    <th className="px-4 py-3 text-center">Đơn vị</th>
                    <th className="px-4 py-3 text-right">Tồn kho hiện tại (Hệ thống)</th>
                    <th className="px-4 py-3 text-right w-48">Tồn kho thực tế</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {inventoryStock.map((item: any, index: number) => (
                    <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-500">{index + 1}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${item.effectiveGroupId ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                          {item.groupName || 'Chưa phân nhóm'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-gray-600">{item.unit}</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-600">{item.stock}</td>
                      <td className="px-4 py-3">
                        <input 
                          type="number" 
                          min="0" 
                          step="0.01" 
                          value={actualStocks[item.id] ?? ''} 
                          onChange={e => handleStockChange(item.id, e.target.value)} 
                          className="w-full border border-indigo-300 rounded-lg px-3 py-2 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 text-right font-bold text-indigo-700" 
                          required 
                        />
                      </td>
                    </tr>
                  ))}
                  {inventoryStock.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                        Chưa có mặt hàng nào trong kho
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-800 text-sm flex gap-3">
              <IconClipboardCheck className="w-5 h-5 shrink-0 text-amber-600" />
              <p>
                <strong>Lưu ý quan trọng:</strong> Khi bấm "Xác nhận Kiểm Kho", toàn bộ lịch sử xuất nhập hàng trước đây sẽ bị xóa để làm mới dữ liệu. Số lượng tồn kho của các mặt hàng sẽ được đặt lại bằng với <strong>Tồn kho thực tế</strong> mà bạn vừa nhập.
              </p>
            </div>
          </form>
        </div>
        <div className="p-4 border-t border-gray-100 shrink-0 bg-gray-50 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-6 py-2.5 rounded-xl font-medium text-gray-700 hover:bg-gray-200 transition-colors">
            Hủy
          </button>
          <button type="submit" form="check-form" className="px-6 py-2.5 rounded-xl font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-sm">
            Xác nhận Kiểm Kho
          </button>
        </div>
      </div>
    </div>
  );
}

function CheckHistoryModal({ onClose, checks }: any) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <div>
            <h3 className="font-bold text-lg text-gray-900">Lịch sử kiểm kho</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-200 rounded-full transition-all">
            <IconX className="w-6 h-6" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3">Ngày kiểm</th>
                  <th className="px-4 py-3">Người thực hiện</th>
                  <th className="px-4 py-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {checks.map((check: any) => (
                  <tr key={check.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-gray-600">{new Date(check.date).toLocaleDateString('vi-VN')}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">{check.executor}</td>
                    <td className="px-4 py-3 text-gray-500">{check.note}</td>
                  </tr>
                ))}
                {checks.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-gray-500">
                      Chưa có lịch sử kiểm kho
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

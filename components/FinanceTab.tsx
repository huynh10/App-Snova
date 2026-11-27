import React, { useState, useEffect } from 'react';
import { User, Customer, Partner, Product, PaymentCategory, FinanceCategory, CustomerTransaction, PartnerTransaction, RowTag, InventoryItem, InventoryTransaction } from '../types';
import { 
  subscribeToCustomers, 
  subscribeToPartners,
  subscribeToProducts,
  subscribeToPaymentCategories,
  subscribeToFinanceCategories,
  subscribeToCustomerTransactions,
  subscribeToPartnerTransactions,
  subscribeToInventoryItems,
  subscribeToInventoryTransactions,
  apiAddCustomerTransaction,
  apiUpdateCustomerTransaction,
  apiDeleteCustomerTransaction,
  apiAddPartnerTransaction,
  apiUpdatePartnerTransaction,
  apiDeletePartnerTransaction,
  apiAddFinanceCategory,
  apiUpdateFinanceCategory,
  apiDeleteFinanceCategory,
  apiUpdateCustomer,
  subscribeToRowTags
} from '../services/storageService';
import { IconPlus, IconX, IconEdit, IconTrash, IconDownload, IconInfo } from './Icons';
import * as XLSX from 'xlsx';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import RowTagSelector from './RowTagSelector';

interface FinanceTabProps {
  currentUser: User;
}

const TAG_COLORS_ORDER = [
  'transparent',
  '#ef4444', // red
  '#f97316', // orange
  '#f59e0b', // amber
  '#84cc16', // lime
  '#22c55e', // green
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#d946ef', // fuchsia
  '#f43f5e', // rose
  '#64748b', // slate
];

const getColorIndex = (color?: string) => {
  if (!color || color === 'transparent') return 0;
  const index = TAG_COLORS_ORDER.indexOf(color);
  return index === -1 ? 0 : index;
};

export default function FinanceTab({ currentUser }: FinanceTabProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [paymentCategories, setPaymentCategories] = useState<PaymentCategory[]>([]);
  const [financeCategories, setFinanceCategories] = useState<FinanceCategory[]>([]);
  const [customerTransactions, setCustomerTransactions] = useState<CustomerTransaction[]>([]);
  const [partnerTransactions, setPartnerTransactions] = useState<PartnerTransaction[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [inventoryTransactions, setInventoryTransactions] = useState<InventoryTransaction[]>([]);
  const [rowTags, setRowTags] = useState<RowTag[]>([]);

  const [activeSubTab, setActiveSubTab] = useState<'report' | 'thu' | 'chi'>('report');

  const [showAddThuModal, setShowAddThuModal] = useState(false);
  const [showAddChiModal, setShowAddChiModal] = useState(false);
  const [editingThu, setEditingThu] = useState<CustomerTransaction | null>(null);
  const [editingChi, setEditingChi] = useState<PartnerTransaction | null>(null);

  // Summary filters
  const [summaryStartDate, setSummaryStartDate] = useState('');
  const [summaryEndDate, setSummaryEndDate] = useState('');
  const [summarySearchTerm, setSummarySearchTerm] = useState('');

  // Thu filters
  const [thuStartDate, setThuStartDate] = useState('');
  const [thuEndDate, setThuEndDate] = useState('');

  // Chi filters
  const [chiStartDate, setChiStartDate] = useState('');
  const [chiEndDate, setChiEndDate] = useState('');
  const [chiTypeFilter, setChiTypeFilter] = useState<
    | 'REAL_EXPENSE'
    | 'PARTNER_MATERIAL'
    | 'WORKSHOP_MATERIAL'
    | 'PROJECT_DIRECT'
    | 'COMPANY_GENERAL'
    | 'PARTNER_DEBT'
    | 'WAREHOUSE'
    | 'ALL'
  >('REAL_EXPENSE');
  const emptyChiColFilters = {
    date: '',
    type: '',
    project: '',
    category: '',
    partner: '',
    content: '',
    executor: '',
    amount: ''
  };
  const [chiColFilters, setChiColFilters] = useState(emptyChiColFilters);

  // Selected project for detailed report
  const [selectedProjectReport, setSelectedProjectReport] = useState<any>(null);
  const [showFinancialColumns, setShowFinancialColumns] = useState(true);
  const [activeMetricInfo, setActiveMetricInfo] = useState<'DOANH_THU' | 'GIA_TRI_HD' | 'LOI_NHUAN' | 'TON_KHO' | null>(null);

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const unsubCustomers = subscribeToCustomers(currentUser.companyId, setCustomers);
    const unsubPartners = subscribeToPartners(currentUser.companyId, setPartners);
    const unsubProducts = subscribeToProducts(currentUser.companyId, setProducts);
    const unsubPaymentCategories = subscribeToPaymentCategories(currentUser.companyId, setPaymentCategories);
    const unsubFinanceCategories = subscribeToFinanceCategories(currentUser.companyId, setFinanceCategories);
    const unsubCustomerTx = subscribeToCustomerTransactions(currentUser.companyId, setCustomerTransactions);
    const unsubPartnerTx = subscribeToPartnerTransactions(currentUser.companyId, setPartnerTransactions);
    const unsubInventoryItems = subscribeToInventoryItems(currentUser.companyId, setInventoryItems);
    const unsubInventoryTxs = subscribeToInventoryTransactions(currentUser.companyId, setInventoryTransactions);
    const unsubRowTags = subscribeToRowTags(currentUser.companyId, ['CUSTOMER', 'CUSTOMER_PROGRESS', 'CUSTOMER_NOTE'], setRowTags);

    return () => {
      unsubCustomers();
      unsubPartners();
      unsubProducts();
      unsubPaymentCategories();
      unsubFinanceCategories();
      unsubCustomerTx();
      unsubPartnerTx();
      unsubInventoryItems();
      unsubInventoryTxs();
      unsubRowTags();
    };
  }, [currentUser.companyId]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount);
  };

  // Calculate Report
  let filteredCustomers = customers;
  if (summarySearchTerm) {
    const lowerSearch = summarySearchTerm.toLowerCase();
    filteredCustomers = customers.filter(c => c.name.toLowerCase().includes(lowerSearch));
  }

  const reportData = filteredCustomers.map(customer => {
    let customerTx = customerTransactions.filter(t => t.customerId === customer.id);
    let partnerTx = partnerTransactions.filter(t => t.customerId === customer.id);

    if (summaryStartDate) {
      customerTx = customerTx.filter(t => t.date >= summaryStartDate);
      partnerTx = partnerTx.filter(t => t.date >= summaryStartDate);
    }
    if (summaryEndDate) {
      customerTx = customerTx.filter(t => t.date <= summaryEndDate);
      partnerTx = partnerTx.filter(t => t.date <= summaryEndDate);
    }

    const totalPurchase = customerTx.reduce((sum, t) => sum + t.purchaseAmount, 0);
    const giaTriHD = customer.initialDebt + totalPurchase;
    const giaTriTT = customer.actualValue;
    const tongThu = customerTx.reduce((sum, t) => sum + t.paidAmount, 0);
    const tongChi = partnerTx.reduce((sum, t) => sum + t.purchaseAmount + (financeCategories.some(c => c.id === t.productId) ? t.paidAmount : 0), 0);
    const effectiveValue = (giaTriTT !== undefined && giaTriTT !== null) ? giaTriTT : giaTriHD;
    const loiNhuan = effectiveValue - tongChi;

    return {
      ...customer,
      giaTriHD: effectiveValue,
      tongThu,
      tongChi,
      loiNhuan
    };
  }).sort((a, b) => {
    const tagA = rowTags.find(t => t.id === a.progressTagId);
    const tagB = rowTags.find(t => t.id === b.progressTagId);
    
    const colorIndexA = getColorIndex(tagA?.color);
    const colorIndexB = getColorIndex(tagB?.color);

    if (colorIndexA !== colorIndexB) {
      return colorIndexA - colorIndexB;
    }
    return b.loiNhuan - a.loiNhuan;
  });

  const exportReportToExcel = () => {
    const data = reportData.map((r, index) => ({
      'STT': index + 1,
      'Ngày BĐ': r.startDate ? new Date(r.startDate).toLocaleDateString('vi-VN') : '',
      'Tên công trình': r.name,
      'Giá trị HĐ (TT)': r.giaTriHD,
      'Tổng thu CT': r.tongThu,
      'Tổng Chi CT': r.tongChi,
      'Lợi Nhuận': r.loiNhuan
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "BaoCaoTaiChinh");
    XLSX.writeFile(wb, `BaoCaoTaiChinh_${new Date().toISOString().split('T')[0]}.xlsx`);
    alert('Đã xuất file Excel thành công!');
  };

  const exportThuToExcel = () => {
    let thuList = customerTransactions.filter(t => t.paidAmount > 0);
    if (thuStartDate) thuList = thuList.filter(t => t.date >= thuStartDate);
    if (thuEndDate) thuList = thuList.filter(t => t.date <= thuEndDate);
    thuList = thuList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    const data = thuList.map((t, index) => {
      const customer = customers.find(c => c.id === t.customerId);
      const category = paymentCategories.find(c => c.id === t.paymentCategoryId) || financeCategories.find(c => c.id === t.paymentCategoryId);
      return {
        'STT': index + 1,
        'Ngày': new Date(t.date).toLocaleDateString('vi-VN'),
        'Công trình': customer?.name || 'N/A',
        'Hạng mục': category?.name || 'N/A',
        'Số tiền': t.paidAmount,
        'Nội dung': t.note
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "DanhSachThu");
    XLSX.writeFile(wb, `DanhSachThu_${new Date().toISOString().split('T')[0]}.xlsx`);
    alert('Đã xuất file Excel thành công!');
  };

  // Phân loại chuẩn từng giao dịch trong partner_transactions để không bao giờ bị tính trùng
  type ChiClassification =
    | 'PARTNER_MATERIAL'  // Vật tư đối tác gắn riêng cho công trình (Chi phí thực)
    | 'WORKSHOP_MATERIAL' // Vật tư đối tác mua chung cho Xưởng / nhiều CT (Chi phí thực)
    | 'PROJECT_WAREHOUSE' // Xuất kho ra công trình (Chi phí thực)
    | 'PROJECT_DIRECT'    // Chi trực tiếp công trình (Chi phí thực)
    | 'COMPANY_GENERAL'   // Chi chung công ty: điện nước, văn phòng... không qua NCC vật tư (Chi phí thực)
    | 'PARTNER_DEBT'      // Trả nợ đối tác (Giảm công nợ, KHÔNG cộng trùng chi phí)
    | 'INVENTORY_IMPORT'  // Nhập kho (Tài sản kho, KHÔNG cộng trùng chi phí)
    | 'IGNORE';

  const classifyChiTx = (t: PartnerTransaction): {
    kind: ChiClassification;
    label: string;
    badgeClass: string;
    isRealExpense: boolean;
    amount: number;
  } => {
    if (t.productId === 'INVENTORY_IMPORT') {
      return {
        kind: 'INVENTORY_IMPORT',
        label: 'Nhập kho',
        badgeClass: 'bg-amber-100 text-amber-800',
        isRealExpense: false,
        amount: t.purchaseAmount || 0
      };
    }
    if (t.productId === 'INVENTORY_EXPORT') {
      return {
        kind: 'PROJECT_WAREHOUSE',
        label: 'Xuất kho CT',
        badgeClass: 'bg-teal-100 text-teal-800',
        isRealExpense: true,
        amount: t.purchaseAmount || 0
      };
    }
    if (!t.customerId && Boolean(t.partnerId) && (t.purchaseAmount || 0) === 0 && (t.paidAmount || 0) > 0) {
      return {
        kind: 'PARTNER_DEBT',
        label: 'Trả nợ Đối tác',
        badgeClass: 'bg-purple-100 text-purple-800',
        isRealExpense: false,
        amount: t.paidAmount || 0
      };
    }
    if (t.customerId) {
      const isPartnerMat = products.some(p => p.id === t.productId) || Boolean(t.partnerId);
      if (isPartnerMat && (t.purchaseAmount || 0) > 0) {
        return {
          kind: 'PARTNER_MATERIAL',
          label: 'Vật tư đối tác',
          badgeClass: 'bg-orange-100 text-orange-800',
          isRealExpense: true,
          amount: t.purchaseAmount || 0
        };
      }
      const amt = t.purchaseAmount || (financeCategories.some(c => c.id === t.productId) ? t.paidAmount : 0) || 0;
      if (amt > 0) {
        return {
          kind: 'PROJECT_DIRECT',
          label: 'Chi trực tiếp CT',
          badgeClass: 'bg-blue-100 text-blue-800',
          isRealExpense: true,
          amount: amt
        };
      }
    }
    if (!t.customerId && (t.purchaseAmount || 0) > 0) {
      const isWorkshopPartnerMat = products.some(p => p.id === t.productId) || Boolean(t.partnerId);
      if (isWorkshopPartnerMat) {
        return {
          kind: 'WORKSHOP_MATERIAL',
          label: 'Vật tư Xưởng chung',
          badgeClass: 'bg-rose-100 text-rose-800',
          isRealExpense: true,
          amount: t.purchaseAmount || 0
        };
      }
      return {
        kind: 'COMPANY_GENERAL',
        label: 'Chi chung Công ty',
        badgeClass: 'bg-emerald-100 text-emerald-800',
        isRealExpense: true,
        amount: t.purchaseAmount || 0
      };
    }
    return {
      kind: 'IGNORE',
      label: '-',
      badgeClass: 'bg-gray-100 text-gray-600',
      isRealExpense: false,
      amount: 0
    };
  };

  const normalizeColText = (str: string | undefined | null) => {
    if (!str) return '';
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  };

  const matchColText = (cellValue: string | undefined | null, query: string) => {
    const q = query.trim();
    if (!q) return true;
    const val = cellValue || '';
    return val.toLowerCase().includes(q.toLowerCase()) || normalizeColText(val).includes(normalizeColText(q));
  };

  const getChiCategoryName = (t: PartnerTransaction) => {
    if (t.productId === 'INVENTORY_EXPORT') return 'Xuất kho';
    if (t.productId === 'INVENTORY_IMPORT') return 'Nhập kho';
    return (
      products.find(p => p.id === t.productId)?.name ||
      financeCategories.find(c => c.id === t.productId)?.name ||
      '-'
    );
  };

  const getFilteredChiRecords = () => {
    let base = partnerTransactions
      .map(t => ({ tx: t, meta: classifyChiTx(t) }))
      .filter(item => item.meta.kind !== 'IGNORE' && item.meta.amount > 0);

    if (chiStartDate) base = base.filter(item => item.tx.date >= chiStartDate);
    if (chiEndDate) base = base.filter(item => item.tx.date <= chiEndDate);

    const byType = base.filter(({ tx: t, meta }) => {
      switch (chiTypeFilter) {
        case 'REAL_EXPENSE':
          if (!meta.isRealExpense) return false;
          break;
        case 'PARTNER_MATERIAL':
          if (meta.kind !== 'PARTNER_MATERIAL') return false;
          break;
        case 'WORKSHOP_MATERIAL':
          if (meta.kind !== 'WORKSHOP_MATERIAL') return false;
          break;
        case 'PROJECT_DIRECT':
          if (meta.kind !== 'PROJECT_DIRECT' && meta.kind !== 'PROJECT_WAREHOUSE') return false;
          break;
        case 'COMPANY_GENERAL':
          if (meta.kind !== 'COMPANY_GENERAL') return false;
          break;
        case 'PARTNER_DEBT':
          if (meta.kind !== 'PARTNER_DEBT') return false;
          break;
        case 'WAREHOUSE':
          if (meta.kind !== 'INVENTORY_IMPORT' && meta.kind !== 'PROJECT_WAREHOUSE') return false;
          break;
        case 'ALL':
        default:
          break;
      }

      // Áp dụng bộ lọc tìm kiếm theo từng cột
      const dateStr = `${new Date(t.date).toLocaleDateString('vi-VN')} ${t.date}`;
      if (!matchColText(dateStr, chiColFilters.date)) return false;
      if (!matchColText(meta.label, chiColFilters.type)) return false;

      const projectStr =
        customers.find(c => c.id === t.customerId)?.name ||
        (meta.kind === 'WORKSHOP_MATERIAL' ? 'Xưởng dùng chung' : '-');
      if (!matchColText(projectStr, chiColFilters.project)) return false;

      const catStr = getChiCategoryName(t);
      if (!matchColText(catStr, chiColFilters.category)) return false;

      const partnerStr = partners.find(p => p.id === t.partnerId)?.name || '-';
      if (!matchColText(partnerStr, chiColFilters.partner)) return false;

      const contentStr = t.content || t.note || '-';
      if (!matchColText(contentStr, chiColFilters.content)) return false;

      const executorStr = t.executor || '-';
      if (!matchColText(executorStr, chiColFilters.executor)) return false;

      const qAmt = chiColFilters.amount.trim();
      if (qAmt) {
        const cleanQAmt = qAmt.replace(/\./g, '').replace(/,/g, '');
        const rawAmt = String(meta.amount);
        const fmtAmt = formatCurrency(meta.amount);
        if (!rawAmt.includes(cleanQAmt) && !fmtAmt.includes(qAmt)) {
          return false;
        }
      }

      return true;
    });

    byType.sort((a, b) => new Date(b.tx.date).getTime() - new Date(a.tx.date).getTime());
    return { base, filtered: byType };
  };

  const exportChiToExcel = () => {
    const { filtered } = getFilteredChiRecords();

    const data = filtered.map(({ tx: t, meta }, index) => {
      const customer = customers.find(c => c.id === t.customerId);
      const partner = partners.find(p => p.id === t.partnerId);
      const category =
        t.productId === 'INVENTORY_EXPORT'
          ? { name: 'Xuất kho' }
          : t.productId === 'INVENTORY_IMPORT'
          ? { name: 'Nhập kho' }
          : products.find(p => p.id === t.productId) || financeCategories.find(c => c.id === t.productId);
      return {
        'STT': index + 1,
        'Ngày': new Date(t.date).toLocaleDateString('vi-VN'),
        'Phân loại': meta.label,
        'Công trình': customer?.name || (meta.kind === 'WORKSHOP_MATERIAL' ? 'Xưởng dùng chung' : '-'),
        'Nhà cung cấp': partner?.name || '-',
        'Hạng mục chi': category?.name || '-',
        'Nội dung': t.content || t.note || '-',
        'Người thực hiện': t.executor || '-',
        'Số tiền': meta.amount
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "DanhSachChi");
    XLSX.writeFile(wb, `DanhSachChi_${new Date().toISOString().split('T')[0]}.xlsx`);
    alert('Đã xuất file Excel thành công!');
  };

  const renderReport = () => {
    return (
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="flex flex-col sm:flex-row flex-wrap sm:items-center gap-2.5 sm:gap-4">
            <input 
              type="text" 
              placeholder="Tìm tên công trình..."
              value={summarySearchTerm}
              onChange={e => setSummarySearchTerm(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 sm:py-1.5 text-sm outline-none focus:border-blue-500 w-full sm:w-56"
            />
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                <label className="text-xs sm:text-sm text-gray-600 whitespace-nowrap">Từ ngày:</label>
                <input 
                  type="date" 
                  value={summaryStartDate}
                  onChange={e => setSummaryStartDate(e.target.value)}
                  className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-blue-500 w-full"
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                <label className="text-xs sm:text-sm text-gray-600 whitespace-nowrap">Đến ngày:</label>
                <input 
                  type="date" 
                  value={summaryEndDate}
                  onChange={e => setSummaryEndDate(e.target.value)}
                  className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-blue-500 w-full"
                />
              </div>
            </div>
            {(summaryStartDate || summaryEndDate || summarySearchTerm) && (
              <button 
                onClick={() => { setSummaryStartDate(''); setSummaryEndDate(''); setSummarySearchTerm(''); }}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium self-start sm:self-auto"
              >
                Xóa lọc
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <button 
              onClick={() => setShowFinancialColumns(!showFinancialColumns)}
              className="flex-1 lg:flex-initial flex items-center justify-center gap-2 bg-gray-100 text-gray-700 px-3.5 py-2 rounded-lg hover:bg-gray-200 transition-colors text-xs sm:text-sm font-medium whitespace-nowrap"
            >
              {showFinancialColumns ? 'Ẩn cột tài chính' : 'Hiện cột tài chính'}
            </button>
            <button 
              onClick={exportReportToExcel}
              className="flex-1 lg:flex-initial flex items-center justify-center gap-2 bg-green-600 text-white px-3.5 py-2 rounded-lg hover:bg-green-700 transition-colors text-xs sm:text-sm font-medium whitespace-nowrap"
            >
              <IconDownload className="w-4 h-4" /> Xuất Excel
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto overflow-y-auto max-h-[62vh] lg:max-h-[68vh] 2xl:max-h-[74vh] overscroll-contain">
            <table className="w-full min-w-[640px] text-xs sm:text-sm text-left relative">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-100 sticky top-0 z-20">
                <tr>
                  <th className="px-2.5 md:px-4 py-3 sticky left-0 md:static bg-gray-50 z-30 w-12">STT</th>
                  <th className="px-2.5 md:px-4 py-3 whitespace-nowrap">Ngày BĐ</th>
                  <th className="px-2.5 md:px-4 py-3">Tên công trình</th>
                  {showFinancialColumns && (
                    <>
                      <th className="px-2.5 md:px-4 py-3 text-right whitespace-nowrap">Giá trị HĐ (TT)</th>
                      <th className="px-2.5 md:px-4 py-3 text-right whitespace-nowrap">Tổng thu CT</th>
                      <th className="px-2.5 md:px-4 py-3 text-right whitespace-nowrap">Tổng Chi CT</th>
                      <th className="px-2.5 md:px-4 py-3 text-right whitespace-nowrap">Lợi Nhuận</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reportData.length > 0 && (
                  <tr className="bg-blue-50/80 font-bold border-b-2 border-blue-200">
                    <td colSpan={3} className="px-2.5 md:px-4 py-3 text-right text-gray-900 bg-blue-50/80">Tổng cộng:</td>
                    {showFinancialColumns && (
                      <>
                        <td className="px-2.5 md:px-4 py-3 text-right text-gray-900 whitespace-nowrap">{formatCurrency(reportData.reduce((sum, r) => sum + r.giaTriHD, 0))}</td>
                        <td className="px-2.5 md:px-4 py-3 text-right text-green-600 whitespace-nowrap">{formatCurrency(reportData.reduce((sum, r) => sum + r.tongThu, 0))}</td>
                        <td className="px-2.5 md:px-4 py-3 text-right text-orange-600 whitespace-nowrap">{formatCurrency(reportData.reduce((sum, r) => sum + r.tongChi, 0))}</td>
                        <td className="px-2.5 md:px-4 py-3 text-right text-blue-600 whitespace-nowrap">{formatCurrency(reportData.reduce((sum, r) => sum + r.loiNhuan, 0))}</td>
                      </>
                    )}
                  </tr>
                )}
                {reportData.map((r, index) => {
                  const progressTag = rowTags.find(t => t.id === r.progressTagId);
                  const noteTag = rowTags.find(t => t.id === r.noteTagId);
                  const rowColor = progressTag?.color && progressTag.color !== 'transparent' ? progressTag.color : (noteTag?.color && noteTag.color !== 'transparent' ? noteTag.color : undefined);
                  return (
                  <tr 
                    key={r.id} 
                    className="hover:bg-gray-50 active:bg-blue-50/60 transition-colors cursor-pointer"
                    style={{ backgroundColor: rowColor ? `${rowColor}15` : undefined }}
                    onClick={() => setSelectedProjectReport(r)}
                  >
                    <td className="px-2.5 md:px-4 py-3 text-gray-500 sticky left-0 md:static z-10" style={{ backgroundColor: rowColor ? `${rowColor}15` : 'white' }}>{index + 1}</td>
                    <td className="px-2.5 md:px-4 py-3 text-gray-600 whitespace-nowrap">{r.startDate ? new Date(r.startDate).toLocaleDateString('vi-VN') : ''}</td>
                    <td className="px-2.5 md:px-4 py-3 font-medium text-blue-600 hover:underline">{r.name}</td>
                    {showFinancialColumns && (
                      <>
                        <td className="px-2.5 md:px-4 py-3 text-right text-gray-600 whitespace-nowrap">{formatCurrency(r.giaTriHD)}</td>
                        <td className="px-2.5 md:px-4 py-3 text-right text-green-600 whitespace-nowrap">{formatCurrency(r.tongThu)}</td>
                        <td className="px-2.5 md:px-4 py-3 text-right text-orange-600 whitespace-nowrap">{formatCurrency(r.tongChi)}</td>
                        <td className="px-2.5 md:px-4 py-3 text-right font-bold text-blue-600 whitespace-nowrap">{formatCurrency(r.loiNhuan)}</td>
                      </>
                    )}
                  </tr>
                )})}
                {reportData.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                      Chưa có dữ liệu.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Chart moved to bottom */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-bold text-gray-800 mb-4">Biểu đồ Tài chính Công trình</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={reportData}
                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={isMobile ? false : { fill: '#6b7280', fontSize: 12 }} 
                  hide={isMobile}
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} tickFormatter={(value) => `${(value / 1000000).toFixed(0)}M`} />
                <Tooltip 
                  formatter={(value: any) => formatCurrency(Number(value))}
                  cursor={{ fill: '#f9fafb' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                <Bar dataKey="giaTriHD" name="Giá trị HĐ (TT)" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={50} />
                <Bar dataKey="loiNhuan" name="Lợi nhuận" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  const renderThuList = () => {
    let thuList = customerTransactions.filter(t => t.paidAmount > 0);
    if (thuStartDate) thuList = thuList.filter(t => t.date >= thuStartDate);
    if (thuEndDate) thuList = thuList.filter(t => t.date <= thuEndDate);
    thuList = thuList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return (
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:items-center justify-between bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
              <label className="text-xs sm:text-sm text-gray-600 whitespace-nowrap">Từ ngày:</label>
              <input 
                type="date" 
                value={thuStartDate}
                onChange={e => setThuStartDate(e.target.value)}
                className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-blue-500 w-full"
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
              <label className="text-xs sm:text-sm text-gray-600 whitespace-nowrap">Đến ngày:</label>
              <input 
                type="date" 
                value={thuEndDate}
                onChange={e => setThuEndDate(e.target.value)}
                className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-blue-500 w-full"
              />
            </div>
            {(thuStartDate || thuEndDate) && (
              <button 
                onClick={() => { setThuStartDate(''); setThuEndDate(''); }}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium col-span-2 sm:col-span-1 text-left"
              >
                Xóa lọc
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button 
              onClick={exportThuToExcel}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-xs sm:text-sm font-medium"
            >
              <IconDownload className="w-4 h-4" /> Xuất Excel
            </button>
            <button 
              onClick={() => setShowAddThuModal(true)}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors text-xs sm:text-sm font-medium"
            >
              <IconPlus className="w-4 h-4" /> Thêm Thu
            </button>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 bg-green-50 border-b border-green-100 flex justify-between items-center">
            <span className="font-bold text-green-800 text-sm sm:text-base">Tổng Thu:</span>
            <span className="font-bold text-green-600 text-lg sm:text-xl">{formatCurrency(thuList.reduce((sum, t) => sum + t.paidAmount, 0))}</span>
          </div>
          <div className="overflow-x-auto overflow-y-auto max-h-[62vh] lg:max-h-[68vh] 2xl:max-h-[74vh] overscroll-contain">
            <table className="w-full min-w-[700px] text-xs sm:text-sm text-left relative">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-100 sticky top-0 z-20">
                <tr>
                  <th className="px-2.5 md:px-4 py-3 sticky left-0 md:static bg-gray-50 z-30 whitespace-nowrap">Ngày</th>
                  <th className="px-2.5 md:px-4 py-3">Tên công trình</th>
                  <th className="px-2.5 md:px-4 py-3">Hạng mục thu</th>
                  <th className="px-2.5 md:px-4 py-3">Người thực hiện</th>
                  <th className="px-2.5 md:px-4 py-3 text-right whitespace-nowrap">Số tiền</th>
                  <th className="px-2.5 md:px-4 py-3">Nội dung</th>
                  <th className="px-2.5 md:px-4 py-3 text-center whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {thuList.length > 0 && (
                  <tr className="bg-green-50/80 font-bold border-b-2 border-green-200">
                    <td colSpan={4} className="px-2.5 md:px-4 py-3 text-right text-gray-900 bg-green-50/80">Tổng cộng:</td>
                    <td className="px-2.5 md:px-4 py-3 text-right text-green-600 whitespace-nowrap">{formatCurrency(thuList.reduce((sum, t) => sum + t.paidAmount, 0))}</td>
                    <td className="px-2.5 md:px-4 py-3"></td>
                    <td className="px-2.5 md:px-4 py-3"></td>
                  </tr>
                )}
                {thuList.map(t => {
                  const customer = customers.find(c => c.id === t.customerId);
                  const category = paymentCategories.find(c => c.id === t.paymentCategoryId) || financeCategories.find(c => c.id === t.paymentCategoryId);
                  return (
                    <tr key={t.id} className="hover:bg-gray-50">
                      <td className="px-2.5 md:px-4 py-3 text-gray-900 sticky left-0 md:static bg-white z-10 whitespace-nowrap">{new Date(t.date).toLocaleDateString('vi-VN')}</td>
                      <td className="px-2.5 md:px-4 py-3 font-medium text-gray-900">{customer?.name || 'N/A'}</td>
                      <td className="px-2.5 md:px-4 py-3 text-gray-600">{category?.name || 'N/A'}</td>
                      <td className="px-2.5 md:px-4 py-3 text-gray-600">{t.executor || 'N/A'}</td>
                      <td className="px-2.5 md:px-4 py-3 text-right text-green-600 font-medium whitespace-nowrap">{formatCurrency(t.paidAmount)}</td>
                      <td className="px-2.5 md:px-4 py-3 text-gray-600">{t.note}</td>
                      <td className="px-2.5 md:px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button onClick={() => setEditingThu(t)} className="text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg"><IconEdit className="w-4 h-4" /></button>
                          <button onClick={() => { if(window.confirm('Xóa bản ghi này?')) apiDeleteCustomerTransaction(t.id); }} className="text-red-600 hover:bg-red-50 p-1.5 rounded-lg"><IconTrash className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderChiList = () => {
    const { base, filtered } = getFilteredChiRecords();
    const totalFilteredAmount = filtered.reduce((sum, item) => sum + item.meta.amount, 0);

    const countReal = base.filter(i => i.meta.isRealExpense).length;
    const countPartnerMat = base.filter(i => i.meta.kind === 'PARTNER_MATERIAL').length;
    const countWorkshopMat = base.filter(i => i.meta.kind === 'WORKSHOP_MATERIAL').length;
    const countProjectDirect = base.filter(i => i.meta.kind === 'PROJECT_DIRECT' || i.meta.kind === 'PROJECT_WAREHOUSE').length;
    const countCompanyGen = base.filter(i => i.meta.kind === 'COMPANY_GENERAL').length;
    const countPartnerDebt = base.filter(i => i.meta.kind === 'PARTNER_DEBT').length;
    const countWarehouse = base.filter(i => i.meta.kind === 'INVENTORY_IMPORT' || i.meta.kind === 'PROJECT_WAREHOUSE').length;

    const filterTabs: { id: typeof chiTypeFilter; label: string; count: number }[] = [
      { id: 'REAL_EXPENSE', label: 'Chi phí thực tế', count: countReal },
      { id: 'PARTNER_MATERIAL', label: 'Vật tư đối tác (CT)', count: countPartnerMat },
      { id: 'WORKSHOP_MATERIAL', label: 'Vật tư Xưởng chung', count: countWorkshopMat },
      { id: 'PROJECT_DIRECT', label: 'Chi trực tiếp CT', count: countProjectDirect },
      { id: 'COMPANY_GENERAL', label: 'Chi chung Công ty', count: countCompanyGen },
      { id: 'PARTNER_DEBT', label: 'Trả nợ Đối tác', count: countPartnerDebt },
      { id: 'WAREHOUSE', label: 'Nhập / Xuất kho', count: countWarehouse },
      { id: 'ALL', label: 'Tất cả lịch sử', count: base.length }
    ];

    const summaryTitle =
      chiTypeFilter === 'REAL_EXPENSE'
        ? 'Tổng Chi Phí Thực Tế (Tính vào Tổng Doanh Thu):'
        : chiTypeFilter === 'PARTNER_DEBT'
        ? 'Tổng Đã Trả Nợ Đối Tác (Giảm công nợ, không cộng trùng chi phí):'
        : chiTypeFilter === 'WAREHOUSE'
        ? 'Tổng Giá Trị Giao Dịch Kho:'
        : 'Tổng Số Tiền Đang Lọc:';

    const hasColFilter = Object.values(chiColFilters).some(v => v.trim() !== '');
    const updateColFilter = (field: keyof typeof emptyChiColFilters, val: string) => {
      setChiColFilters(prev => ({ ...prev, [field]: val }));
    };

    return (
      <div className="space-y-3.5">
        <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-gray-100 space-y-3">
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:items-center justify-between">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                <label className="text-xs sm:text-sm text-gray-600 whitespace-nowrap">Từ ngày:</label>
                <input 
                  type="date" 
                  value={chiStartDate}
                  onChange={e => setChiStartDate(e.target.value)}
                  className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-blue-500 w-full"
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                <label className="text-xs sm:text-sm text-gray-600 whitespace-nowrap">Đến ngày:</label>
                <input 
                  type="date" 
                  value={chiEndDate}
                  onChange={e => setChiEndDate(e.target.value)}
                  className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:border-blue-500 w-full"
                />
              </div>
              {(chiStartDate || chiEndDate || chiTypeFilter !== 'REAL_EXPENSE' || hasColFilter) && (
                <button 
                  onClick={() => {
                    setChiStartDate('');
                    setChiEndDate('');
                    setChiTypeFilter('REAL_EXPENSE');
                    setChiColFilters(emptyChiColFilters);
                  }}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium col-span-2 sm:col-span-1 text-left"
                >
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button 
                onClick={exportChiToExcel}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-xs sm:text-sm font-medium"
              >
                <IconDownload className="w-4 h-4" /> Xuất Excel
              </button>
              <button 
                onClick={() => setShowAddChiModal(true)}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors text-xs sm:text-sm font-medium shadow-sm"
              >
                <IconPlus className="w-4 h-4" /> Thêm Chi
              </button>
            </div>
          </div>

          {/* Thanh phân loại danh sách Chi: vuốt ngang mượt trên điện thoại, trải đều trên máy tính */}
          <div className="flex md:flex-wrap overflow-x-auto hide-scrollbar gap-2 pt-2 border-t border-gray-100 -mx-1 px-1 pb-0.5">
            {filterTabs.map(tab => {
              const active = chiTypeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChiTypeFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                      active ? 'bg-white/25 text-white' : 'bg-white text-gray-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div
            className={`px-4 py-3 border-b flex flex-wrap justify-between items-center gap-2 ${
              chiTypeFilter === 'PARTNER_DEBT'
                ? 'bg-purple-50 border-purple-100'
                : 'bg-orange-50 border-orange-100'
            }`}
          >
            <span
              className={`font-bold text-xs sm:text-base ${
                chiTypeFilter === 'PARTNER_DEBT' ? 'text-purple-900' : 'text-orange-900'
              }`}
            >
              {summaryTitle}
            </span>
            <span
              className={`font-bold text-lg sm:text-xl ${
                chiTypeFilter === 'PARTNER_DEBT' ? 'text-purple-700' : 'text-orange-600'
              }`}
            >
              {formatCurrency(totalFilteredAmount)}
            </span>
          </div>
          <div className="overflow-x-auto overflow-y-auto max-h-[62vh] lg:max-h-[68vh] 2xl:max-h-[74vh] overscroll-contain">
            <table className="w-full min-w-[820px] text-xs sm:text-sm text-left relative">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-200 sticky top-0 z-20 shadow-sm">
                <tr>
                  <th className="px-2.5 md:px-3 pt-2.5 pb-1.5 sticky left-0 md:static bg-gray-50 z-30 whitespace-nowrap">Ngày</th>
                  <th className="px-2 md:px-3 pt-2.5 pb-1.5 whitespace-nowrap">Phân loại</th>
                  <th className="px-2 md:px-3 pt-2.5 pb-1.5">Tên công trình</th>
                  <th className="px-2 md:px-3 pt-2.5 pb-1.5">Hạng mục chi</th>
                  <th className="px-2 md:px-3 pt-2.5 pb-1.5">Nhà cung cấp</th>
                  <th className="px-2 md:px-3 pt-2.5 pb-1.5">Nội dung</th>
                  <th className="px-2 md:px-3 pt-2.5 pb-1.5 whitespace-nowrap">Người thực hiện</th>
                  <th className="px-2 md:px-3 pt-2.5 pb-1.5 text-right whitespace-nowrap">Số tiền</th>
                  <th className="px-2 md:px-3 pt-2.5 pb-1.5 text-center whitespace-nowrap">Thao tác</th>
                </tr>
                {/* Hàng ô nhập tìm kiếm theo từng cột */}
                <tr className="bg-gray-50 border-t border-gray-100 font-normal">
                  <th className="px-2 md:px-2.5 pb-2.5 pt-1 sticky left-0 md:static bg-gray-50 z-30">
                    <ColumnFilterInput
                      value={chiColFilters.date}
                      onChange={v => updateColFilter('date', v)}
                      placeholder="Lọc ngày..."
                    />
                  </th>
                  <th className="px-1.5 md:px-2.5 pb-2.5 pt-1">
                    <ColumnFilterInput
                      value={chiColFilters.type}
                      onChange={v => updateColFilter('type', v)}
                      placeholder="Lọc loại..."
                    />
                  </th>
                  <th className="px-1.5 md:px-2.5 pb-2.5 pt-1">
                    <ColumnFilterInput
                      value={chiColFilters.project}
                      onChange={v => updateColFilter('project', v)}
                      placeholder="Tìm công trình..."
                    />
                  </th>
                  <th className="px-1.5 md:px-2.5 pb-2.5 pt-1">
                    <ColumnFilterInput
                      value={chiColFilters.category}
                      onChange={v => updateColFilter('category', v)}
                      placeholder="Tìm hạng mục..."
                    />
                  </th>
                  <th className="px-1.5 md:px-2.5 pb-2.5 pt-1">
                    <ColumnFilterInput
                      value={chiColFilters.partner}
                      onChange={v => updateColFilter('partner', v)}
                      placeholder="Tìm nhà cung cấp..."
                    />
                  </th>
                  <th className="px-1.5 md:px-2.5 pb-2.5 pt-1">
                    <ColumnFilterInput
                      value={chiColFilters.content}
                      onChange={v => updateColFilter('content', v)}
                      placeholder="Tìm nội dung..."
                    />
                  </th>
                  <th className="px-1.5 md:px-2.5 pb-2.5 pt-1">
                    <ColumnFilterInput
                      value={chiColFilters.executor}
                      onChange={v => updateColFilter('executor', v)}
                      placeholder="Tìm người..."
                    />
                  </th>
                  <th className="px-1.5 md:px-2.5 pb-2.5 pt-1">
                    <ColumnFilterInput
                      value={chiColFilters.amount}
                      onChange={v => updateColFilter('amount', v)}
                      placeholder="Lọc tiền..."
                      alignRight={true}
                    />
                  </th>
                  <th className="px-1.5 md:px-2.5 pb-2.5 pt-1 text-center">
                    {hasColFilter && (
                      <button
                        type="button"
                        onClick={() => setChiColFilters(emptyChiColFilters)}
                        className="text-[11px] font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-2 py-1 rounded-lg whitespace-nowrap transition-colors"
                        title="Xóa toàn bộ lọc cột"
                      >
                        Xóa lọc
                      </button>
                    )}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length > 0 && (
                  <tr className="bg-orange-50/80 font-bold border-b-2 border-orange-200">
                    <td colSpan={7} className="px-2.5 md:px-4 py-3 text-right text-gray-900 bg-orange-50/80">Tổng cộng:</td>
                    <td className="px-2.5 md:px-4 py-3 text-right text-orange-600 whitespace-nowrap">{formatCurrency(totalFilteredAmount)}</td>
                    <td className="px-2.5 md:px-4 py-3"></td>
                  </tr>
                )}
                {filtered.map(({ tx: t, meta }) => {
                  const customer = customers.find(c => c.id === t.customerId);
                  const partner = partners.find(p => p.id === t.partnerId);
                  const category =
                    t.productId === 'INVENTORY_EXPORT'
                      ? { name: 'Xuất kho' }
                      : t.productId === 'INVENTORY_IMPORT'
                      ? { name: 'Nhập kho' }
                      : products.find(p => p.id === t.productId) || financeCategories.find(c => c.id === t.productId);
                  const isInventoryLinked = t.productId === 'INVENTORY_EXPORT' || t.productId === 'INVENTORY_IMPORT';

                  return (
                    <tr key={t.id} className="hover:bg-gray-50">
                      <td className="px-2.5 md:px-4 py-3 text-gray-900 sticky left-0 md:static bg-white z-10 whitespace-nowrap">
                        {new Date(t.date).toLocaleDateString('vi-VN')}
                      </td>
                      <td className="px-2.5 md:px-4 py-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-2.5 md:px-4 py-3 font-medium text-gray-900">
                        {customer?.name ||
                          (meta.kind === 'WORKSHOP_MATERIAL' ? (
                            <span className="text-xs font-normal italic text-rose-700">Xưởng dùng chung</span>
                          ) : (
                            '-'
                          ))}
                      </td>
                      <td className="px-2.5 md:px-4 py-3 text-gray-600">{category?.name || '-'}</td>
                      <td className="px-2.5 md:px-4 py-3 text-gray-600">{partner?.name || '-'}</td>
                      <td className="px-2.5 md:px-4 py-3 text-gray-600 min-w-[200px]">{t.content || t.note || '-'}</td>
                      <td className="px-2.5 md:px-4 py-3 text-gray-600 whitespace-nowrap">{t.executor || '-'}</td>
                      <td className="px-2.5 md:px-4 py-3 text-right text-orange-600 font-medium whitespace-nowrap">
                        {formatCurrency(meta.amount)}
                      </td>
                      <td className="px-2.5 md:px-4 py-3 text-center">
                        {isInventoryLinked ? (
                          <span className="text-[11px] text-gray-400 italic whitespace-nowrap">Tại Kho</span>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => setEditingChi(t)} className="text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg" title="Sửa"><IconEdit className="w-4 h-4" /></button>
                            <button onClick={() => { if(window.confirm('Xóa bản ghi này?')) apiDeletePartnerTransaction(t.id); }} className="text-red-600 hover:bg-red-50 p-1.5 rounded-lg" title="Xóa"><IconTrash className="w-4 h-4" /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                      Chưa có bản ghi nào trong mục này.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Tính giá trị Tồn Kho hiện tại (đồng bộ 100% với tab Kho)
  const sortInventoryTxByLatest = (a: InventoryTransaction, b: InventoryTransaction) =>
    new Date(b.date).getTime() - new Date(a.date).getTime() ||
    new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();

  const totalInventoryValue = inventoryItems.reduce((totalSum, item) => {
    const itemTxs = inventoryTransactions.filter(t => t.itemId === item.id);
    const imports = itemTxs.filter(t => t.type === 'IMPORT');
    const exports = itemTxs.filter(t => t.type === 'EXPORT');

    const totalImportQty = imports.reduce((sum, t) => sum + t.quantity, 0);
    const totalExportQty = exports.reduce((sum, t) => sum + t.quantity, 0);
    const stock = Math.round((totalImportQty - totalExportQty) * 100) / 100;

    const latestImport = [...imports].sort(sortInventoryTxByLatest)[0];
    const unitPrice = latestImport ? latestImport.unitPrice : 0;

    return totalSum + stock * unitPrice;
  }, 0);

  // Phương án 2: TỔNG DOANH THU (Tiền sạch cầm về) = Tổng Thu - Tổng Chi Phí Thực (Chi CT + Chi Chung Cty) - Tồn Kho
  // (Không cộng trùng lệnh Trả nợ đối tác và Nhập kho)
  let overallThuTx = customerTransactions.filter(t => t.paidAmount > 0);
  if (summaryStartDate) overallThuTx = overallThuTx.filter(t => t.date >= summaryStartDate);
  if (summaryEndDate) overallThuTx = overallThuTx.filter(t => t.date <= summaryEndDate);
  const totalOverallThu = overallThuTx.reduce((sum, t) => sum + t.paidAmount, 0);

  let overallRealChiTx = partnerTransactions
    .map(t => ({ tx: t, meta: classifyChiTx(t) }))
    .filter(item => item.meta.isRealExpense && item.meta.amount > 0);
  if (summaryStartDate) overallRealChiTx = overallRealChiTx.filter(item => item.tx.date >= summaryStartDate);
  if (summaryEndDate) overallRealChiTx = overallRealChiTx.filter(item => item.tx.date <= summaryEndDate);
  const totalRealExpense = overallRealChiTx.reduce((sum, item) => sum + item.meta.amount, 0);

  const totalProjectRealChi = overallRealChiTx
    .filter(
      item =>
        item.meta.kind === 'PARTNER_MATERIAL' ||
        item.meta.kind === 'PROJECT_DIRECT' ||
        item.meta.kind === 'PROJECT_WAREHOUSE'
    )
    .reduce((sum, item) => sum + item.meta.amount, 0);
  const totalWorkshopChi = overallRealChiTx
    .filter(item => item.meta.kind === 'WORKSHOP_MATERIAL')
    .reduce((sum, item) => sum + item.meta.amount, 0);
  const totalCompanyGenChi = overallRealChiTx
    .filter(item => item.meta.kind === 'COMPANY_GENERAL')
    .reduce((sum, item) => sum + item.meta.amount, 0);

  const totalGiaTriHD = customers.reduce((sum, customer) => {
    let customerTx = customerTransactions.filter(t => t.customerId === customer.id);
    if (summaryStartDate) customerTx = customerTx.filter(t => t.date >= summaryStartDate);
    if (summaryEndDate) customerTx = customerTx.filter(t => t.date <= summaryEndDate);
    const totalPurchase = customerTx.reduce((s, t) => s + t.purchaseAmount, 0);
    const giaTriHD = customer.initialDebt + totalPurchase;
    const effectiveValue =
      customer.actualValue !== undefined && customer.actualValue !== null
        ? customer.actualValue
        : giaTriHD;
    return sum + effectiveValue;
  }, 0);
  const totalOutflow = totalRealExpense + totalInventoryValue;
  const tongDoanhThu = totalOverallThu - totalOutflow;
  const totalLoiNhuan = totalGiaTriHD - totalOutflow;

  return (
    <div className="w-full mx-auto space-y-3 sm:space-y-4 lg:space-y-5 relative pb-12 sm:pb-16">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
        <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 uppercase">QUẢN LÝ TÀI CHÍNH</h1>
        <p className="text-gray-500 text-xs sm:text-sm">Quản lý thu chi và lợi nhuận công trình</p>
      </div>

      {/* Summary Metrics: Full-width responsive layout across Mobile, Laptop & Widescreen */}
      <div className="space-y-2.5 sm:space-y-3.5">
        {/* Ô nổi bật nhất: TỔNG DOANH THU = Tổng thu - Tổng chi - Tồn kho */}
        <div className="relative bg-gradient-to-r from-emerald-500 via-green-600 to-emerald-600 rounded-2xl sm:rounded-3xl py-4 px-10 sm:py-5 sm:px-12 2xl:py-7 shadow-lg shadow-emerald-500/20 flex flex-col items-center justify-center text-white border border-emerald-400/30 transition-transform sm:hover:scale-[1.005]">
          <button
            type="button"
            onClick={() => setActiveMetricInfo('DOANH_THU')}
            title="Xem công thức & giải thích Tổng Doanh Thu"
            className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 hover:bg-white/35 active:scale-95 flex items-center justify-center text-white transition-all backdrop-blur-sm"
          >
            <IconInfo className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <span className="text-emerald-50 text-xs sm:text-sm lg:text-base font-bold uppercase tracking-widest mb-1 text-center">
            TỔNG DOANH THU
          </span>
          <span className="text-2xl sm:text-4xl xl:text-5xl font-black tracking-tight text-center">
            {formatCurrency(tongDoanhThu)}
          </span>
        </div>

        {/* 3 ô còn lại xếp cùng 1 hàng trên màn hình máy tính & máy tính bảng */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5 lg:gap-4">
          <div className="relative bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl sm:rounded-2xl py-3.5 px-9 sm:py-4 sm:px-10 2xl:py-5 shadow-md flex flex-col items-center justify-center text-white transition-transform sm:hover:scale-[1.01]">
            <button
              type="button"
              onClick={() => setActiveMetricInfo('GIA_TRI_HD')}
              title="Xem công thức & giải thích Tổng giá trị HĐ (hiệu chỉnh)"
              className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/20 hover:bg-white/35 active:scale-95 flex items-center justify-center text-white transition-all backdrop-blur-sm"
            >
              <IconInfo className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <span className="text-blue-100 text-xs lg:text-sm font-semibold uppercase tracking-wider mb-1 text-center">
              Tổng giá trị HĐ (hiệu chỉnh)
            </span>
            <span className="text-lg sm:text-xl lg:text-2xl 2xl:text-3xl font-black text-center">
              {formatCurrency(totalGiaTriHD)}
            </span>
          </div>

          <div className="relative bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-xl sm:rounded-2xl py-3.5 px-9 sm:py-4 sm:px-10 2xl:py-5 shadow-md flex flex-col items-center justify-center text-white transition-transform sm:hover:scale-[1.01]">
            <button
              type="button"
              onClick={() => setActiveMetricInfo('LOI_NHUAN')}
              title="Xem công thức & giải thích Tổng lợi nhuận"
              className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/20 hover:bg-white/35 active:scale-95 flex items-center justify-center text-white transition-all backdrop-blur-sm"
            >
              <IconInfo className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <span className="text-indigo-100 text-xs lg:text-sm font-semibold uppercase tracking-wider mb-1 text-center">
              Tổng lợi nhuận
            </span>
            <span className="text-lg sm:text-xl lg:text-2xl 2xl:text-3xl font-black text-center">
              {formatCurrency(totalLoiNhuan)}
            </span>
          </div>

          <div className="relative bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl sm:rounded-2xl py-3.5 px-9 sm:py-4 sm:px-10 2xl:py-5 shadow-md flex flex-col items-center justify-center text-white transition-transform sm:hover:scale-[1.01]">
            <button
              type="button"
              onClick={() => setActiveMetricInfo('TON_KHO')}
              title="Xem công thức & giải thích Tồn kho"
              className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/20 hover:bg-white/35 active:scale-95 flex items-center justify-center text-white transition-all backdrop-blur-sm"
            >
              <IconInfo className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <span className="text-amber-100 text-xs lg:text-sm font-semibold uppercase tracking-wider mb-1 text-center">
              Tồn kho
            </span>
            <span className="text-lg sm:text-xl lg:text-2xl 2xl:text-3xl font-black text-center">
              {formatCurrency(totalInventoryValue)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex border-b border-gray-200 overflow-x-auto hide-scrollbar">
        <button
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${activeSubTab === 'report' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          onClick={() => setActiveSubTab('report')}
        >
          Báo cáo tài chính
        </button>
        <button
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${activeSubTab === 'thu' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          onClick={() => setActiveSubTab('thu')}
        >
          Danh sách Thu
        </button>
        <button
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${activeSubTab === 'chi' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          onClick={() => setActiveSubTab('chi')}
        >
          Danh sách Chi
        </button>
      </div>

      {activeSubTab === 'report' && renderReport()}
      {activeSubTab === 'thu' && renderThuList()}
      {activeSubTab === 'chi' && renderChiList()}

      {activeMetricInfo && (
        <MetricFormulaModal
          metric={activeMetricInfo}
          onClose={() => setActiveMetricInfo(null)}
          formatCurrency={formatCurrency}
          stats={{
            tongDoanhThu,
            totalOverallThu,
            totalRealExpense,
            totalOutflow,
            totalProjectRealChi,
            totalWorkshopChi,
            totalCompanyGenChi,
            totalInventoryValue,
            totalGiaTriHD,
            totalLoiNhuan,
            projectsCount: customers.length,
            inventoryItemsCount: inventoryItems.length
          }}
        />
      )}

      {(showAddThuModal || editingThu) && (
        <AddThuModal 
          onClose={() => { setShowAddThuModal(false); setEditingThu(null); }}
          currentUser={currentUser}
          customers={customers}
          paymentCategories={paymentCategories}
          financeCategories={financeCategories.filter(c => c.type === 'THU')}
          initialData={editingThu}
        />
      )}

      {(showAddChiModal || editingChi) && (
        <AddChiModal 
          onClose={() => { setShowAddChiModal(false); setEditingChi(null); }}
          currentUser={currentUser}
          customers={customers}
          partners={partners}
          products={products}
          financeCategories={financeCategories.filter(c => c.type === 'CHI')}
          partnerTransactions={partnerTransactions}
          initialData={editingChi}
        />
      )}

      {selectedProjectReport && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl animate-fade-in flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
              <h3 className="font-bold text-lg text-gray-900">Chi tiết tài chính: {selectedProjectReport.name}</h3>
              <button onClick={() => setSelectedProjectReport(null)} className="text-gray-400 hover:text-gray-600 p-1"><IconX className="w-5 h-5" /></button>
            </div>
            <div className="p-4 overflow-y-auto space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                  <p className="text-xs text-blue-600 font-bold uppercase mb-1">Giá trị HĐ</p>
                  <p className="text-lg font-bold text-blue-900">{formatCurrency(selectedProjectReport.giaTriHD)}</p>
                </div>
                <div className="bg-green-50 p-4 rounded-xl border border-green-100">
                  <p className="text-xs text-green-600 font-bold uppercase mb-1">Tổng Thu</p>
                  <p className="text-lg font-bold text-green-900">{formatCurrency(selectedProjectReport.tongThu)}</p>
                </div>
                <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
                  <p className="text-xs text-orange-600 font-bold uppercase mb-1">Tổng Chi</p>
                  <p className="text-lg font-bold text-orange-900">{formatCurrency(selectedProjectReport.tongChi)}</p>
                </div>
                <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                  <p className="text-xs text-indigo-600 font-bold uppercase mb-1">Lợi Nhuận</p>
                  <p className="text-lg font-bold text-indigo-900">{formatCurrency(selectedProjectReport.loiNhuan)}</p>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-gray-800 mb-3 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-green-500"></span> Danh sách Thu</h4>
                <div className="border border-gray-200 rounded-xl overflow-hidden overflow-y-auto max-h-[40vh]">
                  <table className="w-full text-sm text-left relative">
                    <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-200 sticky top-0 z-10">
                      <tr>
                        <th className="px-4 py-2">Ngày</th>
                        <th className="px-4 py-2">Hạng mục</th>
                        <th className="px-4 py-2 text-right">Số tiền</th>
                        <th className="px-4 py-2">Nội dung</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {customerTransactions.filter(t => t.customerId === selectedProjectReport.id && t.paidAmount > 0).length > 0 && (
                        <tr className="bg-green-50/80 font-bold border-b-2 border-green-200">
                          <td colSpan={2} className="px-4 py-2 text-right text-gray-900">Tổng cộng:</td>
                          <td className="px-4 py-2 text-right text-green-600">{formatCurrency(customerTransactions.filter(t => t.customerId === selectedProjectReport.id && t.paidAmount > 0).reduce((sum, t) => sum + t.paidAmount, 0))}</td>
                          <td className="px-4 py-2"></td>
                        </tr>
                      )}
                      {customerTransactions.filter(t => t.customerId === selectedProjectReport.id && t.paidAmount > 0).map(t => {
                        const category = paymentCategories.find(c => c.id === t.paymentCategoryId) || financeCategories.find(c => c.id === t.paymentCategoryId);
                        return (
                          <tr key={t.id} className="hover:bg-gray-50">
                            <td className="px-4 py-2">{new Date(t.date).toLocaleDateString('vi-VN')}</td>
                            <td className="px-4 py-2">{category?.name || 'N/A'}</td>
                            <td className="px-4 py-2 text-right text-green-600 font-medium">{formatCurrency(t.paidAmount)}</td>
                            <td className="px-4 py-2 text-gray-600">{t.note || '-'}</td>
                          </tr>
                        );
                      })}
                      {customerTransactions.filter(t => t.customerId === selectedProjectReport.id && t.paidAmount > 0).length === 0 && (
                        <tr><td colSpan={4} className="px-4 py-4 text-center text-gray-500">Chưa có khoản thu nào.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-gray-800 mb-3 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-orange-500"></span> Danh sách Chi</h4>
                <div className="border border-gray-200 rounded-xl overflow-hidden overflow-y-auto max-h-[40vh]">
                  <table className="w-full text-sm text-left relative">
                    <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-200 sticky top-0 z-10">
                      <tr>
                        <th className="px-4 py-2">Ngày</th>
                        <th className="px-4 py-2">Hạng mục</th>
                        <th className="px-4 py-2">Nhà cung cấp</th>
                        <th className="px-4 py-2 text-right">Số tiền</th>
                        <th className="px-4 py-2">Nội dung</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {partnerTransactions.filter(t => t.customerId === selectedProjectReport.id && (t.purchaseAmount > 0 || (financeCategories.some(c => c.id === t.productId) && t.paidAmount > 0))).length > 0 && (
                        <tr className="bg-orange-50/80 font-bold border-b-2 border-orange-200">
                          <td colSpan={3} className="px-4 py-2 text-right text-gray-900">Tổng cộng:</td>
                          <td className="px-4 py-2 text-right text-orange-600">{formatCurrency(partnerTransactions.filter(t => t.customerId === selectedProjectReport.id && (t.purchaseAmount > 0 || (financeCategories.some(c => c.id === t.productId) && t.paidAmount > 0))).reduce((sum, t) => sum + (t.purchaseAmount || t.paidAmount), 0))}</td>
                          <td className="px-4 py-2"></td>
                        </tr>
                      )}
                      {partnerTransactions.filter(t => t.customerId === selectedProjectReport.id && (t.purchaseAmount > 0 || (financeCategories.some(c => c.id === t.productId) && t.paidAmount > 0))).map(t => {
                        const partner = partners.find(p => p.id === t.partnerId);
                        const category =
                          t.productId === 'INVENTORY_EXPORT'
                            ? { name: 'Xuất kho' }
                            : products.find(p => p.id === t.productId) || financeCategories.find(c => c.id === t.productId);
                        return (
                          <tr key={t.id} className="hover:bg-gray-50">
                            <td className="px-4 py-2">{new Date(t.date).toLocaleDateString('vi-VN')}</td>
                            <td className="px-4 py-2">{category?.name || '-'}</td>
                            <td className="px-4 py-2">{partner?.name || '-'}</td>
                            <td className="px-4 py-2 text-right text-orange-600 font-medium">{formatCurrency(t.purchaseAmount || t.paidAmount)}</td>
                            <td className="px-4 py-2 text-gray-600">{t.content || t.note || '-'}</td>
                          </tr>
                        );
                      })}
                      {partnerTransactions.filter(t => t.customerId === selectedProjectReport.id && (t.purchaseAmount > 0 || (financeCategories.some(c => c.id === t.productId) && t.paidAmount > 0))).length === 0 && (
                        <tr><td colSpan={5} className="px-4 py-4 text-center text-gray-500">Chưa có khoản chi nào.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ColumnFilterInput({
  value,
  onChange,
  placeholder,
  alignRight = false
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  alignRight?: boolean;
}) {
  return (
    <div className="relative min-w-[78px]">
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-lg border px-2 py-1 text-xs outline-none transition-colors ${
          alignRight ? 'text-right pr-5' : 'pr-5'
        } ${
          value
            ? 'border-orange-400 bg-orange-50/50 text-gray-900 font-medium'
            : 'border-gray-200 bg-white text-gray-700 focus:border-orange-400'
        }`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-0.5"
          title="Xóa ô này"
        >
          <IconX className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

function CurrencyInput({ value, onChange, label, required = false }: any) {
  const displayValue = value ? new Intl.NumberFormat('vi-VN').format(Number(value)) : '';
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\./g, '');
    if (rawValue === '') { onChange(''); return; }
    const num = parseInt(rawValue, 10);
    if (!isNaN(num)) onChange(num.toString());
  };
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input type="text" inputMode="numeric" value={displayValue} onChange={handleChange} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500" required={required} />
    </div>
  );
}

function SearchableSelect({ options, value, onChange, placeholder }: { options: {id: string, name: string}[], value: string, onChange: (val: string) => void, placeholder: string }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  const selectedOption = options.find(o => o.id === value);
  const filteredOptions = options.filter(o => o.name.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="relative" ref={wrapperRef}>
      <div 
        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus-within:border-blue-500 bg-white flex items-center cursor-text min-h-[46px]"
        onClick={() => setIsOpen(true)}
      >
        {isOpen ? (
          <input 
            autoFocus
            type="text" 
            className="w-full outline-none bg-transparent" 
            placeholder="Tìm kiếm..." 
            value={searchTerm} 
            onChange={e => setSearchTerm(e.target.value)}
          />
        ) : (
          <div className="w-full truncate text-gray-900">
            {selectedOption ? selectedOption.name : <span className="text-gray-500">{placeholder}</span>}
          </div>
        )}
      </div>
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
          {filteredOptions.length > 0 ? filteredOptions.map(o => (
            <div 
              key={o.id} 
              className={`px-4 py-2 hover:bg-blue-50 cursor-pointer text-gray-700 ${value === o.id ? 'bg-blue-50 font-medium' : ''}`}
              onClick={() => {
                onChange(o.id);
                setSearchTerm('');
                setIsOpen(false);
              }}
            >
              {o.name}
            </div>
          )) : (
            <div className="px-4 py-2 text-gray-500 text-sm">Không tìm thấy kết quả</div>
          )}
        </div>
      )}
    </div>
  );
}

function AddThuModal({ onClose, currentUser, customers, paymentCategories, financeCategories, initialData }: any) {
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().split('T')[0]);
  const [customerId, setCustomerId] = useState(initialData?.customerId || '');
  const [paymentCategoryId, setPaymentCategoryId] = useState(initialData?.paymentCategoryId || '');
  const [amount, setAmount] = useState(initialData?.paidAmount?.toString() || '');
  const [executor, setExecutor] = useState(initialData?.executor || currentUser.name);
  const [note, setNote] = useState(initialData?.note || '');

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !paymentCategoryId) {
      alert("Vui lòng chọn công trình và hạng mục thu");
      return;
    }
    const tx: CustomerTransaction = {
      id: initialData?.id || Date.now().toString(),
      companyId: currentUser.companyId,
      customerId,
      paymentCategoryId,
      date,
      purchaseAmount: initialData?.purchaseAmount || 0, // Keep existing if editing
      paidAmount: Number(amount) || 0,
      executor,
      note,
      createdAt: initialData?.createdAt || new Date().toISOString(),
      createdBy: initialData?.createdBy || currentUser.id
    };
    if (initialData) await apiUpdateCustomerTransaction(tx);
    else await apiAddCustomerTransaction(tx);
    onClose();
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    const cat: FinanceCategory = {
      id: Date.now().toString(),
      companyId: currentUser.companyId,
      name: newCategoryName.trim(),
      type: 'THU',
      createdAt: new Date().toISOString()
    };
    await apiAddFinanceCategory(cat);
    setPaymentCategoryId(cat.id);
    setShowAddCategory(false);
    setNewCategoryName('');
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <h3 className="font-bold text-lg text-gray-900">{initialData ? 'Sửa Thu' : 'Thêm Thu'}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-200 rounded-full transition-all">
            <IconX className="w-6 h-6" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <form id="thu-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ngày</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500" required />
            </div>
            <CurrencyInput label="Số tiền" value={amount} onChange={setAmount} required={true} />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hạng mục thu</label>
              <div className="flex gap-2">
                <select value={paymentCategoryId} onChange={e => setPaymentCategoryId(e.target.value)} className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500" required>
                  <option value="">-- Chọn hạng mục --</option>
                  <optgroup label="Danh mục thanh toán (Công trình)">
                    {paymentCategories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </optgroup>
                  <optgroup label="Hạng mục độc lập (Tài chính)">
                    {financeCategories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </optgroup>
                </select>
                <button type="button" onClick={() => setShowAddCategory(!showAddCategory)} className="px-3 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 hover:bg-blue-100"><IconPlus className="w-5 h-5" /></button>
              </div>
              {showAddCategory && (
                <div className="mt-2 flex gap-2">
                  <input type="text" placeholder="Tên hạng mục mới..." value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500" />
                  <button type="button" onClick={handleAddCategory} className="bg-blue-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Lưu</button>
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tên công trình</label>
              <SearchableSelect 
                options={[{id: '', name: '-- Chọn công trình --'}, ...customers]}
                value={customerId}
                onChange={setCustomerId}
                placeholder="-- Chọn công trình --"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Người thực hiện</label>
              <input type="text" value={executor} onChange={e => setExecutor(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nội dung</label>
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500"></textarea>
            </div>
          </form>
        </div>
        <div className="p-4 border-t border-gray-100 shrink-0 bg-white">
          <button type="submit" form="thu-form" className="w-full bg-green-600 text-white font-bold py-3 rounded-xl hover:bg-green-700 transition-colors">
            {initialData ? 'Cập Nhật Thu' : 'Lưu Thu'}
          </button>
        </div>
      </div>
    </div>
  );
}

type ChiExpenseMode = 'PARTNER_MATERIAL' | 'PROJECT_DIRECT' | 'COMPANY_GENERAL' | 'PARTNER_DEBT';

function SingleGroupCategorySelect({
  mode,
  products,
  financeCategories,
  value,
  onChange,
  onEdit,
  onDelete
}: {
  mode: ChiExpenseMode;
  products: any[];
  financeCategories: any[];
  value: string;
  onChange: (val: string) => void;
  onEdit: (cat: any) => void;
  onDelete: (id: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  const isPartnerMaterial = mode === 'PARTNER_MATERIAL';
  const sourceList = isPartnerMaterial ? products : financeCategories;
  const selectedItem = sourceList.find((item: any) => item.id === value);
  const placeholderText = isPartnerMaterial ? '-- Chọn vật tư / hàng hóa đối tác --' : '-- Chọn hạng mục chi --';
  const filteredList = sourceList.filter((item: any) =>
    item.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="relative flex-1 min-w-0" ref={wrapperRef}>
      <div
        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus-within:border-blue-500 bg-white flex items-center justify-between cursor-pointer min-h-[46px]"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className={`truncate pr-4 ${selectedItem ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
          {selectedItem ? selectedItem.name : placeholderText}
        </div>
        <svg className="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
        </svg>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl max-h-64 flex flex-col overflow-hidden">
          <div className="p-2 bg-gray-50 border-b border-gray-100 shrink-0">
            <input
              autoFocus
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Tìm nhanh hạng mục..."
              className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-sm bg-white outline-none focus:border-blue-500"
            />
          </div>
          <ul className="overflow-y-auto flex-1">
            <li
              className="px-4 py-2 hover:bg-gray-50 cursor-pointer text-gray-500 italic text-sm border-b border-gray-100"
              onClick={() => {
                onChange('');
                setSearchTerm('');
                setIsOpen(false);
              }}
            >
              {placeholderText}
            </li>

            {filteredList.length > 0 ? (
              filteredList.map((item: any) => (
                <li
                  key={item.id}
                  className={`px-4 py-2.5 hover:bg-blue-50 flex items-center justify-between group ${
                    value === item.id ? 'bg-blue-50 font-semibold text-blue-700' : 'text-gray-900'
                  }`}
                >
                  <div
                    className="flex-1 cursor-pointer text-sm truncate"
                    onClick={() => {
                      onChange(item.id);
                      setSearchTerm('');
                      setIsOpen(false);
                    }}
                  >
                    {item.name}
                  </div>
                  {!isPartnerMaterial && (
                    <div className="flex gap-1 ml-2 shrink-0">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onEdit(item);
                          setIsOpen(false);
                        }}
                        className="p-1 rounded bg-yellow-50 text-yellow-600 hover:bg-yellow-100"
                        title="Sửa"
                      >
                        <IconEdit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          if (window.confirm('Bạn có chắc chắn muốn xóa hạng mục này?')) {
                            onDelete(item.id);
                          }
                        }}
                        className="p-1 rounded bg-red-50 text-red-600 hover:bg-red-100"
                        title="Xóa"
                      >
                        <IconTrash className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))
            ) : (
              <li className="px-4 py-3 text-sm text-gray-500">
                {isPartnerMaterial
                  ? 'Chưa có vật tư nào (thêm tại tab Đối tác -> Danh mục hàng hóa)'
                  : 'Chưa có hạng mục nào (bấm nút + bên cạnh để thêm)'}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function AddChiModal({
  onClose,
  currentUser,
  customers,
  partners,
  products,
  financeCategories,
  partnerTransactions = [],
  initialData
}: any) {
  const detectInitialMode = (): ChiExpenseMode => {
    if (!initialData) return 'PARTNER_MATERIAL';
    if (products.some((p: any) => p.id === initialData.productId)) return 'PARTNER_MATERIAL';
    if (!initialData.customerId && initialData.partnerId && (initialData.paidAmount || 0) > 0 && (initialData.purchaseAmount || 0) === 0) {
      return 'PARTNER_DEBT';
    }
    if (initialData.partnerId && (initialData.purchaseAmount || 0) > 0) {
      return 'PARTNER_MATERIAL';
    }
    if (initialData.customerId) return 'PROJECT_DIRECT';
    return 'COMPANY_GENERAL';
  };

  const [expenseMode, setExpenseMode] = useState<ChiExpenseMode>(detectInitialMode);
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState((initialData?.purchaseAmount || initialData?.paidAmount)?.toString() || '');
  const [productId, setProductId] = useState(initialData?.productId || '');
  const [customerId, setCustomerId] = useState(initialData?.customerId || '');
  const [partnerId, setPartnerId] = useState(initialData?.partnerId || '');
  const [content, setContent] = useState(initialData?.content || initialData?.note || '');
  const [executor, setExecutor] = useState(initialData?.executor || currentUser.name);
  const [isPaidDirectly, setIsPaidDirectly] = useState(() => {
    if (initialData?.purchaseAmount > 0 && initialData?.paidAmount === initialData?.purchaseAmount) return true;
    return false;
  });

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingFinanceCategory, setEditingFinanceCategory] = useState<FinanceCategory | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');

  const handleSwitchMode = (nextMode: ChiExpenseMode) => {
    setExpenseMode(nextMode);
    setShowAddCategory(false);
    setEditingFinanceCategory(null);

    const wasPartnerMat = expenseMode === 'PARTNER_MATERIAL';
    const nextIsPartnerMat = nextMode === 'PARTNER_MATERIAL';
    if (wasPartnerMat !== nextIsPartnerMat) {
      setProductId('');
    }
    if (nextMode === 'PROJECT_DIRECT') {
      setPartnerId('');
    } else if (nextMode === 'COMPANY_GENERAL') {
      setCustomerId('');
      setPartnerId('');
    } else if (nextMode === 'PARTNER_DEBT') {
      setCustomerId('');
    }
  };

  // Tính công nợ hiện tại của đối tác đang chọn (dành cho mục Trả nợ Đối tác)
  const selectedPartnerDebt = (() => {
    if (!partnerId) return 0;
    const p = partners.find((x: Partner) => x.id === partnerId);
    if (!p) return 0;
    const txs = partnerTransactions.filter((t: PartnerTransaction) => t.partnerId === partnerId && t.id !== initialData?.id);
    const totalBuy = txs.reduce((s: number, t: PartnerTransaction) => s + (t.purchaseAmount || 0), 0);
    const totalPaid = txs.reduce((s: number, t: PartnerTransaction) => s + (t.paidAmount || 0), 0);
    return (p.initialDebt || 0) + totalBuy - totalPaid;
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount) || 0;
    if (numAmount <= 0) {
      alert('Vui lòng nhập số tiền lớn hơn 0.');
      return;
    }

    if (!productId) {
      alert(expenseMode === 'PARTNER_MATERIAL' ? 'Vui lòng chọn vật tư / hàng hóa đối tác.' : 'Vui lòng chọn hạng mục chi.');
      return;
    }

    if (expenseMode === 'PARTNER_MATERIAL' && !partnerId) {
      alert('Mục "Vật tư đối tác" bắt buộc chọn Đối Tác (Nhà cung cấp).');
      return;
    }

    if (expenseMode === 'PROJECT_DIRECT' && !customerId) {
      alert('Mục "Chi trực tiếp Công trình" bắt buộc chọn Tên Công Trình.');
      return;
    }

    if (expenseMode === 'PARTNER_DEBT' && !partnerId) {
      alert('Mục "Trả nợ Đối tác" bắt buộc chọn Đối Tác cần thanh toán.');
      return;
    }

    let finalCustomerId = '';
    let finalPartnerId = '';
    let finalPurchaseAmount = 0;
    let finalPaidAmount = 0;

    if (expenseMode === 'PARTNER_MATERIAL') {
      finalCustomerId = customerId;
      finalPartnerId = partnerId;
      finalPurchaseAmount = numAmount;
      if (isPaidDirectly) {
        finalPaidAmount = numAmount;
      } else {
        const wasProductCategory = products.some((p: any) => p.id === initialData?.productId);
        finalPaidAmount =
          wasProductCategory && initialData?.paidAmount !== initialData?.purchaseAmount
            ? initialData?.paidAmount || 0
            : 0;
      }
    } else if (expenseMode === 'PROJECT_DIRECT') {
      finalCustomerId = customerId;
      finalPartnerId = '';
      finalPurchaseAmount = numAmount;
      finalPaidAmount = 0;
    } else if (expenseMode === 'COMPANY_GENERAL') {
      finalCustomerId = '';
      finalPartnerId = '';
      finalPurchaseAmount = numAmount;
      finalPaidAmount = 0;
    } else if (expenseMode === 'PARTNER_DEBT') {
      finalCustomerId = '';
      finalPartnerId = partnerId;
      finalPurchaseAmount = 0;
      finalPaidAmount = numAmount;
    }

    const tx: PartnerTransaction = {
      id: initialData?.id || Date.now().toString(),
      companyId: currentUser.companyId,
      partnerId: finalPartnerId,
      productId,
      customerId: finalCustomerId,
      content,
      executor,
      date,
      quantity: initialData?.quantity || 1,
      purchaseAmount: finalPurchaseAmount,
      paidAmount: finalPaidAmount,
      note: content,
      createdAt: initialData?.createdAt || new Date().toISOString(),
      createdBy: initialData?.createdBy || currentUser.id
    };

    if (initialData) await apiUpdatePartnerTransaction(tx);
    else await apiAddPartnerTransaction(tx);
    onClose();
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    const cat: FinanceCategory = {
      id: Date.now().toString(),
      companyId: currentUser.companyId,
      name: newCategoryName.trim(),
      type: 'CHI',
      createdAt: new Date().toISOString()
    };
    await apiAddFinanceCategory(cat);
    setProductId(cat.id);
    setShowAddCategory(false);
    setNewCategoryName('');
  };

  const modeCards: {
    id: ChiExpenseMode;
    title: string;
    subtitle: string;
    activeStyle: string;
  }[] = [
    {
      id: 'PARTNER_MATERIAL',
      title: 'Vật tư đối tác',
      subtitle: 'Cho Công trình hoặc Xưởng chung',
      activeStyle: 'border-orange-500 bg-orange-50 text-orange-900 ring-2 ring-orange-200'
    },
    {
      id: 'PROJECT_DIRECT',
      title: 'Chi trực tiếp Công trình',
      subtitle: 'Chi phí CT không qua đối tác',
      activeStyle: 'border-blue-500 bg-blue-50 text-blue-900 ring-2 ring-blue-200'
    },
    {
      id: 'COMPANY_GENERAL',
      title: 'Chi chung Công ty',
      subtitle: 'Điện nước, văn phòng, chi khác',
      activeStyle: 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200'
    },
    {
      id: 'PARTNER_DEBT',
      title: 'Trả nợ Đối tác',
      subtitle: 'Thanh toán công nợ nhà cung cấp',
      activeStyle: 'border-purple-500 bg-purple-50 text-purple-900 ring-2 ring-purple-200'
    }
  ];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200 flex flex-col max-h-[92vh] pb-safe">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <div>
            <h3 className="font-bold text-lg text-gray-900">{initialData ? 'Sửa Phiếu Chi' : 'Thêm Phiếu Chi'}</h3>
            <p className="text-xs text-gray-500">Chọn đúng loại chi bên dưới để hiển thị trường nhập phù hợp</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-200 rounded-full transition-all">
            <IconX className="w-6 h-6" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* 4 Nút chọn nhanh Loại Chi */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Loại phiếu chi
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {modeCards.map(card => {
                const isActive = expenseMode === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleSwitchMode(card.id)}
                    className={`text-left p-3 rounded-xl border transition-all ${
                      isActive
                        ? card.activeStyle
                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="font-bold text-sm leading-snug">{card.title}</div>
                    <div className={`text-[11px] mt-0.5 ${isActive ? 'opacity-85' : 'text-gray-400'}`}>
                      {card.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form id="chi-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ngày chi</label>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500"
                  required
                />
              </div>
              <CurrencyInput label="Số tiền *" value={amount} onChange={setAmount} required={true} />
            </div>

            {/* Nếu là Trả nợ Đối tác: Đưa Chọn Đối Tác lên ngay dưới Số tiền kèm hiển thị Công nợ hiện tại */}
            {expenseMode === 'PARTNER_DEBT' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Chọn Đối Tác cần trả nợ <span className="text-red-500">*</span>
                </label>
                <SearchableSelect
                  options={[{ id: '', name: '-- Chọn đối tác --' }, ...partners]}
                  value={partnerId}
                  onChange={setPartnerId}
                  placeholder="-- Chọn đối tác --"
                />
                {partnerId && (
                  <div className="mt-2 flex items-center justify-between bg-purple-50 border border-purple-200 rounded-xl px-3.5 py-2 text-xs sm:text-sm">
                    <span className="text-purple-900">
                      Công nợ hiện tại:{' '}
                      <strong className={selectedPartnerDebt > 0 ? 'text-red-600' : 'text-emerald-600'}>
                        {new Intl.NumberFormat('vi-VN').format(selectedPartnerDebt)} đ
                      </strong>
                    </span>
                    {selectedPartnerDebt > 0 && (
                      <button
                        type="button"
                        onClick={() => setAmount(selectedPartnerDebt.toString())}
                        className="text-xs font-semibold bg-purple-600 text-white px-2.5 py-1 rounded-lg hover:bg-purple-700 transition-colors"
                      >
                        Điền toàn bộ nợ
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Hạng mục chi (Tự lọc đúng nhóm theo Loại phiếu chi) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {expenseMode === 'PARTNER_MATERIAL' ? 'Danh mục hàng hóa (Đối tác)' : 'Hạng mục chi'}{' '}
                <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2 relative">
                <SingleGroupCategorySelect
                  mode={expenseMode}
                  products={products}
                  financeCategories={financeCategories}
                  value={productId}
                  onChange={val => {
                    setProductId(val);
                    setEditingFinanceCategory(null);
                  }}
                  onEdit={cat => {
                    setEditingFinanceCategory(cat);
                    setEditingCategoryName(cat.name);
                  }}
                  onDelete={async id => {
                    await apiDeleteFinanceCategory(id);
                    if (productId === id) setProductId('');
                  }}
                />
                {expenseMode !== 'PARTNER_MATERIAL' && (
                  <button
                    type="button"
                    onClick={() => setShowAddCategory(!showAddCategory)}
                    title="Thêm hạng mục chi mới"
                    className="px-3 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 hover:bg-blue-100"
                  >
                    <IconPlus className="w-5 h-5" />
                  </button>
                )}
              </div>

              {showAddCategory && expenseMode !== 'PARTNER_MATERIAL' && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    placeholder="Tên hạng mục chi mới..."
                    value={newCategoryName}
                    onChange={e => setNewCategoryName(e.target.value)}
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="bg-blue-600 text-white px-3.5 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
                  >
                    Lưu
                  </button>
                </div>
              )}

              {editingFinanceCategory && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    placeholder="Đổi tên hạng mục..."
                    value={editingCategoryName}
                    onChange={e => setEditingCategoryName(e.target.value)}
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-yellow-500"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (editingCategoryName.trim()) {
                        await apiUpdateFinanceCategory({
                          ...editingFinanceCategory,
                          name: editingCategoryName.trim()
                        });
                        setEditingFinanceCategory(null);
                      }
                    }}
                    className="bg-yellow-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-yellow-700"
                  >
                    Cập nhật
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingFinanceCategory(null)}
                    className="bg-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-300"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>

            {/* Tên Công Trình: Bắt buộc với "Chi trực tiếp CT", tùy chọn (để trống = Xưởng chung) với "Vật tư đối tác" */}
            {(expenseMode === 'PARTNER_MATERIAL' || expenseMode === 'PROJECT_DIRECT') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tên Công Trình{' '}
                  {expenseMode === 'PROJECT_DIRECT' ? (
                    <span className="text-red-500">*</span>
                  ) : (
                    <span className="text-xs font-normal text-gray-500">
                      (Để "Dùng chung Xưởng" nếu phân bổ nhiều CT)
                    </span>
                  )}
                </label>
                <SearchableSelect
                  options={
                    expenseMode === 'PARTNER_MATERIAL'
                      ? [{ id: '', name: '-- Dùng chung Xưởng (Nhiều công trình) --' }, ...customers]
                      : [{ id: '', name: '-- Chọn công trình --' }, ...customers]
                  }
                  value={customerId}
                  onChange={setCustomerId}
                  placeholder={
                    expenseMode === 'PARTNER_MATERIAL'
                      ? '-- Dùng chung Xưởng (Nhiều công trình) --'
                      : '-- Chọn công trình --'
                  }
                />
              </div>
            )}

            {/* Chọn Đối Tác cho mục "Vật tư đối tác" (kèm ô tích Đã thanh toán) */}
            {expenseMode === 'PARTNER_MATERIAL' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Chọn Đối Tác <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                  <div className="flex-1">
                    <SearchableSelect
                      options={[{ id: '', name: '-- Chọn đối tác --' }, ...partners]}
                      value={partnerId}
                      onChange={setPartnerId}
                      placeholder="-- Chọn đối tác --"
                    />
                  </div>
                  {partnerId && (
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer select-none bg-orange-50 border border-orange-200 px-3.5 py-2.5 rounded-xl shrink-0">
                      <input
                        type="checkbox"
                        checked={isPaidDirectly}
                        onChange={e => setIsPaidDirectly(e.target.checked)}
                        className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500"
                      />
                      Đã thanh toán ngay
                    </label>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nội dung</label>
                <input
                  type="text"
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  placeholder="Ghi chú nội dung chi..."
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Người thực hiện</label>
                <input
                  type="text"
                  value={executor}
                  onChange={e => setExecutor(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </form>
        </div>

        <div className="p-4 border-t border-gray-100 shrink-0 bg-white">
          <button
            type="submit"
            form="chi-form"
            className="w-full bg-orange-600 text-white font-bold py-3 rounded-xl hover:bg-orange-700 transition-colors shadow-sm"
          >
            {initialData ? 'Cập Nhật Phiếu Chi' : 'Lưu Phiếu Chi'}
          </button>
        </div>
      </div>
    </div>
  );
}

function MetricFormulaModal({
  metric,
  onClose,
  formatCurrency,
  stats
}: {
  metric: 'DOANH_THU' | 'GIA_TRI_HD' | 'LOI_NHUAN' | 'TON_KHO';
  onClose: () => void;
  formatCurrency: (val: number) => string;
  stats: {
    tongDoanhThu: number;
    totalOverallThu: number;
    totalRealExpense: number;
    totalOutflow: number;
    totalProjectRealChi: number;
    totalWorkshopChi: number;
    totalCompanyGenChi: number;
    totalInventoryValue: number;
    totalGiaTriHD: number;
    totalLoiNhuan: number;
    projectsCount: number;
    inventoryItemsCount: number;
  };
}) {
  const headerTheme =
    metric === 'DOANH_THU'
      ? 'from-emerald-500 to-green-600'
      : metric === 'GIA_TRI_HD'
      ? 'from-blue-500 to-blue-600'
      : metric === 'LOI_NHUAN'
      ? 'from-indigo-500 to-indigo-600'
      : 'from-amber-500 to-orange-500';

  const title =
    metric === 'DOANH_THU'
      ? 'Tổng Doanh Thu (Tiền Sạch Cầm Về)'
      : metric === 'GIA_TRI_HD'
      ? 'Tổng Giá Trị HĐ (Hiệu Chỉnh)'
      : metric === 'LOI_NHUAN'
      ? 'Tổng Lợi Nhuận (Dự Kiến Theo HĐ)'
      : 'Giá Trị Hàng Tồn Kho';

  const mainValue =
    metric === 'DOANH_THU'
      ? stats.tongDoanhThu
      : metric === 'GIA_TRI_HD'
      ? stats.totalGiaTriHD
      : metric === 'LOI_NHUAN'
      ? stats.totalLoiNhuan
      : stats.totalInventoryValue;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[60] sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200 flex flex-col max-h-[90vh] pb-safe"
        onClick={e => e.stopPropagation()}
      >
        {/* Colored Header */}
        <div className={`bg-gradient-to-r ${headerTheme} p-4 sm:p-5 text-white flex items-start justify-between gap-3 shrink-0`}>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-white/80 mb-0.5">
              Công thức & Giải thích chỉ số
            </div>
            <h3 className="font-bold text-lg sm:text-xl leading-snug">{title}</h3>
            <div className="text-2xl sm:text-3xl font-black mt-1">
              {formatCurrency(mainValue)} đ
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors shrink-0"
          >
            <IconX className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-sm text-gray-700">
          {metric === 'DOANH_THU' && (
            <>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  1. Công thức tính (Tiền thật cầm về — không tính hàng tồn kho)
                </h4>
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-center font-bold text-emerald-950 text-sm sm:text-base">
                  Tổng Doanh Thu = Tổng Thực Thu − Tổng Chi Phí Đã Bỏ Ra
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  2. Phép tính tự động theo số liệu hiện tại
                </h4>
                <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden">
                  <div className="px-3.5 py-2.5 flex justify-between items-center bg-white">
                    <span>(+) Tổng Thực Thu (khách đã thanh toán)</span>
                    <span className="font-bold text-green-600">+{formatCurrency(stats.totalOverallThu)} đ</span>
                  </div>
                  <div className="px-3.5 py-2.5 bg-gray-50/70 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span>(−) Tổng Chi Phí Đã Bỏ Ra</span>
                      <span className="font-bold text-orange-600">
                        −{formatCurrency(stats.totalOutflow)} đ
                      </span>
                    </div>
                    <div className="pl-3 border-l-2 border-orange-200 text-xs text-gray-500 space-y-1">
                      <div className="flex justify-between">
                        <span>• Chi các Công trình (chỉ tính vật tư đã xuất dùng):</span>
                        <span className="font-medium text-gray-700">{formatCurrency(stats.totalProjectRealChi)} đ</span>
                      </div>
                      <div className="flex justify-between">
                        <span>• Vật tư Xưởng chung (gỗ tự nhiên, vật tư phụ...):</span>
                        <span className="font-medium text-gray-700">{formatCurrency(stats.totalWorkshopChi)} đ</span>
                      </div>
                      <div className="flex justify-between">
                        <span>• Chi chung Công ty (điện nước, văn phòng...):</span>
                        <span className="font-medium text-gray-700">{formatCurrency(stats.totalCompanyGenChi)} đ</span>
                      </div>
                      <div className="flex justify-between text-amber-800 font-medium pt-0.5">
                        <span>• Tiền vốn mua hàng còn nằm trong Kho (chưa bán):</span>
                        <span>{formatCurrency(stats.totalInventoryValue)} đ</span>
                      </div>
                    </div>
                  </div>
                  <div className="px-3.5 py-3 flex justify-between items-center bg-emerald-50 font-bold text-emerald-950">
                    <span>(=) Tiền thật cầm về (Chưa tính hàng tồn kho)</span>
                    <span className="text-base text-emerald-700">{formatCurrency(stats.tongDoanhThu)} đ</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  3. Giải thích ý nghĩa
                </h4>
                <ul className="list-disc list-outside ml-4 space-y-1.5 text-gray-600 leading-relaxed text-xs sm:text-sm">
                  <li>
                    Thể hiện <strong>số tiền mặt thực tế công ty cầm về</strong> sau khi lấy tổng số tiền khách đã thanh toán trừ hết toàn bộ chi phí vận hành và tiền vốn đã bỏ ra mua hàng.
                  </li>
                  <li>
                    <strong>Vì sao trừ cả giá trị Tồn kho:</strong> Khi nhập kho, hệ thống chưa tính ngay vào chi phí công trình mà chỉ trừ dần khi xuất dùng. Phần hàng còn nằm trong kho là tiền vốn đã chi ra nhưng chưa bán thu tiền về, nên được tính vào <em>Tổng Chi Phí Đã Bỏ Ra</em> để phản ánh đúng lượng tiền thật đang nắm giữ.
                  </li>
                  <li>
                    <strong>Không bị trừ trùng lặp:</strong> Các lệnh <em>Trả nợ đối tác</em> không bị trừ lại lần hai (vì chi phí vật tư đã ghi nhận lúc lấy hàng); khi hàng trong kho được xuất bán và thu tiền từ khách, <em>Tổng Thực Thu</em> tăng lên đồng thời vốn tồn kho giảm xuống giúp tiền thật cầm về tự động tăng tương ứng.
                  </li>
                </ul>
              </div>
            </>
          )}

          {metric === 'GIA_TRI_HD' && (
            <>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  1. Công thức tính
                </h4>
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-center font-bold text-blue-950 text-sm sm:text-base">
                  Tổng Giá Trị HĐ = Tổng cộng Giá trị hiệu chỉnh của các công trình
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  2. Phép tính tự động theo số liệu hiện tại
                </h4>
                <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden">
                  <div className="px-3.5 py-2.5 flex justify-between items-center bg-white">
                    <span>Số lượng công trình đang tổng hợp</span>
                    <span className="font-bold text-gray-900">{stats.projectsCount} công trình</span>
                  </div>
                  <div className="px-3.5 py-3 flex justify-between items-center bg-blue-50 font-bold text-blue-950">
                    <span>(=) Tổng Giá Trị HĐ (Hiệu chỉnh)</span>
                    <span className="text-base text-blue-700">{formatCurrency(stats.totalGiaTriHD)} đ</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  3. Giải thích ý nghĩa
                </h4>
                <ul className="list-disc list-outside ml-4 space-y-1.5 text-gray-600 leading-relaxed text-xs sm:text-sm">
                  <li>
                    Nếu công trình đã được cập nhật <strong>Giá trị Thực Tế (Giá trị TT)</strong> quyết toán tại mục Công trình thì hệ thống ưu tiên lấy theo con số thực tế đó.
                  </li>
                  <li>
                    Nếu chưa nhập Giá trị Thực Tế, hệ thống tự động tính bằng <strong>Giá trị HĐ ban đầu cộng với các khoản phát sinh mua thêm</strong> của khách hàng.
                  </li>
                  <li>
                    Chỉ số này phản ánh tổng quy mô doanh số ký kết trên hệ thống (bao gồm cả phần tiền khách đã trả và phần công nợ khách hàng chưa thanh toán).
                  </li>
                </ul>
              </div>
            </>
          )}

          {metric === 'LOI_NHUAN' && (
            <>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  1. Công thức tính
                </h4>
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 text-center font-bold text-indigo-950 text-sm sm:text-base">
                  Tổng Lợi Nhuận = Tổng Giá Trị HĐ (Hiệu chỉnh) − Tổng Chi Phí Đã Bỏ Ra
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  2. Phép tính tự động theo số liệu hiện tại
                </h4>
                <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden">
                  <div className="px-3.5 py-2.5 flex justify-between items-center bg-white">
                    <span>(+) Tổng Giá Trị HĐ ({stats.projectsCount} công trình)</span>
                    <span className="font-bold text-blue-600">+{formatCurrency(stats.totalGiaTriHD)} đ</span>
                  </div>
                  <div className="px-3.5 py-2.5 bg-gray-50/70 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span>(−) Tổng Chi Phí Đã Bỏ Ra</span>
                      <span className="font-bold text-orange-600">
                        −{formatCurrency(stats.totalOutflow)} đ
                      </span>
                    </div>
                    <div className="pl-3 border-l-2 border-orange-200 text-xs text-gray-500 space-y-1">
                      <div className="flex justify-between">
                        <span>• Chi các Công trình (chỉ tính vật tư đã xuất dùng):</span>
                        <span className="font-medium text-gray-700">{formatCurrency(stats.totalProjectRealChi)} đ</span>
                      </div>
                      <div className="flex justify-between">
                        <span>• Vật tư Xưởng chung (gỗ tự nhiên, vật tư phụ...):</span>
                        <span className="font-medium text-gray-700">{formatCurrency(stats.totalWorkshopChi)} đ</span>
                      </div>
                      <div className="flex justify-between">
                        <span>• Chi chung Công ty (điện nước, văn phòng...):</span>
                        <span className="font-medium text-gray-700">{formatCurrency(stats.totalCompanyGenChi)} đ</span>
                      </div>
                      <div className="flex justify-between text-amber-800 font-medium pt-0.5">
                        <span>• Tiền vốn mua hàng còn nằm trong Kho (chưa bán):</span>
                        <span>{formatCurrency(stats.totalInventoryValue)} đ</span>
                      </div>
                    </div>
                  </div>
                  <div className="px-3.5 py-3 flex justify-between items-center bg-indigo-50 font-bold text-indigo-950">
                    <span>(=) Tổng Lợi Nhuận đạt được theo HĐ</span>
                    <span className="text-base text-indigo-700">{formatCurrency(stats.totalLoiNhuan)} đ</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  3. Giải thích ý nghĩa
                </h4>
                <ul className="list-disc list-outside ml-4 space-y-1.5 text-gray-600 leading-relaxed text-xs sm:text-sm">
                  <li>
                    Thể hiện <strong>tổng lợi nhuận ròng trên hệ thống mà công ty sẽ đạt được</strong> khi thu hồi đủ toàn bộ giá trị hợp đồng hiệu chỉnh và trừ đi mọi chi phí đã bỏ ra.
                  </li>
                  <li>
                    <strong>Mối liên hệ với Tổng Doanh Thu:</strong> Hai chỉ số dùng chung một phần <em>Tổng Chi Phí Đã Bỏ Ra</em>, chỉ khác nhau ở đầu vào: <em>Tổng Doanh Thu</em> lấy số tiền mặt đã thu thật, còn <em>Tổng Lợi Nhuận</em> lấy tổng giá trị hợp đồng (gồm cả phần khách hàng còn nợ chưa thanh toán).
                  </li>
                  <li>
                    Khi khách hàng thanh toán dứt điểm toàn bộ công nợ trên hợp đồng, chỉ số <strong>Tổng Doanh Thu</strong> và <strong>Tổng Lợi Nhuận</strong> sẽ cân bằng nhau.
                  </li>
                </ul>
              </div>
            </>
          )}

          {metric === 'TON_KHO' && (
            <>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  1. Công thức tính
                </h4>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-center font-bold text-amber-950 text-sm sm:text-base">
                  Tồn Kho = ∑ (Tổng SL Nhập − Tổng SL Xuất) × Đơn giá nhập gần nhất
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  2. Phép tính tự động theo số liệu hiện tại
                </h4>
                <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden">
                  <div className="px-3.5 py-2.5 flex justify-between items-center bg-white">
                    <span>Tổng số mặt hàng quản lý trong Kho</span>
                    <span className="font-bold text-gray-900">{stats.inventoryItemsCount} mặt hàng</span>
                  </div>
                  <div className="px-3.5 py-3 flex justify-between items-center bg-amber-50 font-bold text-amber-950">
                    <span>(=) Tổng Giá Trị Tiền Hàng Đang Tồn Kho</span>
                    <span className="text-base text-amber-700">{formatCurrency(stats.totalInventoryValue)} đ</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  3. Giải thích ý nghĩa
                </h4>
                <ul className="list-disc list-outside ml-4 space-y-1.5 text-gray-600 leading-relaxed text-xs sm:text-sm">
                  <li>
                    Là tổng giá trị tiền vốn đang nằm dưới dạng hàng hóa, vật tư, thiết bị còn lưu giữ trong mục <strong>Kho</strong> (chưa xuất dùng cho công trình hoặc chưa bán ra).
                  </li>
                  <li>
                    Mỗi khi thực hiện <strong>Xuất Hàng</strong> cho một công trình, giá trị <strong>Tồn Kho</strong> tự động giảm tương ứng và chuyển sang chi phí vật tư của công trình đó.
                  </li>
                </ul>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 bg-gray-50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-gray-900 hover:bg-gray-800 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}

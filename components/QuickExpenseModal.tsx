import React, { useState, useEffect, useRef } from 'react';
import { User, Customer, Partner, Product, FinanceCategory, PartnerTransaction } from '../types';
import { 
  subscribeToCustomers, 
  subscribeToPartners,
  subscribeToProducts,
  subscribeToFinanceCategories,
  subscribeToPartnerTransactions,
  apiAddPartnerTransaction,
  apiAddFinanceCategory,
  apiUpdateFinanceCategory,
  apiDeleteFinanceCategory
} from '../services/storageService';
import { IconX, IconDollarSign, IconPlus, IconEdit, IconTrash, IconAlert } from './Icons';

type ChiExpenseMode = 'PARTNER_MATERIAL' | 'PROJECT_DIRECT' | 'COMPANY_GENERAL' | 'PARTNER_DEBT';

function removeVietnameseTones(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function matchesQuery(text: string | undefined | null, query: string): boolean {
  if (!query.trim()) return true;
  if (!text) return false;
  const qLower = query.toLowerCase().trim();
  const qNorm = removeVietnameseTones(qLower);
  return text.toLowerCase().includes(qLower) || removeVietnameseTones(text).includes(qNorm);
}

/* Dropdown chọn Công trình / Đối tác tối ưu cuộn cảm ứng trên điện thoại */
function MobileSearchableSelect({ 
  options, 
  value, 
  onChange, 
  placeholder,
  emptyOptionLabel
}: { 
  options: { id: string; name: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  emptyOptionLabel: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent | TouchEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const selectedOption = options.find(o => o.id === value);
  const filteredOptions = options.filter(o => matchesQuery(o.name, searchTerm));

  return (
    <div className="relative" ref={wrapperRef}>
      <div
        onClick={() => setIsOpen(true)}
        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus-within:border-blue-500 bg-white flex items-center justify-between min-h-[46px] cursor-pointer"
      >
        {isOpen ? (
          <input
            autoFocus
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Tìm kiếm..."
            className="w-full outline-none bg-transparent text-sm text-gray-900"
          />
        ) : (
          <div className={`truncate pr-2 text-sm ${selectedOption ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
            {selectedOption ? selectedOption.name : placeholder}
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0">
          {value && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onChange('');
                setSearchTerm('');
                setIsOpen(false);
              }}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
              title="Bỏ chọn"
            >
              <IconX className="w-3.5 h-3.5" />
            </button>
          )}
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl max-h-56 overflow-y-auto overscroll-contain">
          <div
            onClick={() => {
              onChange('');
              setSearchTerm('');
              setIsOpen(false);
            }}
            className="px-4 py-2.5 text-sm text-gray-500 italic hover:bg-gray-50 border-b border-gray-100 cursor-pointer"
          >
            {emptyOptionLabel}
          </div>
          {filteredOptions.length > 0 ? (
            filteredOptions.map(o => (
              <div
                key={o.id}
                onClick={() => {
                  onChange(o.id);
                  setSearchTerm('');
                  setIsOpen(false);
                }}
                className={`px-4 py-2.5 text-sm cursor-pointer hover:bg-blue-50 ${
                  value === o.id ? 'bg-blue-50 font-semibold text-blue-700' : 'text-gray-800'
                }`}
              >
                {o.name}
              </div>
            ))
          ) : (
            <div className="px-4 py-3 text-sm text-gray-500">Không tìm thấy kết quả</div>
          )}
        </div>
      )}
    </div>
  );
}

/* Dropdown Hạng mục chi tự động lọc theo đúng Loại phiếu chi đang chọn */
function MobileModeCategorySelect({
  mode,
  products,
  financeCategories,
  value,
  onChange,
  onEdit,
  onDelete
}: {
  mode: ChiExpenseMode;
  products: Product[];
  financeCategories: FinanceCategory[];
  value: string;
  onChange: (val: string) => void;
  onEdit: (cat: FinanceCategory) => void;
  onDelete: (id: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent | TouchEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const isPartnerMaterial = mode === 'PARTNER_MATERIAL';
  const sourceList: { id: string; name: string }[] = isPartnerMaterial ? products : financeCategories;
  const selectedItem = sourceList.find(item => item.id === value);
  const placeholderText = isPartnerMaterial ? '-- Chọn vật tư đối tác --' : '-- Chọn hạng mục chi --';
  const filteredList = sourceList.filter(item => matchesQuery(item.name, searchTerm));

  return (
    <div className="relative flex-1 min-w-0" ref={wrapperRef}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus-within:border-blue-500 bg-white flex items-center justify-between cursor-pointer min-h-[46px]"
      >
        <div className={`truncate pr-3 text-sm ${selectedItem ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
          {selectedItem ? selectedItem.name : placeholderText}
        </div>
        <svg className="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl max-h-60 flex flex-col overflow-hidden">
          <div className="p-2 border-b border-gray-100 bg-gray-50 shrink-0">
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Tìm nhanh hạng mục..."
              className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-sm bg-white outline-none focus:border-blue-500"
            />
          </div>

          <ul className="overflow-y-auto overscroll-contain flex-1">
            <li
              className="px-4 py-2.5 hover:bg-gray-50 cursor-pointer text-sm text-gray-500 italic border-b border-gray-100"
              onClick={() => {
                onChange('');
                setSearchTerm('');
                setIsOpen(false);
              }}
            >
              {placeholderText}
            </li>

            {filteredList.length > 0 ? (
              filteredList.map(item => (
                <li
                  key={item.id}
                  className={`px-4 py-2.5 hover:bg-blue-50 flex items-center justify-between gap-2 ${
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
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          const cat = financeCategories.find(c => c.id === item.id);
                          if (cat) onEdit(cat);
                          setIsOpen(false);
                        }}
                        className="p-1.5 rounded-lg bg-yellow-50 text-yellow-600 hover:bg-yellow-100"
                        title="Sửa"
                      >
                        <IconEdit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          if (window.confirm('Bạn có chắc chắn muốn xóa hạng mục này?')) {
                            onDelete(item.id);
                          }
                        }}
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                        title="Xóa"
                      >
                        <IconTrash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </li>
              ))
            ) : (
              <li className="px-4 py-3 text-xs text-gray-500">
                {isPartnerMaterial
                  ? 'Chưa có vật tư đối tác nào.'
                  : 'Chưa có hạng mục nào (bấm nút + để thêm).'}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function QuickExpenseModal({ currentUser, onClose }: { currentUser: User; onClose: () => void }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [financeCategories, setFinanceCategories] = useState<FinanceCategory[]>([]);
  const [partnerTransactions, setPartnerTransactions] = useState<PartnerTransaction[]>([]);

  const [expenseMode, setExpenseMode] = useState<ChiExpenseMode>('PARTNER_MATERIAL');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState('');
  const [productId, setProductId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [content, setContent] = useState('');
  const [executor, setExecutor] = useState(currentUser.name);
  const [isPaidDirectly, setIsPaidDirectly] = useState(false);

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingFinanceCategory, setEditingFinanceCategory] = useState<FinanceCategory | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const unsubCustomers = subscribeToCustomers(currentUser.companyId, setCustomers);
    const unsubPartners = subscribeToPartners(currentUser.companyId, setPartners);
    const unsubProducts = subscribeToProducts(currentUser.companyId, setProducts);
    const unsubCategories = subscribeToFinanceCategories(currentUser.companyId, setFinanceCategories);
    const unsubPartnerTx = subscribeToPartnerTransactions(currentUser.companyId, setPartnerTransactions);

    return () => {
      unsubCustomers();
      unsubPartners();
      unsubProducts();
      unsubCategories();
      unsubPartnerTx();
    };
  }, [currentUser.companyId]);

  const chiCategories = financeCategories.filter(c => c.type === 'CHI');

  const handleSwitchMode = (nextMode: ChiExpenseMode) => {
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
    setExpenseMode(nextMode);
    setShowAddCategory(false);
    setEditingFinanceCategory(null);
    setErrorMsg('');
  };

  const selectedPartnerDebt = (() => {
    if (!partnerId) return 0;
    const p = partners.find(x => x.id === partnerId);
    if (!p) return 0;
    const txs = partnerTransactions.filter(t => t.partnerId === partnerId);
    const totalBuy = txs.reduce((s, t) => s + (t.purchaseAmount || 0), 0);
    const totalPaid = txs.reduce((s, t) => s + (t.paidAmount || 0), 0);
    return (p.initialDebt || 0) + totalBuy - totalPaid;
  })();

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

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\./g, '').replace(/,/g, '');
    if (rawValue === '') {
      setAmount('');
      return;
    }
    const num = parseInt(rawValue, 10);
    if (!isNaN(num)) {
      setAmount(num.toString());
    }
  };

  const displayAmount = amount ? new Intl.NumberFormat('vi-VN').format(Number(amount)) : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const numericAmount = Number(amount) || 0;
    if (numericAmount <= 0) {
      setErrorMsg('Vui lòng nhập số tiền hợp lệ lớn hơn 0.');
      return;
    }

    if (!productId) {
      setErrorMsg(
        expenseMode === 'PARTNER_MATERIAL'
          ? 'Vui lòng chọn vật tư đối tác.'
          : 'Vui lòng chọn hạng mục chi.'
      );
      return;
    }

    if (expenseMode === 'PARTNER_MATERIAL' && !partnerId) {
      setErrorMsg('Mục "Vật tư đối tác" bắt buộc chọn Đối Tác (Nhà cung cấp).');
      return;
    }

    if (expenseMode === 'PROJECT_DIRECT' && !customerId) {
      setErrorMsg('Mục "Chi trực tiếp Công trình" bắt buộc chọn Tên Công Trình.');
      return;
    }

    if (expenseMode === 'PARTNER_DEBT' && !partnerId) {
      setErrorMsg('Mục "Trả nợ Đối tác" bắt buộc chọn Đối Tác cần thanh toán.');
      return;
    }

    let finalCustomerId = '';
    let finalPartnerId = '';
    let finalPurchaseAmount = 0;
    let finalPaidAmount = 0;

    if (expenseMode === 'PARTNER_MATERIAL') {
      finalCustomerId = customerId;
      finalPartnerId = partnerId;
      finalPurchaseAmount = numericAmount;
      finalPaidAmount = isPaidDirectly ? numericAmount : 0;
    } else if (expenseMode === 'PROJECT_DIRECT') {
      finalCustomerId = customerId;
      finalPartnerId = '';
      finalPurchaseAmount = numericAmount;
      finalPaidAmount = 0;
    } else if (expenseMode === 'COMPANY_GENERAL') {
      finalCustomerId = '';
      finalPartnerId = '';
      finalPurchaseAmount = numericAmount;
      finalPaidAmount = 0;
    } else if (expenseMode === 'PARTNER_DEBT') {
      finalCustomerId = '';
      finalPartnerId = partnerId;
      finalPurchaseAmount = 0;
      finalPaidAmount = numericAmount;
    }

    setIsSubmitting(true);

    const tx: PartnerTransaction = {
      id: Date.now().toString(),
      companyId: currentUser.companyId,
      partnerId: finalPartnerId,
      productId,
      customerId: finalCustomerId,
      content,
      executor: executor || currentUser.name,
      date,
      quantity: 1,
      purchaseAmount: finalPurchaseAmount,
      paidAmount: finalPaidAmount,
      note: content,
      createdAt: new Date().toISOString(),
      createdBy: currentUser.id
    };

    try {
      await apiAddPartnerTransaction(tx);
      setIsSubmitting(false);
      onClose();
    } catch (error: any) {
      console.error(error);
      setErrorMsg('Lỗi khi lưu: ' + error.message);
      setIsSubmitting(false);
    }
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
      subtitle: 'Cho CT hoặc Xưởng chung',
      activeStyle: 'border-orange-500 bg-orange-50 text-orange-900 ring-2 ring-orange-200'
    },
    {
      id: 'PROJECT_DIRECT',
      title: 'Chi trực tiếp Công trình',
      subtitle: 'Chi CT không qua ĐT',
      activeStyle: 'border-blue-500 bg-blue-50 text-blue-900 ring-2 ring-blue-200'
    },
    {
      id: 'COMPANY_GENERAL',
      title: 'Chi chung Công ty',
      subtitle: 'Điện nước, văn phòng...',
      activeStyle: 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200'
    },
    {
      id: 'PARTNER_DEBT',
      title: 'Trả nợ Đối tác',
      subtitle: 'Thanh toán công nợ NCC',
      activeStyle: 'border-purple-500 bg-purple-50 text-purple-900 ring-2 ring-purple-200'
    }
  ];

  return (
    <div className="fixed inset-0 bg-black/60 z-[60] flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-300 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <div className="flex items-center gap-2">
            <IconDollarSign className="w-5 h-5 text-orange-500" />
            <div>
              <h3 className="font-bold text-lg text-gray-900 leading-tight">Chi Nhanh</h3>
              <p className="text-[11px] text-gray-500">Chọn loại phiếu chi bên dưới</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-gray-200 text-gray-600 rounded-full hover:bg-gray-300 transition-colors"
          >
            <IconX className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs sm:text-sm border border-red-200 flex items-start gap-2">
              <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 4 Nút chọn nhanh Loại Chi */}
          <div className="grid grid-cols-2 gap-2">
            {modeCards.map(card => {
              const isActive = expenseMode === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSwitchMode(card.id)}
                  className={`text-left p-2.5 rounded-xl border transition-all ${
                    isActive
                      ? card.activeStyle
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <div className="font-bold text-xs sm:text-sm leading-snug">{card.title}</div>
                  <div className={`text-[11px] mt-0.5 ${isActive ? 'opacity-85' : 'text-gray-400'}`}>
                    {card.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <form id="quick-chi-form" onSubmit={handleSubmit} className="space-y-3.5">
            {/* Số tiền */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Số tiền (VNĐ) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={displayAmount}
                onChange={handleAmountChange}
                placeholder="0"
                className="w-full border-2 border-orange-200 rounded-xl px-4 py-2.5 outline-none focus:border-orange-500 text-lg font-bold text-gray-900 placeholder-gray-300"
                required
              />
            </div>

            {/* Nếu là Trả nợ Đối tác: Hiện Đối tác + Công nợ ngay dưới Số tiền */}
            {expenseMode === 'PARTNER_DEBT' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Chọn Đối Tác cần trả nợ <span className="text-red-500">*</span>
                </label>
                <MobileSearchableSelect
                  options={partners}
                  value={partnerId}
                  onChange={val => {
                    setPartnerId(val);
                    setErrorMsg('');
                  }}
                  placeholder="-- Chọn đối tác --"
                  emptyOptionLabel="-- Bỏ chọn --"
                />
                {partnerId && (
                  <div className="mt-2 flex items-center justify-between bg-purple-50 border border-purple-200 rounded-xl px-3 py-2 text-xs">
                    <span className="text-purple-900">
                      Đang nợ:{' '}
                      <strong className={selectedPartnerDebt > 0 ? 'text-red-600' : 'text-emerald-600'}>
                        {new Intl.NumberFormat('vi-VN').format(selectedPartnerDebt)} đ
                      </strong>
                    </span>
                    {selectedPartnerDebt > 0 && (
                      <button
                        type="button"
                        onClick={() => setAmount(selectedPartnerDebt.toString())}
                        className="font-semibold bg-purple-600 text-white px-2.5 py-1 rounded-lg"
                      >
                        Điền toàn bộ nợ
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Hạng mục chi */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {expenseMode === 'PARTNER_MATERIAL' ? 'Danh mục hàng hóa (Đối tác)' : 'Hạng mục chi'}{' '}
                <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2 relative">
                <MobileModeCategorySelect
                  mode={expenseMode}
                  products={products}
                  financeCategories={chiCategories}
                  value={productId}
                  onChange={val => {
                    setProductId(val);
                    setEditingFinanceCategory(null);
                    setErrorMsg('');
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
                    className="px-3 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 hover:bg-blue-100 shrink-0"
                    title="Thêm hạng mục chi mới"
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

            {/* Tên Công Trình (chỉ hiện cho Vật tư đối tác & Chi trực tiếp Công trình) */}
            {(expenseMode === 'PARTNER_MATERIAL' || expenseMode === 'PROJECT_DIRECT') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tên Công Trình{' '}
                  {expenseMode === 'PROJECT_DIRECT' ? (
                    <span className="text-red-500">*</span>
                  ) : (
                    <span className="text-xs font-normal text-gray-500">(Để trống nếu dùng chung Xưởng)</span>
                  )}
                </label>
                <MobileSearchableSelect
                  options={customers}
                  value={customerId}
                  onChange={val => {
                    setCustomerId(val);
                    setErrorMsg('');
                  }}
                  placeholder={
                    expenseMode === 'PARTNER_MATERIAL'
                      ? '-- Dùng chung Xưởng (Nhiều công trình) --'
                      : '-- Chọn công trình --'
                  }
                  emptyOptionLabel={
                    expenseMode === 'PARTNER_MATERIAL'
                      ? '-- Dùng chung Xưởng (Nhiều công trình) --'
                      : '-- Bỏ chọn --'
                  }
                />
              </div>
            )}

            {/* Chọn Đối Tác + Đã thanh toán (chỉ hiện cho Vật tư đối tác) */}
            {expenseMode === 'PARTNER_MATERIAL' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Chọn Đối Tác <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
                  <div className="flex-1">
                    <MobileSearchableSelect
                      options={partners}
                      value={partnerId}
                      onChange={val => {
                        setPartnerId(val);
                        setErrorMsg('');
                      }}
                      placeholder="-- Chọn đối tác --"
                      emptyOptionLabel="-- Bỏ chọn --"
                    />
                  </div>
                  {partnerId && (
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer select-none bg-orange-50 border border-orange-200 px-3 py-2 rounded-xl shrink-0">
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

            {/* Nội dung */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nội dung</label>
              <input
                type="text"
                value={content}
                onChange={e => setContent(e.target.value)}
                placeholder="Nhập nội dung chi tiết..."
                className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 text-sm"
              />
            </div>

            {/* Ngày chi & Người thực hiện */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ngày chi</label>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-blue-500 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Người thực hiện</label>
                <input
                  type="text"
                  value={executor}
                  onChange={e => setExecutor(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-blue-500 text-sm"
                />
              </div>
            </div>
          </form>
        </div>

        {/* Footer Submit Button */}
        <div className="p-4 border-t border-gray-100 shrink-0 bg-white pb-safe">
          <button
            type="submit"
            form="quick-chi-form"
            disabled={isSubmitting}
            className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-orange-300 text-white font-bold py-3.5 px-4 rounded-xl transition-colors shadow-lg shadow-orange-200"
          >
            {isSubmitting ? 'Đang lưu...' : 'Lưu Phiếu Chi'}
          </button>
        </div>
      </div>
    </div>
  );
}

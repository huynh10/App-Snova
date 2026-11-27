import React, { useState, useEffect, useRef } from 'react';
import { User, Customer, Partner, Product, FinanceCategory, PartnerTransaction } from '../types';
import { 
  subscribeToCustomers, 
  subscribeToPartners,
  subscribeToProducts,
  subscribeToFinanceCategories,
  apiAddPartnerTransaction,
  apiAddFinanceCategory,
  apiUpdateFinanceCategory,
  apiDeleteFinanceCategory
} from '../services/storageService';
import { IconX, IconDollarSign, IconPlus, IconEdit, IconTrash, IconAlert } from './Icons';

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
  emptyOptionLabel,
  disabled = false
}: { 
  options: { id: string; name: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  emptyOptionLabel: string;
  disabled?: boolean;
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
        onClick={() => {
          if (!disabled) setIsOpen(true);
        }}
        className={`w-full border rounded-xl px-4 py-2.5 outline-none flex items-center justify-between min-h-[46px] transition-colors ${
          disabled
            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
            : 'bg-white border-gray-300 focus-within:border-blue-500 cursor-pointer'
        }`}
      >
        {isOpen && !disabled ? (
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
          {value && !disabled && (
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

      {isOpen && !disabled && (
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

/* Dropdown Hạng mục chi đồng bộ 100% thứ tự với bản Web:
   1. Danh mục hàng hóa (Đối tác) ở trên
   2. Hạng mục độc lập (Tài chính) ở dưới (hỗ trợ Sửa / Xóa) */
function QuickFinanceCategorySelect({
  products,
  financeCategories,
  value,
  onChange,
  onEdit,
  onDelete
}: {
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

  const selectedProduct = products.find(p => p.id === value);
  const selectedCategory = financeCategories.find(c => c.id === value);
  const selectedName = selectedProduct
    ? selectedProduct.name
    : selectedCategory
    ? selectedCategory.name
    : '-- Chọn hạng mục --';

  const filteredProducts = products.filter(p => matchesQuery(p.name, searchTerm));
  const filteredFinanceCategories = financeCategories.filter(c => matchesQuery(c.name, searchTerm));

  return (
    <div className="relative flex-1 min-w-0" ref={wrapperRef}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus-within:border-blue-500 bg-white flex items-center justify-between cursor-pointer min-h-[46px]"
      >
        <div className={`truncate pr-3 text-sm ${value ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
          {selectedName}
        </div>
        <svg className="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl max-h-64 flex flex-col overflow-hidden">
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
              -- Chọn hạng mục --
            </li>

            {/* NHÓM 1 (TRÊN): DANH MỤC HÀNG HÓA (ĐỐI TÁC) — Giống hệt bản Web */}
            <li className="px-3 pt-2.5 pb-1.5 text-xs font-bold text-gray-500 uppercase tracking-wider bg-gray-50 sticky top-0 z-10 border-b border-gray-100">
              1. Danh mục hàng hóa (Đối tác)
            </li>
            {filteredProducts.length > 0 ? (
              filteredProducts.map(p => (
                <li
                  key={p.id}
                  className={`px-4 py-2.5 hover:bg-blue-50 cursor-pointer text-sm ${
                    value === p.id ? 'bg-blue-50 font-semibold text-blue-700' : 'text-gray-900'
                  }`}
                  onClick={() => {
                    onChange(p.id);
                    setSearchTerm('');
                    setIsOpen(false);
                  }}
                >
                  {p.name}
                </li>
              ))
            ) : (
              <li className="px-4 py-2 text-xs text-gray-400 italic">Không có mục phù hợp</li>
            )}

            {/* NHÓM 2 (DƯỚI): HẠNG MỤC ĐỘC LẬP (TÀI CHÍNH) — Giống hệt bản Web */}
            <li className="px-3 pt-2.5 pb-1.5 text-xs font-bold text-gray-500 uppercase tracking-wider bg-gray-50 sticky top-0 z-10 border-y border-gray-100">
              2. Hạng mục độc lập (Tài chính)
            </li>
            {filteredFinanceCategories.length > 0 ? (
              filteredFinanceCategories.map(c => (
                <li
                  key={c.id}
                  className={`px-4 py-2 hover:bg-blue-50 flex items-center justify-between gap-2 ${
                    value === c.id ? 'bg-blue-50 font-semibold text-blue-700' : 'text-gray-900'
                  }`}
                >
                  <div
                    className="flex-1 cursor-pointer text-sm py-0.5 truncate"
                    onClick={() => {
                      onChange(c.id);
                      setSearchTerm('');
                      setIsOpen(false);
                    }}
                  >
                    {c.name}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        onEdit(c);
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
                          onDelete(c.id);
                        }
                      }}
                      className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                      title="Xóa"
                    >
                      <IconTrash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))
            ) : (
              <li className="px-4 py-2 text-xs text-gray-400 italic">Không có mục phù hợp</li>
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

  // Trường dữ liệu đồng bộ hoàn toàn với AddChiModal trên Web
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState('');
  const [productId, setProductId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [content, setContent] = useState('');
  const [executor, setExecutor] = useState(currentUser.name);
  const [isPaidDirectly, setIsPaidDirectly] = useState(false);

  // Quản lý nhanh Hạng mục độc lập (Tài chính) giống trên Web
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingFinanceCategory, setEditingFinanceCategory] = useState<FinanceCategory | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');

  // Ẩn/hiện Hướng dẫn thực hiện gọn gàng trên màn hình điện thoại
  const [showGuide, setShowGuide] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const unsubCustomers = subscribeToCustomers(currentUser.companyId, setCustomers);
    const unsubPartners = subscribeToPartners(currentUser.companyId, setPartners);
    const unsubProducts = subscribeToProducts(currentUser.companyId, setProducts);
    const unsubCategories = subscribeToFinanceCategories(currentUser.companyId, setFinanceCategories);

    return () => {
      unsubCustomers();
      unsubPartners();
      unsubProducts();
      unsubCategories();
    };
  }, [currentUser.companyId]);

  // Đồng bộ 100% thứ tự hiển thị với AddChiModal trên Web:
  // Nhóm 1 (Trên): Danh mục hàng hóa (Đối tác) -> Nhóm 2 (Dưới): Hạng mục độc lập (Tài chính)
  const chiCategories = financeCategories.filter(c => c.type === 'CHI');

  const isProductCategory = products.some(p => p.id === productId);
  const isFinanceCategory = chiCategories.some(c => c.id === productId);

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
      setErrorMsg('Vui lòng chọn hạng mục chi.');
      return;
    }

    // Kiểm tra đúng 4 nguyên tắc Hướng Dẫn Thực Hiện như trên Web
    if (isProductCategory) {
      if (!customerId || !partnerId) {
        setErrorMsg('Nguyên tắc 1: Vui lòng chọn đầy đủ cả Tên Công Trình và Tên Đối Tác cho Danh mục hàng hóa (Đối tác).');
        return;
      }
    } else if (isFinanceCategory) {
      if (customerId && partnerId) {
        setErrorMsg('Đối với Hạng mục độc lập (Tài chính), vui lòng chỉ chọn MỘT TRONG HAI (Công trình hoặc Đối tác), hoặc để trống cả hai theo Hướng Dẫn Thực Hiện.');
        return;
      }
    }

    let finalPurchaseAmount = 0;
    let finalPaidAmount = 0;

    // Logic ghi nhận công nợ & chi phí giống 100% AddChiModal trên Web
    if (isProductCategory) {
      finalPurchaseAmount = numericAmount;
      finalPaidAmount = isPaidDirectly ? finalPurchaseAmount : 0;
    } else if (isFinanceCategory) {
      if (partnerId) {
        // Nguyên tắc 3: Chi trả nợ đối tác
        finalPaidAmount = numericAmount;
        finalPurchaseAmount = 0;
      } else {
        // Nguyên tắc 2 (Chi công trình) hoặc Nguyên tắc 4 (Chi khoản khác)
        finalPurchaseAmount = numericAmount;
        finalPaidAmount = 0;
      }
    }

    setIsSubmitting(true);

    const tx: PartnerTransaction = {
      id: Date.now().toString(),
      companyId: currentUser.companyId,
      partnerId,
      productId,
      customerId,
      content,
      executor: executor || currentUser.name,
      date,
      quantity: 1,
      purchaseAmount: finalPurchaseAmount,
      paidAmount: finalPaidAmount,
      note: '',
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

  return (
    <div className="fixed inset-0 bg-black/60 z-[60] flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-300 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <div className="flex items-center gap-2">
            <IconDollarSign className="w-5 h-5 text-orange-500" />
            <h3 className="font-bold text-lg text-gray-900">Chi Nhanh</h3>
            <button
              type="button"
              onClick={() => setShowGuide(!showGuide)}
              className="ml-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors"
            >
              {showGuide ? 'Ẩn hướng dẫn' : 'Hướng dẫn (4 quy tắc)'}
            </button>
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
          {/* Bảng Hướng Dẫn Thực Hiện (giống trên Web) */}
          {showGuide && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-xs text-blue-900 space-y-1.5 leading-relaxed">
              <h4 className="font-bold text-blue-800 text-sm">Hướng Dẫn Thực Hiện:</h4>
              <ol className="list-decimal list-outside ml-4 space-y-1.5">
                <li>
                  Lấy vật tư đối tác chi cho công trình. Phải chọn vào <strong>Danh mục hàng hóa (Đối tác)</strong>, bắt buộc chọn cả <strong>Tên Công Trình</strong> và <strong>Tên Đối Tác</strong>.
                </li>
                <li>
                  Chi cho công trình nhưng không lấy vật tư đối tác. Chọn <strong>Hạng mục độc lập (Tài chính)</strong>, chọn <strong>Tên Công Trình</strong> và KHÔNG chọn Tên Đối Tác.
                </li>
                <li>
                  Chi trả nợ đối tác. Chọn <strong>Hạng mục độc lập (Tài chính)</strong>, chọn <strong>Tên Đối Tác</strong> và KHÔNG chọn Tên Công Trình.
                </li>
                <li>
                  Chi khoản khác. Chọn <strong>Hạng mục độc lập (Tài chính)</strong>, bỏ chọn cả Công trình và Đối tác rồi lưu chi.
                </li>
              </ol>
            </div>
          )}

          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs sm:text-sm border border-red-200 flex items-start gap-2">
              <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form id="quick-chi-form" onSubmit={handleSubmit} className="space-y-4">
            {/* 1. Ngày */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ngày</label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 text-sm min-h-[46px]"
                required
              />
            </div>

            {/* 2. Số tiền */}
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

            {/* 3. Hạng mục chi (Thứ tự chuẩn như Web: Danh mục hàng hóa -> Hạng mục độc lập) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Hạng mục chi <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2 relative">
                <QuickFinanceCategorySelect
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
                <button
                  type="button"
                  onClick={() => setShowAddCategory(!showAddCategory)}
                  className="px-3 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 hover:bg-blue-100 shrink-0"
                  title="Thêm hạng mục chi độc lập"
                >
                  <IconPlus className="w-5 h-5" />
                </button>
              </div>

              {showAddCategory && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    placeholder="Tên hạng mục độc lập mới..."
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

              {/* Gợi ý nhanh quy tắc theo đúng hạng mục vừa chọn */}
              {isProductCategory && (
                <p className="mt-1.5 text-xs text-orange-700 bg-orange-50 border border-orange-100 rounded-lg px-2.5 py-1.5">
                  <strong>Danh mục hàng hóa (Đối tác):</strong> Bắt buộc chọn cả <strong>Tên Công Trình</strong> và <strong>Chọn Đối Tác</strong> bên dưới.
                </p>
              )}
              {isFinanceCategory && (
                <p className="mt-1.5 text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-2.5 py-1.5">
                  <strong>Hạng mục độc lập:</strong> Chỉ chọn <strong>Công Trình</strong> (chi CT), HOẶC chọn <strong>Đối Tác</strong> (trả nợ ĐT), hoặc bỏ trống cả hai (chi khác).
                </p>
              )}
            </div>

            {/* 4. Tên Công Trình */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tên Công Trình {isProductCategory && <span className="text-red-500">*</span>}
              </label>
              <MobileSearchableSelect
                options={customers}
                value={customerId}
                onChange={val => {
                  setCustomerId(val);
                  if (isFinanceCategory && val && partnerId) {
                    setPartnerId('');
                  }
                  setErrorMsg('');
                }}
                placeholder="-- Chọn công trình --"
                emptyOptionLabel="-- Chọn công trình (Bỏ chọn) --"
              />
            </div>

            {/* 5. Chọn Đối Tác + Checkbox Đã thanh toán (giống hệt Web) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Chọn Đối Tác {isProductCategory && <span className="text-red-500">*</span>}
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
                <div className="flex-1">
                  <MobileSearchableSelect
                    options={partners}
                    value={partnerId}
                    onChange={val => {
                      setPartnerId(val);
                      if (isFinanceCategory && val && customerId) {
                        setCustomerId('');
                      }
                      setErrorMsg('');
                    }}
                    placeholder="-- Không chọn --"
                    emptyOptionLabel="-- Không chọn --"
                  />
                </div>
                {isProductCategory && partnerId && (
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

            {/* 6. Nội dung */}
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

            {/* 7. Người thực hiện */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Người thực hiện</label>
              <input
                type="text"
                value={executor}
                onChange={e => setExecutor(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 text-sm"
              />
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
            {isSubmitting ? 'Đang lưu...' : 'Lưu Chi'}
          </button>
        </div>
      </div>
    </div>
  );
}

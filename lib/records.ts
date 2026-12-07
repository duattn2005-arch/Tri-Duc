// Danh mục các bảng của phân hệ TRÍ ĐỨC ONE dùng chung 1 khung danh sách (RecordPage): cột, ô nhập, trạng thái, nhập/xuất Excel.
// Khớp bảng + module_level() trong supabase/schema.sql. Dùng được cả phía server lẫn trình duyệt (chỉ dữ liệu).

export type ModKey = "cong_no" | "ke_toan" | "xnk" | "giao_hang" | "ky_thuat" | "kinh_doanh" | "kho" | "ho_so";
export type Levels = Partial<Record<ModKey, number>>;
export const modules: { key: ModKey; label: string }[] = [
  { key: "kinh_doanh", label: "Kinh doanh" }, { key: "ky_thuat", label: "Kỹ thuật" }, { key: "kho", label: "Kho hàng" },
  { key: "cong_no", label: "Công nợ" }, { key: "ke_toan", label: "Kế toán" }, { key: "xnk", label: "Xuất nhập khẩu" }, { key: "giao_hang", label: "Giao hàng" }, { key: "ho_so", label: "Hồ sơ – giấy tờ" },
];
export const levelLabel = ["Không", "Xem", "Nhập", "Duyệt"];
// Khớp module_default() trong schema.sql
const defaults: Record<string, Levels> = {
  admin: { cong_no: 3, ke_toan: 3, xnk: 3, giao_hang: 3, ky_thuat: 3, kinh_doanh: 3, kho: 3, ho_so: 3 },
  manager: { ky_thuat: 3, kho: 2, ho_so: 3 },
  technician: { ky_thuat: 2, ho_so: 1 },
  sales_manager: { kinh_doanh: 3, ho_so: 3 },
  sales: { kinh_doanh: 2, ho_so: 2 },
  warehouse: { kho: 3, giao_hang: 3, ho_so: 2 },
  accountant: { ke_toan: 3, cong_no: 3, ho_so: 3 },
  import_export: { xnk: 3, ho_so: 2 },
};
export const defaultLevel = (role: string, mod: ModKey) => defaults[role]?.[mod] ?? 0;

export type RefKey = "quotations" | "customers" | "suppliers" | "product_services" | "carriers" | "bank_lines" | "loans" | "invoices" | "profiles" | "purchase_orders" | "tickets" | "devices";
// Bảng tham chiếu: cột lấy ra + cách ghép nhãn (cột đầu là mã, dùng khi nhập Excel bằng mã hoặc tên)
export const refs: Record<RefKey, { select: string; label: (r: Record<string, unknown>) => string; order: string }> = {
  quotations: { select: "id, code, subject", label: (r) => `${r.code} · ${r.subject}`, order: "code" },
  customers: { select: "id, code, name", label: (r) => `${r.code} · ${r.name}`, order: "name" },
  suppliers: { select: "id, code, name", label: (r) => `${r.code} · ${r.name}`, order: "name" },
  product_services: { select: "id, code, name", label: (r) => `${r.code} · ${r.name}`, order: "code" },
  carriers: { select: "id, code, name", label: (r) => `${r.code} · ${r.name}`, order: "name" },
  bank_lines: { select: "id, bank", label: (r) => String(r.bank), order: "bank" },
  loans: { select: "id, code, purpose", label: (r) => `${r.code}${r.purpose ? ` · ${r.purpose}` : ""}`, order: "code" },
  invoices: { select: "id, code, invoice_no", label: (r) => `${r.code}${r.invoice_no ? ` · HĐ ${r.invoice_no}` : ""}`, order: "code" },
  profiles: { select: "id, full_name", label: (r) => String(r.full_name), order: "full_name" },
  purchase_orders: { select: "id, code", label: (r) => String(r.code), order: "code" },
  tickets: { select: "id, code, title", label: (r) => `${r.code} · ${r.title}`, order: "code" },
  devices: { select: "id, code, name", label: (r) => `${r.code} · ${r.name}`, order: "code" },
};

export type FieldType = "text" | "textarea" | "number" | "money" | "date" | "select" | "ref" | "bool" | "month";
export type FieldDef = {
  name: string; label: string; type?: FieldType; options?: Record<string, string>; ref?: RefKey;
  required?: boolean; list?: boolean; wide?: boolean; def?: string; readonly?: boolean; // readonly: chỉ hiển thị (cột tính từ view)
};
export type ResourceDef = {
  table: string; view?: string; mod: ModKey; title: string; noun: string; subtitle?: string;
  fields: FieldDef[];
  fixed?: Record<string, string>;       // điều kiện lọc + giá trị gán khi thêm (vd. kind = 'thu')
  status?: { field: string; labels: Record<string, string>; tones: Record<string, string> };
  approve?: boolean;                    // có nút Duyệt / Từ chối (mức 3)
  order?: { col: string; asc?: boolean };
  files?: boolean;                      // thư mục hồ sơ (bucket ho-so/<table>/<id>/)
  upsert?: string;                      // nhập Excel: trùng cột này thì cập nhật
  minWrite?: number;                   // mức tối thiểu để thêm/sửa (mặc định 2)
  sum?: string;                         // cột tiền cộng tổng ở đầu trang
};

const tone = {
  slate: "bg-slate-100 text-slate-700 border-slate-200", blue: "bg-blue-50 text-blue-700 border-blue-200",
  violet: "bg-violet-50 text-violet-700 border-violet-200", amber: "bg-amber-50 text-amber-800 border-amber-200",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200", red: "bg-rose-50 text-rose-700 border-rose-200",
  cyan: "bg-cyan-50 text-cyan-700 border-cyan-200",
};
const approval = {
  field: "status",
  labels: { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Từ chối", paid: "Đã chi", done: "Hoàn tất" },
  tones: { pending: tone.amber, approved: tone.blue, rejected: tone.red, paid: tone.green, done: tone.green },
};

export const techKinds = { sua_ngoai: "Gửi sửa ngoài", xuat_lk: "Đề nghị xuất linh kiện", ung_lk: "Ứng linh kiện", thay_the: "Đề nghị thay thế / sửa chữa" };

export const resources = {
  invoices_thu: {
    table: "invoices", view: "invoice_balances", mod: "ke_toan", title: "Hóa đơn phải thu", noun: "hóa đơn phải thu", fixed: { kind: "thu" }, files: true, sum: "amount",
    subtitle: "Hóa đơn bán và tiền đã thu",
    order: { col: "issue_date" },
    fields: [
      { name: "code", label: "Mã", list: true },
      { name: "quotation_id", label: "Từ báo giá", type: "ref", ref: "quotations", wide: true },
      { name: "customer_id", label: "Khách hàng", type: "ref", ref: "customers", list: true, wide: true },
      { name: "invoice_no", label: "Số hóa đơn", list: true },
      { name: "issue_date", label: "Ngày hóa đơn", type: "date", list: true },
      { name: "due_date", label: "Hạn thanh toán", type: "date", list: true },
      { name: "amount", label: "Số tiền", type: "money", list: true },
      { name: "remaining", label: "Còn nợ", type: "money", list: true, readonly: true },
      { name: "content", label: "Nội dung", wide: true },
    ],
  },
  invoices_tra: {
    table: "invoices", view: "invoice_balances", mod: "ke_toan", title: "Hóa đơn phải trả", noun: "hóa đơn phải trả", fixed: { kind: "tra" }, files: true, sum: "amount",
    subtitle: "Hóa đơn mua và tiền đã trả",
    order: { col: "issue_date" },
    fields: [
      { name: "code", label: "Mã", list: true },
      { name: "supplier_id", label: "Nhà cung cấp", type: "ref", ref: "suppliers", required: true, list: true, wide: true },
      { name: "invoice_no", label: "Số hóa đơn", list: true },
      { name: "issue_date", label: "Ngày hóa đơn", type: "date", list: true },
      { name: "due_date", label: "Hạn thanh toán", type: "date", list: true },
      { name: "amount", label: "Số tiền", type: "money", required: true, list: true },
      { name: "remaining", label: "Còn nợ", type: "money", list: true, readonly: true },
      { name: "content", label: "Nội dung", wide: true },
    ],
  },
  cash_vouchers: {
    table: "cash_vouchers", mod: "ke_toan", title: "Phiếu thu / chi", noun: "phiếu thu/chi", sum: "amount",
    subtitle: "Thu tiền khách, chi trả nhà cung cấp",
    order: { col: "voucher_date" },
    status: { field: "kind", labels: { thu: "Phiếu thu", chi: "Phiếu chi" }, tones: { thu: tone.green, chi: tone.red } },
    fields: [
      { name: "code", label: "Số phiếu", list: true },
      { name: "kind", label: "Loại", type: "select", options: { thu: "Phiếu thu", chi: "Phiếu chi" }, required: true, def: "thu" },
      { name: "fund", label: "Quỹ", type: "select", options: { ngan_hang: "Tiền gửi ngân hàng", tien_mat: "Tiền mặt" }, required: true, list: true },
      { name: "voucher_date", label: "Ngày", type: "date", list: true },
      { name: "invoice_id", label: "Gắn hóa đơn", type: "ref", ref: "invoices", wide: true },
      { name: "amount", label: "Số tiền", type: "money", list: true },
      { name: "customer_id", label: "Khách hàng", type: "ref", ref: "customers", list: true },
      { name: "supplier_id", label: "Nhà cung cấp", type: "ref", ref: "suppliers", list: true },
      { name: "partner_name", label: "Người nộp / nhận" },
      { name: "reason", label: "Lý do", wide: true, list: true },
    ],
  },
  payment_requests: {
    table: "payment_requests", mod: "ke_toan", title: "Đề nghị chuyển khoản / giải ngân", noun: "đề nghị", approve: true, files: true, sum: "amount",
    subtitle: "Lập, duyệt và chi tiền",
    order: { col: "request_date" },
    status: { ...approval, labels: { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Từ chối", paid: "Đã chi" } },
    fields: [
      { name: "code", label: "Số", list: true },
      { name: "kind", label: "Loại", type: "select", options: { chuyen_khoan: "Đề nghị chuyển khoản", giai_ngan: "Đề nghị giải ngân vay" }, required: true, list: true },
      { name: "request_date", label: "Ngày đề nghị", type: "date", list: true },
      { name: "pay_date", label: "Ngày cần chi", type: "date" },
      { name: "invoice_id", label: "Hóa đơn", type: "ref", ref: "invoices", wide: true },
      { name: "amount", label: "Số tiền", type: "money", list: true },
      { name: "beneficiary", label: "Người thụ hưởng", list: true },
      { name: "bank_account", label: "Số tài khoản" },
      { name: "bank_name", label: "Ngân hàng" },
      { name: "loan_id", label: "Khoản vay (giải ngân)", type: "ref", ref: "loans" },
      { name: "content", label: "Nội dung", wide: true, list: true },
    ],
  },
  legal_docs: {
    table: "legal_docs", view: "legal_doc_status", mod: "ho_so", title: "Giấy tờ & hạn", noun: "giấy tờ", files: true,
    subtitle: "Hợp đồng, bảo hành, giấy phép lưu hành, kiểm định, CO/CQ, catalogue – tự nhắc trước khi hết hạn",
    order: { col: "expiry_date", asc: true },
    status: {
      field: "state",
      labels: { het_han: "Hết hạn", sap_het: "Sắp hết hạn", con_han: "Còn hạn", khong_han: "Không thời hạn" },
      tones: { het_han: tone.red, sap_het: tone.amber, con_han: tone.green, khong_han: tone.slate },
    },
    fields: [
      { name: "code", label: "Mã", list: true },
      { name: "kind", label: "Loại", type: "select", required: true, list: true, def: "hop_dong",
        options: { hop_dong: "Hợp đồng", bao_hanh: "Bảo hành", giay_phep: "Giấy phép lưu hành / số đăng ký", kiem_dinh: "Hiệu chuẩn / kiểm định", co_cq: "CO / CQ", catalogue: "Catalogue / tài liệu kỹ thuật", khac: "Khác" } },
      { name: "title", label: "Tên giấy tờ", required: true, wide: true, list: true },
      { name: "doc_no", label: "Số hiệu", list: true },
      { name: "customer_id", label: "Khách hàng", type: "ref", ref: "customers", list: true },
      { name: "supplier_id", label: "Nhà cung cấp", type: "ref", ref: "suppliers" },
      { name: "product_id", label: "Hàng hóa (dùng cho hồ sơ thầu)", type: "ref", ref: "product_services" },
      { name: "device_id", label: "Thiết bị", type: "ref", ref: "devices" },
      { name: "issue_date", label: "Ngày cấp / ký", type: "date" },
      { name: "expiry_date", label: "Ngày hết hạn", type: "date", list: true },
      { name: "days_left", label: "Còn (ngày)", type: "number", list: true, readonly: true },
      { name: "remind_days", label: "Nhắc trước (ngày)", type: "number", def: "30" },
      { name: "owner_id", label: "Người phụ trách (nhận nhắc hạn)", type: "ref", ref: "profiles" },
      { name: "note", label: "Ghi chú", type: "textarea", wide: true },
    ],
  },
  bank_lines: {
    table: "bank_lines", mod: "ke_toan", title: "Hạn mức ngân hàng", noun: "hạn mức", sum: "limit_amount",
    order: { col: "bank", asc: true },
    fields: [
      { name: "bank", label: "Ngân hàng", required: true, list: true },
      { name: "limit_amount", label: "Hạn mức", type: "money", list: true },
      { name: "rate", label: "Lãi suất (%/năm)", type: "number", list: true },
      { name: "expiry_date", label: "Hết hạn hạn mức", type: "date", list: true },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  loans: {
    table: "loans", mod: "ke_toan", title: "Khoản vay", noun: "khoản vay", files: true, sum: "amount",
    order: { col: "due_date", asc: true },
    status: { field: "status", labels: { dang_vay: "Đang vay", da_tra: "Đã trả" }, tones: { dang_vay: tone.amber, da_tra: tone.green } },
    fields: [
      { name: "code", label: "Mã", list: true },
      { name: "bank_line_id", label: "Ngân hàng / hạn mức", type: "ref", ref: "bank_lines", list: true },
      { name: "disburse_date", label: "Ngày giải ngân", type: "date", list: true },
      { name: "due_date", label: "Ngày đến hạn", type: "date", required: true, list: true },
      { name: "amount", label: "Số tiền vay", type: "money", required: true, list: true },
      { name: "rate", label: "Lãi suất (%/năm)", type: "number", required: true, list: true },
      { name: "purpose", label: "Hạng mục / mục đích", list: true },
      { name: "status", label: "Trạng thái", type: "select", options: { dang_vay: "Đang vay", da_tra: "Đã trả" } },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  purchase_orders: {
    table: "purchase_orders", mod: "xnk", title: "Đơn hàng nhập (PO)", noun: "đơn hàng nhập", files: true,
    subtitle: "Đơn nhập khẩu và hồ sơ XNK",
    order: { col: "order_date" },
    status: { field: "status", labels: { nhap: "Nháp", da_dat: "Đã đặt", dang_ve: "Đang về", thong_quan: "Thông quan", da_nhan: "Đã nhận", huy: "Hủy" },
      tones: { nhap: tone.slate, da_dat: tone.blue, dang_ve: tone.violet, thong_quan: tone.amber, da_nhan: tone.green, huy: tone.slate } },
    fields: [
      { name: "code", label: "Số PO", list: true },
      { name: "supplier_id", label: "Nhà cung cấp", type: "ref", ref: "suppliers", list: true, wide: true },
      { name: "order_date", label: "Ngày đặt", type: "date", list: true },
      { name: "eta", label: "Dự kiến về", type: "date", list: true },
      { name: "status", label: "Trạng thái", type: "select", options: { nhap: "Nháp", da_dat: "Đã đặt", dang_ve: "Đang về", thong_quan: "Thông quan", da_nhan: "Đã nhận", huy: "Hủy" } },
      { name: "currency", label: "Tiền tệ", def: "USD" },
      { name: "total", label: "Giá trị", type: "number", list: true },
      { name: "incoterm", label: "Điều kiện (Incoterm)" },
      { name: "bl_no", label: "Số vận đơn (B/L)" },
      { name: "declaration_no", label: "Số tờ khai" },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  import_plans: {
    table: "import_plans", mod: "xnk", title: "Kế hoạch đã lập", noun: "dòng kế hoạch",
    order: { col: "created_at" },
    fields: [
      { name: "product_id", label: "Mặt hàng", type: "ref", ref: "product_services", required: true, list: true, wide: true },
      { name: "quantity", label: "Số lượng", type: "number", required: true, list: true },
      { name: "unit_price", label: "Đơn giá dự kiến", type: "number", list: true },
      { name: "plan_month", label: "Tháng nhập", type: "month", list: true },
      { name: "po_id", label: "Thuộc PO", type: "ref", ref: "purchase_orders", list: true },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  new_products: {
    table: "new_products", mod: "xnk", title: "Sản phẩm mới", noun: "sản phẩm mới", files: true,
    order: { col: "created_at" },
    status: { field: "status", labels: { tim_hieu: "Tìm hiểu", dang_ky: "Đang đăng ký", da_co_so: "Đã có số lưu hành", ngung: "Ngừng" },
      tones: { tim_hieu: tone.slate, dang_ky: tone.amber, da_co_so: tone.green, ngung: tone.slate } },
    fields: [
      { name: "name", label: "Tên sản phẩm", required: true, list: true, wide: true },
      { name: "maker", label: "Hãng sản xuất", list: true },
      { name: "origin", label: "Xuất xứ", list: true },
      { name: "supplier_id", label: "Nhà cung cấp", type: "ref", ref: "suppliers" },
      { name: "registration_no", label: "Số lưu hành / đăng ký", list: true },
      { name: "status", label: "Trạng thái", type: "select", options: { tim_hieu: "Tìm hiểu", dang_ky: "Đang đăng ký", da_co_so: "Đã có số lưu hành", ngung: "Ngừng" } },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  carriers: {
    table: "carriers", mod: "giao_hang", title: "Nhà xe", noun: "nhà xe", upsert: "code",
    order: { col: "name", asc: true },
    fields: [
      { name: "code", label: "Mã", list: true },
      { name: "name", label: "Tên nhà xe", required: true, list: true },
      { name: "phone", label: "Điện thoại", list: true },
      { name: "route", label: "Tuyến", list: true },
      { name: "address", label: "Địa chỉ gửi", wide: true, list: true },
      { name: "active", label: "Đang dùng", type: "bool", def: "on" },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  shipments: {
    table: "shipments", mod: "giao_hang", title: "Danh sách gửi hàng", noun: "phiếu gửi hàng", files: true, sum: "cod_amount",
    subtitle: "Gửi hàng qua nhà xe, COD, vận đơn",
    order: { col: "ship_date" },
    status: { field: "status", labels: { cho_gui: "Chờ gửi", da_gui: "Đã gửi", da_giao: "Đã giao", hoan: "Hoàn hàng" },
      tones: { cho_gui: tone.amber, da_gui: tone.blue, da_giao: tone.green, hoan: tone.red } },
    fields: [
      { name: "code", label: "Số phiếu", list: true },
      { name: "ship_date", label: "Ngày gửi", type: "date", list: true },
      { name: "customer_id", label: "Khách hàng", type: "ref", ref: "customers", list: true, wide: true },
      { name: "receiver", label: "Người nhận", list: true },
      { name: "phone", label: "Điện thoại nhận" },
      { name: "address", label: "Địa chỉ nhận", wide: true },
      { name: "carrier_id", label: "Nhà xe", type: "ref", ref: "carriers", list: true },
      { name: "packages", label: "Số kiện", type: "number" },
      { name: "cod_amount", label: "Thu hộ (COD)", type: "money", list: true },
      { name: "fee", label: "Cước phí", type: "money", list: true },
      { name: "tracking_no", label: "Mã vận đơn" },
      { name: "status", label: "Trạng thái", type: "select", options: { cho_gui: "Chờ gửi", da_gui: "Đã gửi", da_giao: "Đã giao", hoan: "Hoàn hàng" } },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  tech_requests: {
    table: "tech_requests", mod: "ky_thuat", title: "Đề nghị kỹ thuật", noun: "đề nghị", approve: true, files: true,
    subtitle: "Sửa ngoài, linh kiện, thay thế",
    order: { col: "request_date" },
    status: approval,
    fields: [
      { name: "code", label: "Số", list: true },
      { name: "kind", label: "Loại đề nghị", type: "select", options: techKinds, required: true, list: true },
      { name: "request_date", label: "Ngày", type: "date", list: true },
      { name: "ticket_id", label: "Phiếu sửa chữa", type: "ref", ref: "tickets", wide: true },
      { name: "device_id", label: "Thiết bị", type: "ref", ref: "devices", list: true },
      { name: "customer_id", label: "Khách hàng", type: "ref", ref: "customers" },
      { name: "product_id", label: "Linh kiện", type: "ref", ref: "product_services", list: true },
      { name: "quantity", label: "Số lượng", type: "number" },
      { name: "vendor", label: "Nơi sửa ngoài" },
      { name: "cost", label: "Chi phí dự kiến", type: "money" },
      { name: "content", label: "Nội dung", type: "textarea", required: true, wide: true, list: true },
    ],
  },
  sales_plans: {
    table: "sales_plans", mod: "kinh_doanh", title: "Kế hoạch công tác", noun: "kế hoạch",
    subtitle: "Lịch đi gặp khách",
    order: { col: "plan_date" },
    status: { field: "status", labels: { ke_hoach: "Kế hoạch", da_di: "Đã đi", huy: "Hủy" }, tones: { ke_hoach: tone.blue, da_di: tone.green, huy: tone.slate } },
    fields: [
      { name: "plan_date", label: "Ngày", type: "date", required: true, list: true },
      { name: "customer_id", label: "Khách hàng", type: "ref", ref: "customers", required: true, list: true, wide: true },
      { name: "purpose", label: "Mục đích", required: true, list: true, wide: true },
      { name: "owner_id", label: "Nhân viên", type: "ref", ref: "profiles", list: true },
      { name: "status", label: "Trạng thái", type: "select", options: { ke_hoach: "Kế hoạch", da_di: "Đã đi", huy: "Hủy" } },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  sales_projects: {
    table: "sales_projects", mod: "kinh_doanh", title: "Dự án", noun: "dự án", files: true, sum: "value", upsert: "code",
    order: { col: "created_at" },
    status: { field: "stage", labels: { tiep_can: "Tiếp cận", khao_sat: "Khảo sát", bao_gia: "Báo giá", dau_thau: "Đấu thầu", thang: "Thắng", thua: "Thua" },
      tones: { tiep_can: tone.slate, khao_sat: tone.cyan, bao_gia: tone.blue, dau_thau: tone.violet, thang: tone.green, thua: tone.red } },
    fields: [
      { name: "code", label: "Mã", list: true },
      { name: "name", label: "Tên dự án", required: true, list: true, wide: true },
      { name: "customer_id", label: "Khách hàng", type: "ref", ref: "customers", list: true },
      { name: "value", label: "Giá trị", type: "money", list: true },
      { name: "stage", label: "Giai đoạn", type: "select", options: { tiep_can: "Tiếp cận", khao_sat: "Khảo sát", bao_gia: "Báo giá", dau_thau: "Đấu thầu", thang: "Thắng", thua: "Thua" } },
      { name: "start_date", label: "Bắt đầu", type: "date" },
      { name: "end_date", label: "Dự kiến kết thúc", type: "date", list: true },
      { name: "owner_id", label: "Phụ trách", type: "ref", ref: "profiles", list: true },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  price_list: {
    table: "product_services", mod: "kinh_doanh", title: "Bảng giá & thưởng", noun: "mặt hàng", upsert: "code", minWrite: 3,
    subtitle: "Giá bán theo loại khách và thưởng",
    order: { col: "code", asc: true },
    fields: [
      { name: "code", label: "Mã hàng", required: true, list: true },
      { name: "name", label: "Tên hàng", required: true, list: true, wide: true },
      { name: "unit", label: "ĐVT", def: "Cái" },
      { name: "price", label: "Giá loại 1", type: "money", list: true },
      { name: "price_2", label: "Giá loại 2", type: "money", list: true },
      { name: "price_3", label: "Giá loại 3", type: "money", list: true },
      { name: "price_4", label: "Giá loại 4", type: "money", list: true },
      { name: "bonus_sales", label: "Thưởng KD", type: "money", list: true },
      { name: "bonus_tech", label: "Thưởng KT", type: "money", list: true },
      { name: "bonus_per_unit", label: "Thưởng tính theo số lượng", type: "bool", def: "on" },
    ],
  },
  devices: {
    table: "devices", mod: "ky_thuat", title: "Danh sách máy", noun: "thiết bị", upsert: "code", minWrite: 3,
    order: { col: "code", asc: true },
    fields: [
      { name: "code", label: "Mã thiết bị", required: true, list: true },
      { name: "name", label: "Tên máy", required: true, list: true },
      { name: "model", label: "Model", list: true },
      { name: "serial", label: "Serial", list: true },
      { name: "customer_id", label: "Khách hàng", type: "ref", ref: "customers", list: true },
      { name: "location", label: "Vị trí / khoa", list: true },
    ],
  },
  // Chỉ dùng để nhập Excel ở /khach-hang và /hang-hoa (2 trang có giao diện riêng). Trùng mã thì cập nhật; để trống mã khách thì hệ thống tự cấp.
  customers: {
    table: "customers", mod: "kinh_doanh", title: "Khách hàng", noun: "khách hàng", upsert: "code",
    fields: [
      { name: "code", label: "Mã khách hàng" },
      { name: "name", label: "Tên khách hàng", required: true },
      { name: "kind", label: "Loại", type: "select", options: { benh_vien: "Bệnh viện", phong_kham: "Phòng khám", doanh_nghiep: "Doanh nghiệp", ca_nhan: "Cá nhân" } },
      { name: "tax_code", label: "Mã số thuế" },
      { name: "contact_name", label: "Người liên hệ" },
      { name: "phone", label: "Điện thoại" },
      { name: "email", label: "Email" },
      { name: "address", label: "Địa chỉ" },
      { name: "note", label: "Ghi chú" },
    ],
  },
  products: {
    table: "product_services", mod: "kinh_doanh", title: "Hàng hóa & dịch vụ", noun: "hàng hóa", upsert: "code", minWrite: 3,
    fields: [
      { name: "code", label: "Mã hàng", required: true },
      { name: "name", label: "Tên hàng", required: true },
      { name: "kind", label: "Loại", type: "select", options: { thiet_bi: "Thiết bị", linh_kien: "Linh kiện", vat_tu: "Vật tư", dich_vu: "Dịch vụ" } },
      { name: "unit", label: "Đơn vị tính" },
      { name: "price", label: "Đơn giá", type: "money" },
      { name: "vat_rate", label: "VAT (%)", type: "number" },
      { name: "description", label: "Mô tả, quy cách" },
    ],
  },
  // 2 danh sách dưới nhập chủ yếu từ biểu mẫu MISA ở /bieu-mau
  employees: {
    table: "employees", mod: "ke_toan", title: "Danh mục nhân viên", noun: "nhân viên", upsert: "code",
    subtitle: "Theo danh mục nhân viên MISA",
    order: { col: "code", asc: true },
    fields: [
      { name: "code", label: "Mã nhân viên", required: true, list: true },
      { name: "name", label: "Tên nhân viên", required: true, list: true },
      { name: "title", label: "Chức danh", list: true },
      { name: "department", label: "Tên đơn vị", list: true },
      { name: "tax_code", label: "Mã số thuế", list: true },
      { name: "bank_account", label: "Số tài khoản", list: true },
      { name: "bank_name", label: "Tên ngân hàng" },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
  sales_ledger: {
    table: "sales_ledger", mod: "kinh_doanh", title: "Sổ chi tiết bán hàng", noun: "dòng bán hàng", sum: "revenue",
    subtitle: "Theo sổ chi tiết bán hàng MISA (2000 dòng mới nhất)",
    order: { col: "doc_date", asc: false },
    fields: [
      { name: "doc_date", label: "Ngày chứng từ", type: "date", required: true, list: true },
      { name: "doc_no", label: "Số chứng từ", required: true, list: true },
      { name: "invoice_no", label: "Số hóa đơn", list: true },
      { name: "customer_name", label: "Tên khách hàng", list: true },
      { name: "item_code", label: "Mã hàng", list: true },
      { name: "item_name", label: "Tên hàng", list: true },
      { name: "unit", label: "ĐVT" },
      { name: "quantity", label: "Số lượng bán", type: "number", list: true },
      { name: "unit_price", label: "Đơn giá", type: "money", list: true },
      { name: "revenue", label: "Doanh số bán", type: "money", list: true },
      { name: "return_qty", label: "Số lượng trả lại", type: "number" },
      { name: "return_amount", label: "Giá trị trả lại", type: "money" },
      { name: "vat", label: "Thuế GTGT", type: "money", list: true },
      { name: "note", label: "Ghi chú", wide: true },
    ],
  },
} satisfies Record<string, ResourceDef>;
export type ResKey = keyof typeof resources;
export const getRes = (k: string): ResourceDef | undefined => (resources as Record<string, ResourceDef>)[k];

// Giá trị ô nhập -> giá trị lưu DB (chuỗi rỗng = null; tiền làm tròn tới đồng)
export function parseField(f: FieldDef, raw: unknown): unknown {
  if (f.type === "bool") return raw === true || ["on", "1", "true", "có", "x"].includes(String(raw ?? "").trim().toLowerCase());
  const s = raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw ?? "").trim();
  if (!s) return null;
  if (f.type === "number" || f.type === "money") {
    const n = typeof raw === "number" ? raw : Number(s.replace(/[\s.](?=\d{3}(\D|$))/g, "").replace(",", "."));
    if (!Number.isFinite(n)) throw new Error(`${f.label}: "${s}" không phải số`);
    return f.type === "money" ? Math.round(n) : n;
  }
  if (f.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!m) throw new Error(`${f.label}: "${s}" không phải ngày (dd/mm/yyyy)`);
    return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  if (f.type === "select" && f.options && !(s in f.options)) {
    const k = Object.entries(f.options).find(([, v]) => v.toLowerCase() === s.toLowerCase())?.[0];
    if (!k) throw new Error(`${f.label}: "${s}" không hợp lệ`);
    return k;
  }
  return s;
}

"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, CreditCard, Plus, Search, TrendingUp, Wallet, X, Pencil, Trash2, Save } from "lucide-react";
import { deleteFinanceTransaction, saveFinanceTransaction } from "@/app/finance/actions";
import type { Tables } from "@/lib/supabase/database.types";

type Transaction = Tables<"finance_transactions">;
type TransactionType = "income" | "expense";
type PaymentMethod = "cash" | "card" | "bank_transfer" | "other";

const paymentLabels: Record<PaymentMethod, string> = {
  cash: "نقدی",
  card: "کارت‌خوان",
  bank_transfer: "کارت‌به‌کارت / انتقال",
  other: "سایر"
};

const money = (amount: number) => new Intl.NumberFormat("fa-IR").format(amount);
const dateLabel = (value: string) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(`${value}T12:00:00`));

export default function FinanceManager({ initialTransactions, summary, summaryError, canCreate, canUpdate, canDelete, loadError, today }: {
  initialTransactions: Transaction[];
  summary: { income_toman: number; expense_toman: number; transaction_count: number } | null;
  summaryError: string | null;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  loadError: string | null;
  today: string;
}) {
  const [transactions, setTransactions] = useState(initialTransactions);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | TransactionType>("all");
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const totals = summary ? { income: summary.income_toman, expense: summary.expense_toman } : null;

  const filtered = useMemo(() => transactions.filter((item) => {
    const matchesType = filter === "all" || item.transaction_type === filter;
    const search = query.trim().toLocaleLowerCase();
    const matchesQuery = !search || [item.title, item.category, item.reference_number ?? ""]
      .some((part) => part.toLocaleLowerCase().includes(search));
    return matchesType && matchesQuery;
  }), [transactions, filter, query]);

  function openCreate() {
    setEditing(null);
    setErrorMessage("");
    setSuccessMessage("");
    setModalOpen(true);
  }

  function openEdit(item: Transaction) {
    setEditing(item);
    setErrorMessage("");
    setSuccessMessage("");
    setModalOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveFinanceTransaction(form);
      if (result.error) {
        setErrorMessage(result.error);
        return;
      }
      setSuccessMessage(result.success ?? "ذخیره شد.");
      setModalOpen(false);
      window.location.reload();
    });
  }

  function remove(item: Transaction) {
    if (!window.confirm(`ثبت «${item.title}» حذف شود؟ این عملیات قابل بازگشت نیست.`)) return;
    startTransition(async () => {
      const result = await deleteFinanceTransaction(item.id);
      if (result.error) {
        setErrorMessage(result.error);
        return;
      }
      setTransactions((current) => current.filter((row) => row.id !== item.id));
      setSuccessMessage(result.success ?? "حذف شد.");
    });
  }

  return (
    <div className="content finance-content">
      <section className="welcome-row finance-welcome">
        <div>
          <div className="eyebrow"><span className="live-dot"/> دفتر مالی دستی · تومان</div>
          <h1>امور مالی</h1>
          <p>ثبت و پیگیری درآمد و هزینه‌ها؛ تمام مبالغ به تومان و بر اساس ثبت‌های دستی هستند.</p>
        </div>
        {canCreate && <button type="button" className="button button-primary finance-add-button" onClick={openCreate}><Plus size={16}/> ثبت تراکنش</button>}
      </section>

      {loadError && <section className="finance-alert" role="alert">{loadError}</section>}
      {summaryError && <section className="finance-alert" role="alert">{summaryError}</section>}
      {summaryError && <section className="finance-alert" role="alert">{summaryError}</section>}
      {errorMessage && !modalOpen && <section className="finance-alert" role="alert">{errorMessage}<button type="button" onClick={() => setErrorMessage("")} aria-label="بستن پیام"><X size={14}/></button></section>}
      {successMessage && !modalOpen && <section className="finance-success" role="status">{successMessage}</section>}

      <section className="finance-metrics" aria-label="خلاصه مالی">
        <article className="finance-metric finance-income">
          <div className="finance-metric-top"><span className="finance-metric-icon"><ArrowDownLeft size={18}/></span><span>مجموع درآمد ثبت‌شده</span></div>
          <strong>{totals ? money(totals.income) : "—"} <small>تومان</small></strong>
          <span className="finance-metric-note">بر اساس تمام ثبت‌های درآمدی</span>
        </article>
        <article className="finance-metric finance-expense">
          <div className="finance-metric-top"><span className="finance-metric-icon"><ArrowUpRight size={18}/></span><span>مجموع هزینه ثبت‌شده</span></div>
          <strong>{totals ? money(totals.expense) : "—"} <small>تومان</small></strong>
          <span className="finance-metric-note">بر اساس تمام ثبت‌های هزینه‌ای</span>
        </article>
        <article className="finance-metric finance-balance">
          <div className="finance-metric-top"><span className="finance-metric-icon"><Wallet size={18}/></span><span>مانده خالص ثبت‌ها</span></div>
          <strong>{totals ? money(totals.income - totals.expense) : "—"} <small>تومان</small></strong>
          <span className="finance-metric-note">درآمد منهای هزینه؛ نه موجودی بانکی</span>
        </article>
      </section>

      <section className="finance-ledger panel">
        <div className="finance-ledger-heading">
          <div><h2>دفتر ثبت تراکنش‌ها</h2><p>{(summary?.transaction_count ?? transactions.length).toLocaleString("fa-IR")} ثبت مالی · نمایش آخرین ۵۰۰ مورد</p></div>
          <span className="finance-live-tag"><i/> ثبت دستی</span>
        </div>
        <div className="finance-toolbar">
          <label className="finance-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی عنوان، دسته یا پیگیری..." aria-label="جستجوی تراکنش‌ها"/></label>
          <div className="finance-filters" role="group" aria-label="فیلتر نوع تراکنش">
            {([{ value: "all", label: "همه" }, { value: "income", label: "درآمد" }, { value: "expense", label: "هزینه" }] as const).map((option) =>
              <button key={option.value} type="button" className={filter === option.value ? "is-active" : ""} onClick={() => setFilter(option.value)} aria-pressed={filter === option.value}>{option.label}</button>
            )}
          </div>
        </div>

        {filtered.length ? <div className="finance-table-wrap">
          <table className="finance-table">
            <thead><tr><th>شرح تراکنش</th><th>دسته‌بندی</th><th>تاریخ</th><th>روش پرداخت</th><th>مبلغ</th><th>عملیات</th></tr></thead>
            <tbody>{filtered.map((item) => <tr key={item.id}>
              <td><div className="finance-transaction-title"><span className={item.transaction_type === "income" ? "income" : "expense"}>{item.transaction_type === "income" ? <ArrowDownLeft size={15}/> : <ArrowUpRight size={15}/>}</span><div><strong>{item.title}</strong>{item.reference_number && <small>شناسه: {item.reference_number}</small>}</div></div></td>
              <td><span className="finance-category">{item.category}</span></td>
              <td><span className="finance-date"><CalendarDays size={13}/>{dateLabel(item.transaction_date)}</span></td>
              <td><span className="finance-method"><CreditCard size={13}/>{paymentLabels[item.payment_method as PaymentMethod] ?? "سایر"}</span></td>
              <td><strong className={item.transaction_type === "income" ? "finance-amount-income" : "finance-amount-expense"}>{item.transaction_type === "income" ? "+" : "−"}{money(item.amount_toman)} <small>تومان</small></strong></td>
              <td><div className="finance-row-actions">
                {canUpdate && <button type="button" onClick={() => openEdit(item)} aria-label={`ویرایش ${item.title}`} title="ویرایش"><Pencil size={14}/></button>}
                {canDelete && <button type="button" className="danger" onClick={() => remove(item)} aria-label={`حذف ${item.title}`} title="حذف"><Trash2 size={14}/></button>}
                {!canUpdate && !canDelete && <span>—</span>}
              </div></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="finance-empty">
          <span><TrendingUp size={23}/></span>
          <strong>{transactions.length ? "تراکنشی با این فیلتر پیدا نشد" : "هنوز تراکنشی ثبت نشده است"}</strong>
          <p>{transactions.length ? "عبارت جستجو یا فیلتر نوع را تغییر بده." : "برای شروع دفتر مالی، اولین درآمد یا هزینه را ثبت کن."}</p>
          {!transactions.length && canCreate && <button className="button button-primary" type="button" onClick={openCreate}><Plus size={15}/> ثبت اولین تراکنش</button>}
        </div>}
        <div className="finance-footer"><span>نمایش آخرین ۵۰۰ مورد</span><span>واحد مبالغ: تومان</span></div>
      </section>

      <section className="finance-disclaimer"><span className="finance-disclaimer-mark">i</span><p>این دفتر فقط ثبت دستی اطلاعات مالی است. اتصال بانکی، درگاه پرداخت، فاکتور رسمی، بدهی هنرجویان و تطبیق خودکار تراکنش‌ها در این نسخه فعال نیستند.</p></section>

      {modalOpen && <div className="finance-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isPending) setModalOpen(false); }}>
        <section className="finance-modal" role="dialog" aria-modal="true" aria-labelledby="finance-form-title">
          <div className="finance-modal-heading"><div><span className="eyebrow"><span className="live-dot"/> دفتر مالی نُواپنل</span><h2 id="finance-form-title">{editing ? "ویرایش تراکنش" : "ثبت تراکنش جدید"}</h2></div><button type="button" className="icon-button" onClick={() => setModalOpen(false)} aria-label="بستن فرم"><X size={18}/></button></div>
          <form onSubmit={submit}>
            <input type="hidden" name="id" value={editing?.id ?? ""}/>
            <div className="finance-form-type" role="group" aria-label="نوع تراکنش">
              <label className={editing?.transaction_type === "income" || !editing ? "income-selected" : ""}><input type="radio" name="transaction_type" value="income" defaultChecked={editing?.transaction_type !== "expense"}/> <ArrowDownLeft size={16}/> درآمد</label>
              <label className={editing?.transaction_type === "expense" ? "expense-selected" : ""}><input type="radio" name="transaction_type" value="expense" defaultChecked={editing?.transaction_type === "expense"}/> <ArrowUpRight size={16}/> هزینه</label>
            </div>
            <div className="finance-form-grid">
              <label>عنوان تراکنش *<input name="title" required minLength={2} maxLength={140} defaultValue={editing?.title ?? ""} placeholder="مثلاً شهریه دوره یا اجاره سالن"/></label>
              <label>دسته‌بندی *<input name="category" required minLength={2} maxLength={80} list="finance-categories" defaultValue={editing?.category ?? ""} placeholder="مثلاً شهریه، تجهیزات، اجاره"/><datalist id="finance-categories"><option value="شهریه"/><option value="ثبت‌نام"/><option value="حقوق و دستمزد"/><option value="اجاره"/><option value="تجهیزات"/><option value="حمل‌ونقل"/><option value="تبلیغات"/><option value="سایر"/></datalist></label>
              <label className="finance-form-full">مبلغ به تومان *<div className="finance-amount-input"><input name="amount_toman" type="number" inputMode="numeric" min="1" max="9007199254740991" step="1" required defaultValue={editing?.amount_toman ?? ""} placeholder="مبلغ را به عدد وارد کن"/><span>تومان</span></div></label>
              <label>تاریخ تراکنش *<input name="transaction_date" type="date" required defaultValue={editing?.transaction_date ?? today}/></label>
              <label>روش پرداخت<select name="payment_method" defaultValue={editing?.payment_method ?? "other"}><option value="cash">نقدی</option><option value="card">کارت‌خوان</option><option value="bank_transfer">کارت‌به‌کارت / انتقال</option><option value="other">سایر</option></select></label>
              <label className="finance-form-full">شناسه پیگیری<input name="reference_number" maxLength={120} defaultValue={editing?.reference_number ?? ""} placeholder="اختیاری"/></label>
              <label className="finance-form-full">توضیحات<textarea name="description" maxLength={1000} rows={3} defaultValue={editing?.description ?? ""} placeholder="توضیحات داخلی اختیاری..."/></label>
            </div>
            {errorMessage && <div className="finance-alert" role="alert">{errorMessage}</div>}
            <div className="finance-modal-actions"><button type="button" className="button button-light" onClick={() => setModalOpen(false)} disabled={isPending}>انصراف</button><button type="submit" className="button button-primary" disabled={isPending}><Save size={15}/>{isPending ? "در حال ذخیره..." : "ذخیره تراکنش"}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}

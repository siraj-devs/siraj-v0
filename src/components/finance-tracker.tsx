"use client";

import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
  type ClubTransaction,
  type TransactionType,
} from "@/app/actions/transactions";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { FormDialog } from "@/components/dashboard/form-dialog";
import type { KebabMenuItem } from "@/components/dashboard/kebab-menu";
import { ListRowActions } from "@/components/dashboard/list-row-actions";
import {
  SearchFilterBar,
  matchesSelection,
} from "@/components/dashboard/search-filter-bar";
import { SegmentedChoiceField } from "@/components/dashboard/segmented-choice-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

type TypeFilter = TransactionType;

type TransactionFormState = {
  due_at: string;
  amount: string;
  type: TransactionType;
  note: string;
};

function todayInputValue() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const emptyForm = (): TransactionFormState => ({
  due_at: todayInputValue(),
  amount: "",
  type: "income",
  note: "",
});

function formatAmount(amount: number) {
  return new Intl.NumberFormat("ar-MA", {
    style: "currency",
    currency: "MAD",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("ar-MA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function FinanceTracker({
  initialTransactions,
  canManage,
  canEditTransactions,
}: {
  initialTransactions: ClubTransaction[];
  /** Add and delete. */
  canManage: boolean;
  /** Change an existing transaction: owner only. */
  canEditTransactions: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<TransactionFormState>(emptyForm);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter[]>([]);
  const [editing, setEditing] = useState<ClubTransaction | null>(null);
  const [deleting, setDeleting] = useState<ClubTransaction | null>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) closeModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modalOpen, pending]);

  const totals = useMemo(() => {
    return initialTransactions.reduce(
      (acc, tx) => {
        if (tx.type === "income") acc.income += tx.amount;
        else acc.expense += tx.amount;
        return acc;
      },
      { income: 0, expense: 0 },
    );
  }, [initialTransactions]);

  const balance = totals.income - totals.expense;
  const hasFilters = Boolean(query.trim()) || typeFilter.length > 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialTransactions.filter((tx) => {
      if (!matchesSelection(typeFilter, tx.type)) return false;
      if (!q) return true;
      return tx.note.toLowerCase().includes(q);
    });
  }, [initialTransactions, query, typeFilter]);

  function openCreate() {
    if (!canManage) return;
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  }

  function openEdit(tx: ClubTransaction) {
    setEditing(tx);
    setForm({
      due_at: tx.due_at,
      amount: String(tx.amount),
      type: tx.type,
      note: tx.note,
    });
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
    setForm(emptyForm());
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canManage) return;

    startTransition(async () => {
      const input = {
        due_at: form.due_at,
        amount: Number(form.amount),
        type: form.type,
        note: form.note,
      };
      const result = editing
        ? await updateTransaction(editing.id, input)
        : await createTransaction(input);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(editing ? "تم حفظ التعديلات" : "تمت إضافة المعاملة");
      closeModal();
      router.refresh();
    });
  }

  function onConfirmDelete() {
    if (!canManage || !deleting) return;
    startTransition(async () => {
      const result = await deleteTransaction(deleting.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("تم حذف المعاملة");
      setDeleting(null);
      router.refresh();
    });
  }

  function transactionActions(tx: ClubTransaction): KebabMenuItem[] {
    const actions: KebabMenuItem[] = [];
    if (canEditTransactions) {
      actions.push({
        key: "edit",
        label: "تعديل المعاملة",
        icon: <Pencil className="size-4" />,
        onClick: () => openEdit(tx),
      });
    }
    if (canManage) {
      actions.push({
        key: "delete",
        label: "حذف المعاملة",
        icon: <Trash2 className="size-4" />,
        variant: "destructive",
        onClick: () => setDeleting(tx),
      });
    }
    return actions;
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16 md:gap-10">
      <DashboardHeader
        eyebrow="إدارة الصندوق"
        title="المالية"
        description="تتبّع مداخيل ومصاريف النادي، وسجّل كل معاملة بتاريخ استحقاقها."
        action={
          canManage ? (
            <Button onClick={openCreate} className="gap-2">
              <Plus className="size-4" />
              معاملة جديدة
            </Button>
          ) : undefined
        }
        stats={[
          {
            key: "all",
            label: "الرصيد",
            value: formatAmount(balance),
            icon: <Wallet />,
            valueClassName: balance < 0 ? "text-rose-700" : undefined,
          },
          {
            key: "income",
            label: "إجمالي الدخل",
            value: formatAmount(totals.income),
            icon: <ArrowDownLeft />,
            valueClassName: "text-emerald-700",
          },
          {
            key: "expense",
            label: "إجمالي المصروف",
            value: formatAmount(totals.expense),
            icon: <ArrowUpRight />,
            valueClassName: "text-rose-700",
          },
        ]}
        activeStats={typeFilter.length > 0 ? typeFilter : ["all"]}
        onStatClick={(key) => setTypeFilter(key === "all" ? [] : [key])}
        // One per row on phones: amounts are too long for half the width.
        statsClassName="grid-cols-1 sm:grid-cols-3"
      />

      <SearchFilterBar
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder="ابحث في الملاحظات…"
        menuTitle="تصفية المالية"
        onReset={() => setTypeFilter([])}
        groups={[
          {
            title: "النوع",
            selected: typeFilter,
            onChange: (next) => setTypeFilter(next as TypeFilter[]),
            options: [
              {
                key: "income",
                label: "دخل",
                tone: "emerald",
                icon: <ArrowDownLeft />,
              },
              {
                key: "expense",
                label: "مصروف",
                tone: "rose",
                icon: <ArrowUpRight />,
              },
            ],
          },
        ]}
      />

      {filtered.length > 0 ? (
        <ul className="space-y-3">
          {filtered.map((tx) => (
            <TransactionRow
              key={tx.id}
              transaction={tx}
              actions={transactionActions(tx)}
              menuOpen={openMenuId === tx.id}
              onMenuToggle={() =>
                setOpenMenuId((id) => (id === tx.id ? null : tx.id))
              }
              onMenuClose={() => setOpenMenuId(null)}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Wallet className="size-5" />
          </span>
          <p className="mt-4 font-kufam text-lg text-foreground">
            {hasFilters ? "لا نتائج" : "لا معاملات بعد"}
          </p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {hasFilters
              ? "لا توجد معاملة تطابق البحث أو التصفية."
              : canManage
                ? "أضف أول دخل أو مصروف للنادي."
                : "تظهر المعاملات هنا فور تسجيلها."}
          </p>
          {hasFilters ? (
            <Button
              size="sm"
              variant="outline"
              className="mt-5"
              onClick={() => {
                setQuery("");
                setTypeFilter([]);
              }}
            >
              مسح الفلاتر
            </Button>
          ) : (
            canManage && (
              <Button size="sm" className="mt-5" onClick={openCreate}>
                <Plus />
                معاملة جديدة
              </Button>
            )
          )}
        </div>
      )}

      {canManage && modalOpen && (
        <FormDialog
          title={editing ? "تعديل المعاملة" : "معاملة جديدة"}
          onClose={closeModal}
          onSubmit={onSubmit}
          pending={pending}
          submitLabel={editing ? "حفظ التعديلات" : "إضافة المعاملة"}
        >
          <SegmentedChoiceField
            legend="النوع"
            name="transaction-type"
            value={form.type}
            onChange={(type) => setForm((prev) => ({ ...prev, type }))}
            options={[
              {
                value: "income",
                label: "دخل",
                icon: <ArrowDownLeft />,
                activeClassName:
                  "border-emerald-400/50 bg-emerald-50 text-emerald-900",
              },
              {
                value: "expense",
                label: "مصروف",
                icon: <ArrowUpRight />,
                activeClassName: "border-rose-400/50 bg-rose-50 text-rose-900",
              },
            ]}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="amount">المبلغ (درهم)</Label>
              <Input
                id="amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                required
                autoFocus
                placeholder="0.00"
                value={form.amount}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, amount: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="due_at">تاريخ الاستحقاق</Label>
              <Input
                id="due_at"
                type="date"
                required
                value={form.due_at}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, due_at: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">ملاحظة (اختياري)</Label>
            <Input
              id="note"
              type="text"
              maxLength={500}
              placeholder="مثال: تبرع لفعالية، شراء مستلزمات…"
              value={form.note}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, note: e.target.value }))
              }
            />
          </div>
        </FormDialog>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleting)}
        title="حذف المعاملة"
        description={
          deleting
            ? `هل تريد حذف معاملة «${deleting.note || formatAmount(deleting.amount)}»؟`
            : ""
        }
        pending={pending}
        onCancel={() => {
          if (!pending) setDeleting(null);
        }}
        onConfirm={onConfirmDelete}
      />
    </div>
  );
}

function TransactionRow({
  transaction,
  actions,
  menuOpen,
  onMenuToggle,
  onMenuClose,
}: {
  transaction: ClubTransaction;
  /** Empty when the member can only view. */
  actions: KebabMenuItem[];
  menuOpen: boolean;
  onMenuToggle: () => void;
  onMenuClose: () => void;
}) {
  const isIncome = transaction.type === "income";

  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/80 p-3 transition-colors hover:border-primary/35 sm:gap-4 sm:px-4">
      <div className="min-w-0 flex-1 space-y-1.5">
        <p
          className={`font-kufam text-xl font-medium tabular-nums ${
            isIncome ? "text-emerald-700" : "text-rose-700"
          }`}
        >
          {/* Color and sign show the type; screen readers need the word. */}
          <span className="sr-only">{isIncome ? "دخل" : "مصروف"} </span>
          {isIncome ? "+" : "−"}
          {formatAmount(transaction.amount)}
        </p>
        <div className="flex items-start gap-3">
          {transaction.note && (
            <p className="line-clamp-2 min-w-0 text-sm leading-6 break-words text-foreground">
              {transaction.note}
            </p>
          )}
          <p className="flex shrink-0 items-center gap-1.5 text-xs leading-6 text-muted-foreground">
            <CalendarDays className="size-3.5" aria-hidden />
            {formatDate(transaction.due_at)}
          </p>
        </div>
      </div>

      {actions.length > 0 && (
        <ListRowActions
          items={actions}
          open={menuOpen}
          onToggle={onMenuToggle}
          onClose={onMenuClose}
          ariaLabel="خيارات المعاملة"
        />
      )}
    </li>
  );
}

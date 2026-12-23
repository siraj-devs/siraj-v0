"use client";

import {
  createInventoryItem,
  getInventoryMovements,
  recordInventoryMovement,
  updateInventoryItem,
} from "@/app/actions/inventory";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { ThumbnailField } from "@/components/dashboard/thumbnail-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  applyMovement,
  INVENTORY_DESCRIPTION_MAX,
  INVENTORY_IMAGE_ACCEPT,
  INVENTORY_NAME_MAX,
  INVENTORY_NOTE_MAX,
  INVENTORY_QUANTITY_MAX,
  inventoryImageError,
  validateMovementNote,
  type InventoryItem,
  type InventoryMovement,
  type MovementKind,
} from "@/lib/inventory";
import { ArrowLeft, History } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { toast } from "sonner";

function useEscape(onEscape: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onEscape, enabled]);
}

/** Creates an item, or edits `item`'s details when given. */
export function InventoryItemDialog({
  item,
  onClose,
}: {
  item: InventoryItem | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [quantity, setQuantity] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  useEscape(onClose, !pending);

  useEffect(() => {
    if (!image) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  function onImageChange(file: File | null) {
    const error = file && inventoryImageError(file);
    if (error) {
      toast.error(error);
      return;
    }
    setImage(file);
    setImageRemoved(file === null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const formData = new FormData();
    formData.set("name", name);
    formData.set("description", description);
    if (image) formData.set("image", image);
    if (item) {
      if (imageRemoved) formData.set("removeImage", "1");
    } else {
      formData.set("quantity", quantity);
    }

    startTransition(async () => {
      const result = item
        ? await updateInventoryItem(item.id, formData)
        : await createInventoryItem(formData);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(item ? "تم حفظ التعديلات" : "تمت إضافة العنصر");
      onClose();
      router.refresh();
    });
  }

  return (
    <FormDialog
      title={item ? "تعديل العنصر" : "عنصر جديد"}
      description={
        item ? "لتغيير الكمية استخدم زرّي «إضافة» و«سحب»." : undefined
      }
      onClose={onClose}
      onSubmit={onSubmit}
      pending={pending}
      submitLabel={item ? "حفظ التعديلات" : "إضافة العنصر"}
    >
      <div className="space-y-2">
        <Label htmlFor="item-name">الاسم</Label>
        <Input
          id="item-name"
          required
          autoFocus
          maxLength={INVENTORY_NAME_MAX}
          placeholder="مثال: كراسي قابلة للطي"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      {!item && (
        <div className="space-y-2">
          <Label htmlFor="item-quantity">الكمية الحالية</Label>
          <Input
            id="item-quantity"
            type="number"
            inputMode="numeric"
            required
            min={0}
            max={INVENTORY_QUANTITY_MAX}
            step={1}
            placeholder="0"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="item-description">الوصف (اختياري)</Label>
        <Textarea
          id="item-description"
          maxLength={INVENTORY_DESCRIPTION_MAX}
          placeholder="اللون أو المقاس أو مكان الحفظ…"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>

      <ThumbnailField
        label="الصورة (اختياري)"
        imageUrl={
          previewUrl ?? (imageRemoved ? null : (item?.image_url ?? null))
        }
        onChange={onImageChange}
        accept={INVENTORY_IMAGE_ACCEPT}
        hint="JPEG، PNG، WebP، حتى 4 ميغابايت"
      />
    </FormDialog>
  );
}

/** Adds to or takes out of an item's quantity, previewing the result. */
export function InventoryMovementDialog({
  item,
  kind,
  onClose,
}: {
  item: InventoryItem;
  kind: MovementKind;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  useEscape(onClose, !pending);

  const adding = kind === "add";
  const movement = amount
    ? applyMovement(item.quantity, kind, Number(amount))
    : null;
  const error = movement && !movement.ok ? movement.error : null;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!movement?.ok) return;
    // `required` lets spaces through.
    const validNote = validateMovementNote(note);
    if (!validNote.ok) {
      toast.error(validNote.error);
      return;
    }

    startTransition(async () => {
      const result = await recordInventoryMovement({
        itemId: item.id,
        kind,
        amount: Number(amount),
        note: validNote.value,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `${adding ? "تمت الإضافة" : "تم السحب"}. الكمية الآن: ${result.quantity}`,
      );
      onClose();
      router.refresh();
    });
  }

  return (
    <FormDialog
      title={adding ? "إضافة كمية" : "سحب كمية"}
      description={item.name}
      onClose={onClose}
      onSubmit={onSubmit}
      pending={pending}
      submitLabel={adding ? "إضافة" : "سحب"}
    >
      <div className="space-y-2">
        <Label htmlFor="movement-amount">
          {adding ? "كم تريد أن تضيف؟" : "كم تريد أن تسحب؟"}
        </Label>
        <Input
          id="movement-amount"
          type="number"
          inputMode="numeric"
          required
          autoFocus
          step={1}
          placeholder="0"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "movement-error" : undefined}
          className={
            error ? "border-destructive focus-visible:ring-destructive/40" : ""
          }
        />
        {error && (
          <p
            id="movement-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {error}
          </p>
        )}
      </div>

      <dl
        aria-live="polite"
        className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/15 px-5 py-4"
      >
        <div>
          <dt className="text-xs text-muted-foreground">الآن</dt>
          <dd className="mt-1 font-kufam text-2xl text-foreground/70 tabular-nums">
            {item.quantity}
          </dd>
        </div>
        <ArrowLeft className="size-5 text-muted-foreground" aria-hidden />
        <div className="text-end">
          <dt className="text-xs text-muted-foreground">
            {adding ? "بعد الإضافة" : "بعد السحب"}
          </dt>
          <dd className="mt-1 font-kufam text-2xl font-semibold text-foreground tabular-nums">
            {movement?.ok ? movement.value.quantity : "…"}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <Label htmlFor="movement-note">ملاحظة</Label>
        <Input
          id="movement-note"
          required
          maxLength={INVENTORY_NOTE_MAX}
          placeholder={
            adding ? "مثال: شراء جديد" : "مثال: استُعملت في أمسية الخميس"
          }
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
    </FormDialog>
  );
}

function formatMovementDate(value: string) {
  return new Date(value).toLocaleString("ar-MA", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Read-only list of an item's quantity changes, newest first. */
export function InventoryHistoryDialog({
  item,
  onClose,
}: {
  item: InventoryItem;
  onClose: () => void;
}) {
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  useEscape(onClose);

  const load = useCallback(
    async (before?: number) => {
      setStatus("loading");
      try {
        const result = await getInventoryMovements(item.id, before);
        if (!result.success) {
          setStatus("error");
          return;
        }
        setMovements((prev) =>
          before === undefined
            ? result.movements
            : [...prev, ...result.movements],
        );
        setHasMore(result.hasMore);
        setStatus("ready");
      } catch {
        setStatus("error");
      }
    },
    [item.id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const oldestId = movements.at(-1)?.id;

  return (
    <FormDialog
      title="سجل الكمية"
      description={`${item.name}، الكمية الآن: ${item.quantity}`}
      onClose={onClose}
      cancelLabel="إغلاق"
      maxWidthClassName="max-w-lg"
    >
      {movements.length > 0 && (
        <ul className="divide-y divide-border/70">
          {movements.map((movement) => (
            <li key={movement.id} className="flex items-start gap-4 py-3">
              <span
                dir="ltr"
                className={`w-16 shrink-0 text-end font-kufam text-lg font-medium tabular-nums ${
                  movement.delta > 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {movement.delta > 0 ? "+" : "−"}
                {Math.abs(movement.delta)}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm break-words text-foreground">
                  {movement.note || (movement.delta > 0 ? "إضافة" : "سحب")}
                </p>
                <p className="text-xs leading-5 text-muted-foreground">
                  {movement.member_name ?? "عضو محذوف"}
                  <br />
                  {formatMovementDate(movement.created_at)}
                </p>
              </div>
              <p className="shrink-0 text-xs text-muted-foreground">
                الباقي{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {movement.quantity_after}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}

      {status === "loading" && (
        <div className="space-y-3" role="status" aria-label="جاري التحميل">
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
        </div>
      )}

      {status === "error" && (
        <div className="space-y-3 py-6 text-center" role="alert">
          <p className="text-sm text-muted-foreground">تعذر جلب سجل الكمية.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void load(oldestId)}
          >
            إعادة المحاولة
          </Button>
        </div>
      )}

      {status === "ready" && movements.length === 0 && (
        <div className="flex flex-col items-center py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <History className="size-5" />
          </span>
          <p className="mt-3 text-sm text-muted-foreground">
            لم تتغير كمية هذا العنصر بعد.
          </p>
        </div>
      )}

      {status === "ready" && hasMore && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="w-full"
          onClick={() => void load(oldestId)}
        >
          عرض الأقدم
        </Button>
      )}
    </FormDialog>
  );
}

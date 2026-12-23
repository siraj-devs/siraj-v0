import {
  getArchivedInventoryItems,
  getInventoryItems,
} from "@/app/actions/inventory";
import { InventoryManager } from "@/components/inventory/inventory-manager";
import { gateDashboardPage } from "@/lib/dashboard-gate";
import { INVENTORY_PATH } from "@/lib/inventory";

export default async function StoragePage() {
  const { canEdit, isOwner } = await gateDashboardPage(INVENTORY_PATH);
  const [items, archivedItems] = await Promise.all([
    getInventoryItems(),
    canEdit ? getArchivedInventoryItems() : [],
  ]);

  return (
    <div className="py-6 md:py-10">
      <InventoryManager
        items={items}
        archivedItems={archivedItems}
        canManage={canEdit}
        canDelete={isOwner}
      />
    </div>
  );
}

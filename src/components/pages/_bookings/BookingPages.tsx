"use client";

import { ImageCell } from "@/components/common/table/columns/img-cell";
import { useCityStore } from "@/store/cityStore";
import CitySelector from "@/components/shared/CitySelector";
import { useIsCityAdmin } from "@/hooks/useIsMainAdmin";
import { useIsMainAdmin } from "@/hooks/useIsMainAdmin";
import { BookingOwnerGrant } from "./BookingOwnerGrant";
import { Badge } from "@/components/ui/badge";
import BookingCrud, { CrudColumn } from "./BookingCrud";
import { FieldDef, loc } from "./booking-utils";

const nameCol: CrudColumn = {
  key: "name",
  label: "Name",
  render: (row, { locale }) => loc(row.name ?? row.label ?? row.title, locale) || "-"
};

const imgCol = (key: string, label = "Image"): CrudColumn => ({
  key,
  label,
  render: row => {
    const v = Array.isArray(row[key]) ? row[key][0] : row[key];
    return typeof v === "string" && v ? (
      <div className="h-12 w-16 overflow-hidden rounded">
        <ImageCell cell={v} />
      </div>
    ) : (
      "-"
    );
  }
});

const cityCol: CrudColumn = {
  key: "cityId",
  label: "City",
  render: (row, { locale }) => loc(row.City?.name, locale) || `#${row.cityId}`
};

const activeCol = (key = "isActive"): CrudColumn => ({
  key,
  label: key === "isFeatured" ? "Featured" : "Booking active",
  render: row => <Badge variant={row[key] ? "default" : "secondary"}>{row[key] ? "✓" : "✗"}</Badge>
});

const cityField: FieldDef = { name: "cityId", label: "City", type: "remote", required: true, readOnlyOnEdit: false };

// ---------------------------------------------------------------- categories
export function BookingCategoriesPage() {
  return (
    <BookingCrud
      title="Booking Categories"
      endpoint="bookingCategories"
      permissionKey="booking-categories"
      multipart
      filters={[{ kind: "city" }]}
      note="Booking category guide"
      columns={[
        nameCol,
        imgCol("image"),
        { key: "type", label: "Type" },
        cityCol,
        { key: "sortOrder", label: "Sort order" },
        activeCol()
      ]}
      fields={[
        { name: "name", label: "Name", type: "localized", required: true },
        { name: "image", label: "Image", type: "file" },
        {
          name: "type",
          label: "Type",
          type: "select",
          options: [
            { value: "GENERIC", label: "GENERIC" },
            { value: "TABLE_RESERVATION", label: "TABLE_RESERVATION" }
          ]
        },
        cityField,
        { name: "sortOrder", label: "Sort order", type: "number" },
        { name: "isActive", label: "Booking active", type: "bool" }
      ]}
    />
  );
}

// -------------------------------------------------------------------- places
export function BookingPlacesPage() {
  const main = useIsMainAdmin();
  const owner: CrudColumn = {
    key: "owner", label: "Activity owner",
    render: (row, {locale}) => <BookingOwnerGrant placeId={row.id} name={loc(row.name,locale)} />
  };
  return (
    <BookingCrud
      title="Booking Places"
      note="Link each table reservation place to one restaurant branch. Add table types and slots, with capacity in tables and guest limit per table. The restaurant sets the reservation fee."
      endpoint="bookingPlaces"
      permissionKey="booking-places"
      multipart
      filters={[
        { kind: "city" },
        { kind: "remote", param: "categoryId", label: "Category", endpoint: "bookingCategories" },
        { kind: "text", param: "search", label: "Search" },
        {
          kind: "select",
          param: "featured",
          label: "Featured",
          options: [
            { value: "true", label: "Yes" },
            { value: "false", label: "No" }
          ]
        }
      ]}
      prefillFromFilters={["categoryId"]}
      columns={[
        nameCol,
        ...(main ? [owner] : []),
        imgCol("cover", "Cover"),
        { key: "categoryId", label: "Category", render: (row, { locale }) => loc(row.Category?.name, locale) || `#${row.categoryId}` },
        cityCol,
        { key: "rating", label: "Rating" },
        activeCol("isFeatured"),
        activeCol()
      ]}
      fields={[
        {
          name: "categoryId",
          label: "Category",
          type: "remote",
          required: true,
          cityScoped: true,
          remote: { endpoint: "bookingCategories" }
        },
        cityField,
        { name: "instantConfirm", label: "تأكيد فوري عند الوصول أو الدفع بالمحفظة (التحويل يحتاج مراجعة)", type: "bool" },
        { name: "allowReschedule", label: "السماح بتغيير الموعد قبل مهلة الإلغاء بنفس السعر", type: "bool" },
        { name: "fixedDeposit", label: "عربون ثابت بالجنيه بدل النسبة (صفر لاستخدام النسبة)", type: "number" },
        { name: "prepayPercent", label: "Prepayment percentage (0 on arrival, 100 in full, default 100)", type: "number" },
        { name: "cancellationHours", label: "Free cancellation cutoff in hours (default 0)", type: "number" },
        { name: "lateRefundPercent", label: "Late refund percentage of advance (default 100)", type: "number" },
        { name: "diningBranchId", label: "Restaurant branch (tables only)", type: "remote", cityScoped: true, readOnlyOnEdit: true, remote: { endpoint: "diningBranches" } },
        { name: "name", label: "Name", type: "localized", required: true },
        { name: "description", label: "Description", type: "localizedText" },
        { name: "cover", label: "Cover", type: "file", required: true },
        { name: "images", label: "Gallery", type: "files" },
        { name: "address", label: "Address", type: "text" },
        { name: "lat", label: "Latitude", type: "number" },
        { name: "lng", label: "Longitude", type: "number" },
        { name: "phone", label: "Phone", type: "text" },
        { name: "isFeatured", label: "Featured", type: "bool" },
        { name: "isActive", label: "Booking active", type: "bool" },
        { name: "sortOrder", label: "Sort order", type: "number" }
      ]}
    />
  );
}

// --------------------------------------------------------------------- items
export function BookingItemsPage() {
  const cityId=useCityStore(s=>s.selectedCityId);
  const managed=useIsCityAdmin();
  return (<div className="space-y-4">
    {!managed && <CitySelector />}
    <BookingCrud key={cityId ?? "all"}
      title="Booking Items"
      endpoint="bookingItems"
      permissionKey="booking-items"
      multipart
      requiredFilters={["placeId"]}
      prefillFromFilters={["placeId"]}
      filters={[{ kind: "remote", param: "placeId", label: "Place", endpoint: "bookingPlaces", required: true }]}
      note="Reservation configuration guide"
      columns={[
        nameCol,
        imgCol("images", "Images"),
        { key: "price", label: "Price" },
        { key: "bookingFee", label: "Booking fee" },
        { key:"activityType",label:"Activity template" },
        { key: "total", label: "Total", render: row => row.offerRules?.some((r:any)=>r.active) ? "حسب الموعد" : ((Math.round(Number(row.price)*100) - Math.round(Math.round(Number(row.price)*100) * (row.bookingMode === "LEGACY" ? 0 : Number(row.discountPercent || 0)) / 100)) / 100 + Number(row.bookingFee)).toFixed(2) },
        activeCol()
      ]}
      fields={[
        {
          name: "placeId",
          label: "Place",
          type: "remote",
          required: true,
          readOnlyOnEdit:true,
          remote: { endpoint: "bookingPlaces", params: cityId?{cityId}:{} }
        },
        { name: "name", label: "Name", type: "localized", required: true },
        { name: "description", label: "Description", type: "localizedText" },
        { name: "images", label: "Images", type: "files" },
        { name: "price", label: "Price", type: "number", required: true },
        { name:"activityType", label:"Activity template",type:"select",options:[{"value": "CUSTOM", "label": "Template CUSTOM"}, {"value": "TABLE", "label": "Template TABLE"}, {"value": "CAFE", "label": "Template CAFE"}, {"value": "PITCH", "label": "Template PITCH"}, {"value": "HOTEL", "label": "Template HOTEL"}, {"value": "CHALET", "label": "Template CHALET"}, {"value": "HALL", "label": "Template HALL"}, {"value": "STUDIO", "label": "Template STUDIO"}] },
        { name: "bookingMode", label: "Reservation mode", type: "select", options: [
          {value:"LEGACY", label:"Original booking"},
          {value:"PERIOD", label:"Fixed session"},
          {value:"HOUR", label:"Hourly booking"},
          {value:"NIGHT", label:"Nightly booking"}
        ] },
        { name: "maxPeriods", label: "Maximum hours or nights", type: "number" },
        { name: "guestLimit", label: "Guest limit per reservation", type: "number" },
        { name:"offerRules",label:"Advanced offers",type:"offers" },
        { name: "discountPercent", label: "Reservation discount percent", type: "number" },
        { name: "bookingFee", label: "Booking fee", type: "number", required: true, help: "Part of the total, not added on top of it in the app." },
        { name: "isActive", label: "Booking active", type: "bool" },
        { name: "sortOrder", label: "Sort order", type: "number" }
      ]}
    />
    </div>
  );
}

// -------------------------------------------------------------------- fields
export function BookingFieldsPage() {
  return (
    <BookingCrud
      title="Booking Fields"
      endpoint="bookingFields"
      permissionKey="booking-fields"
      paginated={false}
      filters={[
        { kind: "remote", param: "categoryId", label: "Category", endpoint: "bookingCategories" },
        { kind: "number", param: "itemId", label: "Item ID" }
      ]}
      prefillFromFilters={["categoryId", "itemId"]}
      note="Extra questions asked in the booking request. Set a category OR an item, not both. Choose a filter first."
      columns={[
        { key: "key", label: "Key" },
        nameCol,
        { key: "type", label: "Type" },
        { key: "required", label: "Required", render: row => (row.required ? "✓" : "-") },
        { key: "sortOrder", label: "Sort order" },
        activeCol()
      ]}
      fields={[
        { name: "categoryId", label: "Category", type: "remote", remote: { endpoint: "bookingCategories" } },
        { name: "itemId", label: "Item ID", type: "number" },
        { name: "key", label: "Key", type: "text", required: true },
        { name: "label", label: "Label", type: "localized", required: true },
        {
          name: "type",
          label: "Type",
          type: "select",
          options: ["TEXT", "NUMBER", "SELECT", "DATE", "BOOLEAN"].map(v => ({ value: v, label: v }))
        },
        {
          name: "options",
          label: "Options",
          type: "choices",
          required: true,
          visibleWhen: { field: "type", value: "SELECT" },
        },
        { name: "required", label: "Required", type: "bool" },
        { name: "sortOrder", label: "Sort order", type: "number" },
        { name: "isActive", label: "Booking active", type: "bool" }
      ]}
    />
  );
}

// ------------------------------------------------------------------- banners
export function BookingBannersPage() {
  return (
    <BookingCrud
      title="Booking Banners"
      endpoint="bookingBanners"
      permissionKey="booking-banners"
      multipart
      filters={[{ kind: "city" }]}
      columns={[
        imgCol("image"),
        nameCol,
        { key: "targetType", label: "Target" },
        cityCol,
        { key: "order", label: "Order" },
        activeCol("active")
      ]}
      fields={[
        { name: "image", label: "Image", type: "file", required: true },
        { name: "title", label: "Title", type: "localized" },
        cityField,
        {
          name: "targetType",
          label: "Target",
          type: "select",
          options: ["NONE", "PLACE", "CATEGORY", "URL"].map(v => ({ value: v, label: v }))
        },
        { name: "placeId", label: "Place", type: "remote", required: true, cityScoped: true,
          remote: { endpoint: "bookingPlaces", params: { isActive: true } }, visibleWhen: { field: "targetType", value: "PLACE" } },
        { name: "categoryId", label: "Category", type: "remote", required: true, cityScoped: true,
          remote: { endpoint: "bookingCategories", params: { isActive: true } }, visibleWhen: { field: "targetType", value: "CATEGORY" } },
        { name: "clickUrl", label: "URL", type: "text", required: true, placeholder: "https://…",
          visibleWhen: { field: "targetType", value: "URL" } },
        { name: "order", label: "Order", type: "number" },
        { name: "active", label: "Booking active", type: "bool" },
        { name: "startDate", label: "Start date", type: "datetime" },
        { name: "endDate", label: "End date", type: "datetime" }
      ]}
    />
  );
}

// ------------------------------------------------------------ payment settings
export function BookingPaymentSettingsPage() {
  return (
    <BookingCrud
      title="Booking Payment Settings"
      endpoint="bookingPaymentSettings"
      permissionKey="booking-payment-settings"
      paginated={false}
      filters={[{ kind: "city" }]}
      note="Each city has its own wallet number. The customer sees it in the app, pays by e-wallet transfer, and uploads the receipt with the booking."
      columns={[
        cityCol,
        { key: "walletType", label: "Wallet type" },
        { key: "walletNumber", label: "Wallet number" },
        { key: "accountName", label: "Account name" },
        activeCol()
      ]}
      fields={[
        { name: "cityId", label: "City", type: "remote", required: true, readOnlyOnEdit: true },
        { name: "walletType", label: "Wallet type", type: "localized", help: "e.g. Vodafone Cash / InstaPay" },
        { name: "walletNumber", label: "Wallet number", type: "text", required: true },
        { name: "accountName", label: "Account name", type: "text" },
        { name: "instructions", label: "Instructions", type: "localizedText" },
        { name: "isActive", label: "Booking active", type: "bool" }
      ]}
    />
  );
}

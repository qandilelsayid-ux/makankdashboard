// Red number next to a sidebar link (hidden at 0).
const countBadge = (count?: number) =>
  count && count > 0 ? (
    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-bold text-white bg-red-500 rounded-full animate-pulse">
      {count > 99 ? "99+" : count}
    </span>
  ) : undefined;

export const links = ({
  permissions,
  isMainAdmin = false,
  pendingReservationsCount,
  pendingBookingsCount,
  pendingShippingCount,
  martPendingCount,
  kioskPendingCount,
  pausedProductsCount
}: {
  permissions: Permission;
  isMainAdmin?: boolean;
  pendingReservationsCount?: number;
  pendingBookingsCount?: number;
  pendingShippingCount?: number;
  // Mart / Kiosk orders waiting for the admin (PENDING).
  martPendingCount?: number;
  kioskPendingCount?: number;
  // Products paused for a while ("موقوف مؤقتًا").
  pausedProductsCount?: number;
}): NavItem[] => {
  return (
    [

      // Home: staff who handle orders see it too (without the money columns).
      (isMainAdmin || permissions?.orders?.get || permissions?.Orders?.get) && {
        title: "Dashboard",
        url: "/dashboard"
      },
      isMainAdmin && {
        title: "financialOverview",
        url: "/dashboard/financial-overview"
      },
      (permissions?.statistics?.get || permissions?.analytics?.get) && {
        title: "activityAnalytics",
        url: "/analytics"
      },
      permissions?.logs?.get && {
        title: "activityLogs",
        url: "/logs"
      },
      permissions?.Stores?.get && {
        title: "stores",
        url: "/stores"
      },
      (permissions?.Stores?.get || permissions?.stores?.get) && {
        title: "Kiosk",
        url: "/kiosk"
      },
      // The mart has its own role (mart permission); operations don't see it.
      permissions?.mart?.get && {
        title: "Mart",
        url: "/mart"
      },
      // Prices & offers = commission / discounts: main admin only.
      permissions?.["store-commission"]?.get && {
        title: "pricingOffers",
        url: "/pricing"
      },
      // Zone delivery prices & announcements: needs its own permission (main admin).
      isMainAdmin && {
        title: "storePricingAndAnnouncements",
        url: "/stores/pricing-announcements"
      },
      (permissions?.["store-templates"]?.get || permissions?.storeTemplates?.get) && {
        title: "storeTemplates",
        url: "/store-templates"
      },
      permissions?.Schedule?.get && {
        title: "schedule",
        url: "/schedule"
      },
      permissions?.Branches?.get && {
        title: "branches",
        url: "/branches"
      },

      permissions?.Service?.get && {
        title: "services",
        url: "/services"
      },

      // Hidden products: "موقوف مؤقتًا" (reopened all at once) and "غير متاح".
      permissions?.Service?.get && {
        title: "unavailableProducts",
        url: "/unavailable-products",
        info: countBadge(pausedProductsCount)
      },

      permissions?.Service?.get && {
        title: "Offers",
        url: "/offers"
      },

      (permissions?.Banners?.get ||
        permissions?.banners?.get ||
        permissions?.["special-delivery-banners"]?.get ||
        permissions?.specialDeliveryBanners?.get ||
        permissions?.Rating?.get ||
        permissions?.rating?.get ||
        permissions?.Coupons?.get ||
        permissions?.coupons?.get ||
        permissions?.Service?.get ||
        permissions?.services?.get ||
        permissions?.["Social Media"]?.get ||
        permissions?.socialMedia?.get ||
        permissions?.["store-categories"]?.get ||
        permissions?.campaigns?.get ||
        permissions?.["variation-templates"]?.get ||
        permissions?.["fortune-wheel"]?.get) && {
        title: "content",
        items: [
          (permissions?.Banners?.get || permissions?.banners?.get) && {
            title: "homeBuilder",
            url: "/home-builder"
          },
          (permissions?.Banners?.get || permissions?.banners?.get) && {
            title: "banners",
            url: "/banners"
          },
          (permissions?.["special-delivery-banners"]?.get || permissions?.specialDeliveryBanners?.get || permissions?.Banners?.get || permissions?.banners?.get) && {
            title: "specialDeliveryBanners",
            url: "/special-delivery-banners"
          },
          (permissions?.Banners?.get || permissions?.banners?.get || permissions?.["fortune-wheel"]?.get) && {
            title: "fortuneWheel",
            url: "/banners/fortune-wheel"
          },
          permissions?.campaigns?.get && {
            title: "campaignsCenter",
            url: "/campaigns"
          },
          (permissions?.Rating?.get || permissions?.rating?.get) && {
            title: "rating",
            url: "/rating"
          },
          (permissions?.Coupons?.get || permissions?.coupons?.get) && {
            title: "coupons",
            url: "/coupons"
          },
          (permissions?.["variation-templates"]?.get || permissions?.variationTemplate?.get) && {
            title: "variationTemplate",
            url: "/variationTemplate"
          },
          (permissions?.["Social Media"]?.get || permissions?.socialMedia?.get) && {
            title: "socialMedia",
            url: "/socialMedia"
          }
        ].filter(Boolean)
      },

      (isMainAdmin || permissions?.Roles?.get ||
        permissions?.Permissions?.get ||
        permissions?.Users?.get ||
        permissions?.Employees?.get ||
        permissions?.Customers?.get ||
        permissions?.delivery?.get ||
        permissions?.specialists?.get ||
        permissions?.["driver-incentives"]?.get) && {
        title: "users & access",
        items: [
          permissions?.Roles?.get && {
            title: "roles",
            url: "/roles"
          },
          // The permissions table itself is the main admin's (a city admin only
          // picks from his own permissions inside a role).
          isMainAdmin && permissions?.Permissions?.get && {
            title: "permissions",
            url: "/permissions"
          },
          permissions?.delivery?.get && {
            title: "delivery",
            url: "/delivery"
          },
          (isMainAdmin || permissions?.delivery?.get) && {
            title: "driverAttendance",
            url: "/driver-attendance"
          },
          (isMainAdmin || permissions?.delivery?.get) && {
            title: "driverShiftBoard",
            url: "/driver-shift-board"
          },
          (isMainAdmin || permissions?.["driver-incentives"]?.get) && {
            title: "driverIncentives",
            url: "/driver-incentives"
          },
          (permissions?.accounting?.get || permissions?.withdraw?.get || permissions?.["driver-commission"]?.get) && {
            title: "driverCommissionReport",
            url: "/driver-commission"
          },
          (permissions?.["driver-points"]?.get || permissions?.["Driver Points & Levels"]?.get) && {
            title: "driverPoints",
            url: "/driver-points"
          },
          permissions?.Users?.get && {
            title: "users",
            url: "/users"
          },
          permissions?.Employees?.get && {
            title: "employees",
            url: "/employees"
          },
          permissions?.Customers?.get && {
            title: "customers",
            url: "/customers"
          },
          (permissions?.notification?.get || permissions?.notifications?.get || permissions?.["system-notifications"]?.get || permissions?.Roles?.get || permissions?.["admin-notifications"]?.post) && {
            title: "notifications",
            url: "/notifications"
          }
        ].filter(Boolean)
      },

      (permissions?.Cities?.get || permissions?.cities?.get || permissions?.Zones?.get || permissions?.zones?.get) && {
        title: "locations",
        items: [
          (permissions?.Cities?.get || permissions?.cities?.get) && {
            title: "cities",
            url: "/cities"
          },
          (permissions?.Zones?.get || permissions?.zones?.get) && {
            title: "zones",
            url: "/zones"
          }
        ].filter(Boolean)
      },

      (permissions?.Orders?.get || permissions?.orders?.get || permissions?.Complaints?.get || permissions?.complaints?.get) && {
        title: "orders & support",
        items: [
          (permissions?.Orders?.get || permissions?.orders?.get) && {
            title: "orders",
            url: "/orders"
          },
          permissions?.mart?.get && {
            title: "martOrders",
            url: "/mart-orders",
            info: countBadge(martPendingCount)
          },
          (permissions?.Orders?.get || permissions?.orders?.get) && {
            title: "kioskOrders",
            url: "/kiosk-orders",
            info: countBadge(kioskPendingCount)
          },
          (permissions?.Orders?.get || permissions?.orders?.get) && {
            title: "archivedOrders",
            url: "/orders/archived"
          },
          permissions?.["table-reservations"]?.get && {
            title: "tableReservations",
            url: "/table-reservations",
            info: (pendingReservationsCount && pendingReservationsCount > 0) ? (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-bold text-white bg-red-500 rounded-full animate-pulse">
                {pendingReservationsCount}
              </span>
            ) : undefined
          },
          (permissions?.Complaints?.get || permissions?.complaints?.get) && {
            title: "complaint",
            url: "/complaint"
          }
        ].filter(Boolean)
      },

      permissions?.["governorate-shipping"]?.get && {
        title: "governorateShipping",
        url: "/governorate-shipping",
        info: countBadge(pendingShippingCount)
      },

      (permissions?.bookings?.get ||
        permissions?.["booking-categories"]?.get ||
        permissions?.["booking-places"]?.get) && {
        title: "Bookings",
        items: [
          permissions?.bookings?.get && {
            title: "Booking Requests",
            url: "/bookings",
            info: countBadge(pendingBookingsCount)
          },
          permissions?.["booking-categories"]?.get && {
            title: "Booking Categories",
            url: "/booking-categories"
          },
          permissions?.["booking-places"]?.get && {
            title: "Booking Places",
            url: "/booking-places"
          },
          permissions?.["booking-items"]?.get && {
            title: "Booking Items",
            url: "/booking-items"
          },
          permissions?.["booking-slots"]?.get && {
            title: "Booking Slots",
            url: "/booking-slots"
          },
          permissions?.["booking-fields"]?.get && {
            title: "Booking Fields",
            url: "/booking-fields"
          },
          permissions?.["booking-banners"]?.get && {
            title: "Booking Banners",
            url: "/booking-banners"
          },
          permissions?.["booking-payment-settings"]?.get && {
            title: "Booking Payment Settings",
            url: "/booking-payment-settings"
          },
          permissions?.bookings?.get && {
            title: "Booking Reviews",
            url: "/booking-reviews"
          }
        ].filter(Boolean)
      },

      (permissions?.withdraw?.get ||
        permissions?.fund?.get ||
        permissions?.transactions?.get ||
        permissions?.wallet?.get ||
        permissions?.accounting?.get ||
        // A city admin: his city's drivers' money only.
        permissions?.["driver-commission"]?.get ||
        permissions?.["delivery/withdrawals"]?.get ||
        permissions?.["delivery/cash-settlements"]?.get) && {
        // Money pages: only with a money permission (drivers / stores access alone isn't enough).
        title: "accounting",
        items: [
          permissions?.withdraw?.get && {
            title: "withdraw",
            url: "/withdraw"
          },
          permissions?.fund?.get && {
            title: "fund",
            url: "/fund"
          },
          permissions?.transactions?.get && {
            title: "transactions",
            url: "/transactions"
          },
          permissions?.wallet?.get && {
            title: "wallet",
            url: "/wallet"
          },
          (permissions?.accounting?.get || permissions?.withdraw?.get || permissions?.["delivery/withdrawals"]?.get) && {
            title: "Driver Withdrawals",
            url: "/delivery/withdrawals"
          },
          (permissions?.accounting?.get || permissions?.withdraw?.get || permissions?.["delivery/cash-settlements"]?.get) && {
            title: "Cash Settlements",
            url: "/delivery/cash-settlements"
          },
          (permissions?.accounting?.get || permissions?.withdraw?.get) && {
            title: "Partner Settlements",
            url: "/partner-settlements"
          },
          (permissions?.accounting?.get || permissions?.withdraw?.get || permissions?.["driver-commission"]?.get) && {
            title: "driverCommissionReport",
            url: "/driver-commission"
          }
        ].filter(Boolean)
      },
      (permissions?.loyalty?.get || permissions?.["Loyalty Points"]?.get) && {
        title: "loyaltyPoints",
        url: "/loyalty"
      },
      (permissions?.["service-schedules"]?.get || permissions?.["Service Schedules"]?.get || permissions?.settings?.get || permissions?.Settings?.get) && {
        title: "serviceSchedules",
        url: "/service-schedules"
      },
      (permissions?.settings?.get || permissions?.Settings?.get) && {
        title: "settings",
        url: "/settings"
      }
    ]
      .map(item => {
        if (!item || !("items" in item)) {
          return item;
        }

        if (!item?.items?.length) {
          return undefined;
        }

        return item;
      })
      .filter(Boolean) as NavItem[]
  ).filter(Boolean) as NavItem[]; // Filter out any undefined values
};


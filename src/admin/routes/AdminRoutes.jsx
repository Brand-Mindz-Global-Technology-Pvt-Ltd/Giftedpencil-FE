

import {
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { lazy, Suspense } from "react";


/* ---------------- Lazy Imports ---------------- */
const Dashboard = lazy(() => import("../pages/admin/Dashboard"));
const Customers = lazy(() => import("../pages/admin/Customers"));
const ProductList = lazy(() => import("../pages/admin/products/ProductList"));
const ProductCreate = lazy(() => import("../pages/admin/products/ProductCreate"));
const OrderList = lazy(() => import("../pages/admin/orders/OrderList"));
const OrderLifecycle = lazy(() => import("../pages/admin/OrderLifecycle"));
const Inventory = lazy(() => import("../pages/admin/Inventory"));
const HomeSlider = lazy(() => import("../pages/admin/cms/HomeSlider"));
const Banners = lazy(() => import("../pages/admin/cms/Banners"));
const Profile = lazy(() => import("../pages/admin/Profile/Profile"));
const Setting = lazy(() => import("../pages/admin/Settings/Setting"));
const Enquiries = lazy(() => import("../pages/admin/Enquiries"));
const Reviews = lazy(() => import("../pages/admin/Reviews"));
const Coupons = lazy(() => import("../pages/admin/Coupons"));
const InvoiceHistory = lazy(() => import("../pages/admin/invoices/InvoiceHistory"));
const OfflineSales = lazy(() => import("../pages/admin/invoices/OfflineSales"));
const Account = lazy(() => import("../pages/admin/Account"));

import { SliderProvider } from "../context/SliderContext";
import { BannerProvider } from "../context/BannerContext";
import { InventoryProvider } from "../context/InventoryContext";
import { DashboardProvider } from "../context/Dashboardcontext.jsx";
import { OrderProvider } from "../context/OrderContext.jsx";
import { CustomerProvider } from '../context/CustomerContext.jsx';
import { ContactProvider } from '../context/ContactContext.jsx';
import { ReviewProvider } from '../context/ReviewContext.jsx';
import { CouponProvider } from '../context/CouponContext.jsx';
/* =================================================
   ADMIN ROUTES
================================================= */

export default function AdminRoutes() {
  /* -------------------------------------------------
     Auth Guard (requires both admin record & JWT token)
  ------------------------------------------------- */
  let admin = null;
  try {
    admin = JSON.parse(localStorage.getItem("admin") || "null");
  } catch {
    admin = null;
  }
  const token = localStorage.getItem("token");
  if (!admin?.id || !token || !token.trim()) {
    return <Navigate to="/admin/login" replace />;
  }

  return (
    <Suspense fallback={<div className="p-6">Loading...</div>}>
      <Routes>
        <Route path="" element={<Navigate to="dashboard" replace />} />
        <Route path="/" element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={
          <DashboardProvider>
            <Dashboard />
          </DashboardProvider>} />
        <Route path="customer" element={
          <CustomerProvider>
            <Customers />
          </CustomerProvider>

        } />
        <Route path="products" element={<ProductList />} />
        <Route path="products/new" element={<ProductCreate />} />
        <Route path="lifecycle" element={<OrderLifecycle />} />
        <Route path="orders" element={
          <OrderProvider>
            <OrderList />
          </OrderProvider>
        } />
        <Route path="enquiries" element={
          <ContactProvider>
            <Enquiries />
          </ContactProvider>
        } />
        <Route path="reviews" element={
          <ReviewProvider>
            <Reviews />
          </ReviewProvider>
        } />
        <Route path="contacts" element={<Navigate to="/admin/enquiries" replace />} />
        <Route path="inventory" element={
          <InventoryProvider>
            <Inventory />
          </InventoryProvider>
        } />
        <Route path="invoices" element={<InvoiceHistory />} />
        <Route path="offline-sales" element={<OfflineSales />} />
        <Route path="account" element={<Account />} />
        <Route path="coupons" element={
          <CouponProvider>
            <Coupons />
          </CouponProvider>
        } />
        <Route path="cms/home-slider" element={
          <SliderProvider>
            <HomeSlider />
          </SliderProvider>
        } />
        <Route path="cms/banners" element={
          <BannerProvider>
            <Banners />
          </BannerProvider>
        } />
        <Route path="profile" element={<Profile />} />
        <Route path="settings" element={<Setting />} />
        <Route path="*" element={<Navigate to="dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
